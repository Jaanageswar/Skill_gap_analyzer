const cds = require('@sap/cds');

module.exports = function (srv) {
  const { Employee, Skill, TrainingRecommendation, SuggestedCourse } = srv.entities;

  // RAG Chat Service Configuration
    const GROQ_API_KEY = process.env.GROQ_API_KEY;
    const GROQ_API_URL = process.env.GROQ_API_URL;


  /**
   * Bound action handler: analyzeSkillGap bound to a single Employee instance
   * Now simplified - just validates employee exists and returns success
   * Actual analysis is handled by AI in frontend
   */
  srv.on('analyzeSkillGap', async (req) => {
    const employeeID = (Array.isArray(req.params) && req.params[0]?.ID) || (req.data && req.data.ID);
    if (!employeeID) {
      return req.error(400, 'Employee ID must be provided in request parameters');
    }

    try {
      await cds.transaction(req).run(async (tx) => {
        // Verify employee exists and check performance score
        const employees = await tx.run(
          SELECT.from(Employee).where({ ID: employeeID }).columns('ID', 'name', 'performanceScore')
        );

        if (!employees.length) {
          throw new Error(`Employee with ID ${employeeID} not found`);
        }

        const employee = employees[0];

        // Check if employee has perfect performance score
        if (employee.performanceScore >= 100) {
          throw new Error(`🏆 ${employee.name} has achieved perfect performance (${employee.performanceScore}/100)! No skill gap analysis needed - they're already performing at the highest level.`);
        }
      });
      
      return `Employee ID ${employeeID} is ready for AI skill gap analysis`;
    } catch (error) {
      return req.error(500, `Failed to prepare skill gap analysis for Employee ID ${employeeID}: ${error.message}`);
    }
  });

  /**
   * Unbound action handler: analyzeAllSkillGaps on the service root
   * Simplified - just returns list of employees ready for AI analysis
   */
  srv.on('analyzeAllSkillGaps', async (req) => {
    try {
      await cds.transaction(req).run(async (tx) => {
        const employees = await tx.run(SELECT.from(Employee).columns('ID', 'name'));
        
        if (!employees.length) {
          throw new Error('No employees found');
        }
      });
      
      return 'All employees are ready for AI skill gap analysis';
    } catch (error) {
      return req.error(500, `Failed to prepare skill gaps analysis: ${error.message}`);
    }
  });

  /**
   * New action: addTrainingRecommendationsToSuggestedCourses
   * This function takes training recommendations from the TrainingRecommendation table
   * and adds them to the SuggestedCourse table for a specific employee and skill
   */
  srv.on('addTrainingRecommendationsToSuggestedCourses', async (req) => {
    const { employeeID, skillName } = req.data;

    if (!employeeID) {
      return req.error(400, 'Employee ID must be provided');
    }

    try {
      await cds.transaction(req).run(async (tx) => {
        // Verify employee exists and get performance score
        const employees = await tx.run(
          SELECT.from(Employee).where({ ID: employeeID }).columns('ID', 'name', 'performanceScore')
        );

        if (!employees.length) {
          throw new Error(`Employee with ID ${employeeID} not found`);
        }

        const employee = employees[0];

        // Check if employee has perfect performance score (100)
        if (employee.performanceScore >= 100) {
          throw new Error(`🏆 ${employee.name} has achieved perfect performance (${employee.performanceScore}/100)! No additional training courses needed - they're already performing at the highest level.`);
        }

        // Find training recommendations based on skill name (if provided) or get all
        let trainingQuery = SELECT.from(TrainingRecommendation);
        if (skillName) {
          trainingQuery = trainingQuery.where({ skillName: skillName });
        }

        const trainingRecommendations = await tx.run(trainingQuery);

        if (!trainingRecommendations.length) {
          const message = skillName
            ? `No training recommendations found for skill: ${skillName}`
            : 'No training recommendations found';
          throw new Error(message);
        }

        let addedCount = 0;
        let skippedCount = 0;

        // Process each training recommendation
        for (const training of trainingRecommendations) {
          // Check if this combination already exists in SuggestedCourse
          const existingSuggestion = await tx.run(
            SELECT.from(SuggestedCourse)
              .where({
                employee_ID: employeeID,
                course_ID: training.ID
              })
          );

          if (existingSuggestion.length > 0) {
            skippedCount++;
            continue; // Skip if already exists
          }

          // Create new SuggestedCourse entry
          await tx.run(
            INSERT.into(SuggestedCourse).entries({
              employee_ID: employeeID,
              course_ID: training.ID
            })
          );

          addedCount++;
        }

        const skillFilter = skillName ? ` for skill '${skillName}'` : '';

        return `Successfully processed training recommendations for employee '${employee.name}' (ID: ${employeeID})${skillFilter}. Added ${addedCount} new suggested courses, skipped ${skippedCount} existing ones.`;
      });

    } catch (error) {
      return req.error(500, `Failed to add training recommendations to suggested courses: ${error.message}`);
    }
  });

  /**
   * New action: addIntelligentTrainingRecommendations
   * This function intelligently suggests diverse courses based on employee role, skills, and performance
   */
  srv.on('addIntelligentTrainingRecommendations', async (req) => {
    const { employeeID } = req.data;

    if (!employeeID) {
      return req.error(400, 'Employee ID must be provided');
    }

    try {
      return await cds.transaction(req).run(async (tx) => {
        // Get employee details including skills
        const employees = await tx.run(
          SELECT.from(Employee).where({ ID: employeeID }).columns('ID', 'name', 'role', 'performanceScore')
        );

        if (!employees.length) {
          throw new Error(`Employee with ID ${employeeID} not found`);
        }

        const employee = employees[0];

        // Check if employee has perfect performance score (100)
        if (employee.performanceScore >= 100) {
          throw new Error(`🏆 ${employee.name} has achieved perfect performance (${employee.performanceScore}/100)! No additional training courses needed - they're already performing at the highest level.`);
        }

        // Get employee's current skills
        const skills = await tx.run(
          SELECT.from(Skill).where({ employee_ID: employeeID }).columns('name', 'level', 'category')
        );

        // Get all available training recommendations
        const allTrainingRecommendations = await tx.run(
          SELECT.from(TrainingRecommendation).columns('ID', 'courseName', 'skillName', 'platform')
        );

        // Intelligently select courses based on employee profile
        const selectedCourses = this._selectIntelligentCourses(employee, skills, allTrainingRecommendations);

        let addedCount = 0;
        let skippedCount = 0;

        // Process selected courses
        for (const courseId of selectedCourses) {
          // Check if this combination already exists in SuggestedCourse
          const existingSuggestion = await tx.run(
            SELECT.from(SuggestedCourse)
              .where({
                employee_ID: employeeID,
                course_ID: courseId
              })
          );

          if (existingSuggestion.length > 0) {
            skippedCount++;
            continue; // Skip if already exists
          }

          // Create new SuggestedCourse entry
          await tx.run(
            INSERT.into(SuggestedCourse).entries({
              employee_ID: employeeID,
              course_ID: courseId
            })
          );

          addedCount++;
        }

        return `🎯 Intelligently selected training recommendations for ${employee.name} (${employee.role}). Added ${addedCount} personalized courses, skipped ${skippedCount} existing ones.`;
      });

    } catch (error) {
      return req.error(500, `Failed to add intelligent training recommendations: ${error.message}`);
    }
  });

  /**
   * Action: markCourseCompleted
   * Marks a suggested course as completed and automatically updates the employee's performance score
   *
   * Performance Score Calculation Logic:
   * - Base completion bonus: +5 points
   * - Skill level bonus: +2 points per skill level (if course matches employee's skill)
   * - Course difficulty bonus: +3 points for advanced courses (containing keywords like "Advanced", "Expert", "Masterclass")
   * - Maximum bonus per course: +15 points
   * - Performance score cap: 100 points maximum
   */
  srv.on('markCourseCompleted', async (req) => {
    const { suggestedCourseID } = req.data;

    if (!suggestedCourseID) {
      return req.error(400, 'Suggested Course ID must be provided');
    }

    try {
      await cds.transaction(req).run(async (tx) => {
        // Get the suggested course with related data
        const suggestedCourses = await tx.run(
          SELECT.from(SuggestedCourse)
            .where({ ID: suggestedCourseID })
            .columns('ID', 'isCompleted', 'employee_ID', 'course_ID')
        );

        if (!suggestedCourses.length) {
          throw new Error(`Suggested course with ID ${suggestedCourseID} not found`);
        }

        const suggestedCourse = suggestedCourses[0];

        if (suggestedCourse.isCompleted) {
          throw new Error('⚠️ Course is already marked as completed. No duplicate scoring allowed to prevent performance inflation.');
        }

        // Check if employee has already completed this course before (prevent duplicate scoring)
        const previousCompletions = await tx.run(
          SELECT.from(SuggestedCourse)
            .where({
              employee_ID: suggestedCourse.employee_ID,
              course_ID: suggestedCourse.course_ID,
              isCompleted: true
            })
        );

        if (previousCompletions.length > 0) {
          throw new Error('🚫 This course has already been completed by this employee. Duplicate completions are not allowed to maintain scoring integrity.');
        }

        // Get employee data
        const employees = await tx.run(
          SELECT.from(Employee)
            .where({ ID: suggestedCourse.employee_ID })
            .columns('ID', 'name', 'performanceScore')
        );

        if (!employees.length) {
          throw new Error(`Employee with ID ${suggestedCourse.employee_ID} not found`);
        }

        const employee = employees[0];

        // Get course data
        const courses = await tx.run(
          SELECT.from(TrainingRecommendation)
            .where({ ID: suggestedCourse.course_ID })
            .columns('ID', 'courseName', 'skillName')
        );

        if (!courses.length) {
          throw new Error(`Course with ID ${suggestedCourse.course_ID} not found`);
        }

        const course = courses[0];

        // Calculate performance score increase using our algorithm
        const scoreIncrease = await this._calculatePerformanceIncrease(tx, employee, course);

        // First, mark course as completed temporarily to record the completion
        const completedAt = new Date().toISOString();
        await tx.run(
          UPDATE(SuggestedCourse)
            .set({
              isCompleted: true,
              completedAt: completedAt,
              completionScore: scoreIncrease
            })
            .where({ ID: suggestedCourseID })
        );

        // Update employee performance score (with cap at 100)
        const newPerformanceScore = Math.min(100, employee.performanceScore + scoreIncrease);
        await tx.run(
          UPDATE(Employee)
            .set({ performanceScore: newPerformanceScore })
            .where({ ID: employee.ID })
        );

        // Debug: Log course and employee info
        console.log(`🎓 Course completion: "${course.courseName}" for Employee ${employee.name} (ID: ${employee.ID})`);
        console.log(`🎯 Course skill name: "${course.skillName}"`);

        // Update related skill level BEFORE deleting the course (important for transaction order)
        console.log(`🎯 About to update skill level for: "${course.skillName}"`);
        const skillUpdateMessage = await this._updateRelatedSkillLevel(tx, employee.ID, course.skillName);
        console.log(`✅ Skill update result:`, skillUpdateMessage);

        // Skip history tracking for now - focus on core functionality

        // IMPORTANT: Remove the completed course from suggested courses permanently
        console.log(`🗑️ About to delete suggested course ID: ${suggestedCourseID}`);
        await tx.run(
          DELETE.from(SuggestedCourse).where({ ID: suggestedCourseID })
        );
        console.log(`✅ Course deleted successfully`);

        return `🎉 Course "${course.courseName}" completed successfully!

📊 **Completion Results:**
• Course Score: ${scoreIncrease}/15 points
• ${skillUpdateMessage.message || 'Skill level updated'}
• Performance Score: ${employee.performanceScore} → ${newPerformanceScore} (+${scoreIncrease})
• Course Status: ✅ Completed and removed from suggestions

🏆 Excellent progress, ${employee.name}! Keep up the great work!

⚠️ Note: This course cannot be completed again to prevent duplicate scoring.`;
      });

    } catch (error) {
      return req.error(500, `Failed to mark course as completed: ${error.message}`);
    }
  });

  /**
   * Intelligent course selection based on employee profile
   */
  srv._selectIntelligentCourses = function(employee, skills, allCourses) {
    const selectedCourseIds = [];
    const maxCourses = 3; // Limit to 3 courses per employee

    // Create skill name set for quick lookup
    const employeeSkillNames = new Set(skills.map(skill => skill.name));

    // Role-based course mapping
    const roleBasedCourses = {
      "Software Developer": ["JavaScript", "Python", "React", "Node.js"],
      "Data Analyst": ["Python", "SQL", "Business Analysis"],
      "UI/UX Designer": ["Figma", "Professional Skills"],
      "DevOps Engineer": ["Docker", "Cloud Computing"],
      "Product Manager": ["Product Strategy", "Business Analysis"],
      "Backend Developer": ["Node.js", "SQL"],
      "Frontend Developer": ["React", "JavaScript"],
      "QA Engineer": ["Testing"],
      "System Architect": ["System Design"],
      "Business Analyst": ["Business Analysis"],
      "Security Specialist": ["Security"],
      "Mobile Developer": ["Mobile Development"],
      "Cloud Engineer": ["Cloud Computing"],
      "Scrum Master": ["Scrum"]
    };

    // Performance-based priorities
    const needsBasicSkills = employee.performanceScore < 70;

    // 1. Priority: Courses for skills the employee doesn't have but should (role-based)
    const roleSkills = roleBasedCourses[employee.role] || [];
    for (const skillName of roleSkills) {
      if (!employeeSkillNames.has(skillName) && selectedCourseIds.length < maxCourses) {
        const course = allCourses.find(c => c.skillName === skillName);
        if (course && !selectedCourseIds.includes(course.ID)) {
          selectedCourseIds.push(course.ID);
        }
      }
    }

    // 2. Priority: Courses for skills the employee has but at low levels (1-3)
    const lowLevelSkills = skills.filter(skill => skill.level <= 3);
    for (const skill of lowLevelSkills) {
      if (selectedCourseIds.length >= maxCourses) break;
      const course = allCourses.find(c => c.skillName === skill.name);
      if (course && !selectedCourseIds.includes(course.ID)) {
        selectedCourseIds.push(course.ID);
      }
    }

    // 3. If low performer, add professional development
    if (needsBasicSkills && selectedCourseIds.length < maxCourses) {
      const profDevCourse = allCourses.find(c => c.skillName === "Professional Skills");
      if (profDevCourse && !selectedCourseIds.includes(profDevCourse.ID)) {
        selectedCourseIds.push(profDevCourse.ID);
      }
    }

    // 4. Fill remaining slots with popular courses for the role
    if (selectedCourseIds.length < maxCourses) {
      const popularCourses = allCourses.filter(c =>
        roleSkills.includes(c.skillName) && !selectedCourseIds.includes(c.ID)
      );

      for (const course of popularCourses) {
        if (selectedCourseIds.length >= maxCourses) break;
        selectedCourseIds.push(course.ID);
      }
    }

    // 5. If still not enough, add any remaining courses (but avoid duplicates)
    if (selectedCourseIds.length < maxCourses) {
      const remainingCourses = allCourses.filter(c => !selectedCourseIds.includes(c.ID));
      for (const course of remainingCourses.slice(0, maxCourses - selectedCourseIds.length)) {
        selectedCourseIds.push(course.ID);
      }
    }

    console.log(`🎯 Selected ${selectedCourseIds.length} intelligent courses for ${employee.name} (${employee.role}):`, selectedCourseIds);
    return selectedCourseIds;
  };

  /**
   * Calculate performance score increase based on course completion
   *
   * PERFORMANCE SCORE ALGORITHM:
   * 1. Base Completion Bonus: +5 points (for any course completion)
   * 2. Skill Level Multiplier: +2 points × employee's current skill level (if course matches skill)
   * 3. Course Difficulty Bonus: +3 points for advanced courses
   * 4. Maximum per course: +15 points
   * 5. Performance score capped at 100
   */
  srv._calculatePerformanceIncrease = async function(tx, employee, course) {
    let scoreIncrease = 5; // Base completion bonus

    // Get employee's skill level for this course's skill
    if (course.skillName) {
      const employeeSkills = await tx.run(
        SELECT.from(Skill)
          .where({
            employee_ID: employee.ID,
            name: course.skillName
          })
          .columns('level')
      );

      if (employeeSkills.length > 0) {
        const skillLevel = employeeSkills[0].level;
        scoreIncrease += (skillLevel * 2); // +2 points per skill level
      }
    }

    // Course difficulty bonus (check for advanced keywords)
    const advancedKeywords = ['Advanced', 'Expert', 'Masterclass', 'Professional', 'Certification'];
    const isAdvancedCourse = advancedKeywords.some(keyword =>
      course.courseName && course.courseName.includes(keyword)
    );

    if (isAdvancedCourse) {
      scoreIncrease += 3; // Advanced course bonus
    }

    // Cap the score increase at 15 points per course
    return Math.min(15, scoreIncrease);
  };

  /**
   * Update related skill level when course is completed
   * If employee completes a course for a skill they have, increase skill level by 1 (max 5)
   * Returns detailed information about the skill level change
   */
  srv._updateRelatedSkillLevel = async function(tx, employeeID, skillName) {
    console.log(`🔍 Updating skill level for Employee ${employeeID}, Skill: "${skillName}"`);

    if (!skillName) {
      console.log('❌ No skill name provided');
      return {
        message: 'No specific skill associated with this course',
        oldLevel: 0,
        newLevel: 0,
        skillUpdated: false
      };
    }

    // Get all skills for this employee to debug
    const allEmployeeSkills = await tx.run(
      SELECT.from(Skill)
        .where({ employee_ID: employeeID })
        .columns('ID', 'name', 'level', 'category')
    );

    console.log(`📋 Employee ${employeeID} has ${allEmployeeSkills.length} skills:`,
      allEmployeeSkills.map(s => `"${s.name}" (Level ${s.level})`));

    const employeeSkills = await tx.run(
      SELECT.from(Skill)
        .where({
          employee_ID: employeeID,
          name: skillName
        })
        .columns('ID', 'level', 'category')
    );

    console.log(`🎯 Found ${employeeSkills.length} matching skills for "${skillName}"`);

    if (employeeSkills.length > 0) {
      const skill = employeeSkills[0];
      const oldLevel = skill.level;
      const newLevel = Math.min(5, skill.level + 1); // Cap at Expert level (5)

      console.log(`📊 Skill details: ID=${skill.ID}, Current Level=${oldLevel}, New Level=${newLevel}`);

      if (newLevel > skill.level) {
        console.log(`⬆️ Updating skill level from ${oldLevel} to ${newLevel}`);

        await tx.run(
          UPDATE(Skill)
            .set({ level: newLevel })
            .where({ ID: skill.ID })
        );

        console.log(`✅ Skill level update completed successfully`);

        const levelNames = {
          1: 'Beginner',
          2: 'Basic',
          3: 'Intermediate',
          4: 'Advanced',
          5: 'Expert'
        };

        const result = {
          message: `${skillName} skill level increased: ${levelNames[oldLevel]} (${oldLevel}) → ${levelNames[newLevel]} (${newLevel})`,
          oldLevel: oldLevel,
          newLevel: newLevel,
          skillUpdated: true,
          skillName: skillName,
          category: skill.category
        };

        console.log(`📈 Skill update result:`, result);
        return result;
      } else {
        console.log(`🔒 Skill already at maximum level: ${oldLevel}`);
        return {
          message: `${skillName} skill already at maximum level (Expert - 5/5)`,
          oldLevel: oldLevel,
          newLevel: oldLevel,
          skillUpdated: false,
          skillName: skillName,
          category: skill.category
        };
      }
    } else {
      // Create new skill if it doesn't exist
      await tx.run(
        INSERT.into(Skill).entries({
          employee_ID: employeeID,
          name: skillName,
          level: 1,
          category: 'Technical' // Default category
        })
      );

      return {
        message: `New skill "${skillName}" added at Beginner level (1/5)`,
        oldLevel: 0,
        newLevel: 1,
        skillUpdated: true,
        skillName: skillName,
        category: 'Technical'
      };
    }
  };

  /**
   * Action to get completion history for an employee
   * Shows all courses completed by an employee with scores and skill improvements
   */
  srv.on('getCompletionHistory', async (req) => {
    const { employeeID } = req.data;

    if (!employeeID) {
      return req.error(400, 'Employee ID must be provided');
    }

    try {
      const tx = cds.transaction(req);

      // Get employee info
      const employee = await tx.run(
        SELECT.one.from(Employee).where({ ID: employeeID }).columns('ID', 'name', 'role', 'performanceScore')
      );

      if (!employee) {
        return req.error(404, `Employee with ID ${employeeID} not found`);
      }

      // Get current skills as evidence of completed courses
      const currentSkills = await tx.run(
        SELECT.from(Skill)
          .where({ employee_ID: employeeID })
          .columns('name', 'level', 'category')
          .orderBy('level desc', 'name')
      );

      const skillSummary = currentSkills.map(skill => {
        const levelNames = { 1: 'Beginner', 2: 'Basic', 3: 'Intermediate', 4: 'Advanced', 5: 'Expert' };
        return `• ${skill.name}: ${levelNames[skill.level]} (${skill.level}/5) - ${skill.category}`;
      }).join('\n');

      return `📊 **Completion History for ${employee.name}**

🏢 **Role:** ${employee.role}
📈 **Current Performance Score:** ${employee.performanceScore}/100

🎯 **Current Skills (Evidence of Course Completions):**
${skillSummary || '• No skills recorded yet'}

💡 **Note:** Completed courses are removed from suggestions to keep the system clean.
Skill levels shown above reflect the learning progress from completed courses.

🏆 **Achievement Status:**
${employee.performanceScore >= 100 ?
  '🌟 PERFECT PERFORMANCE ACHIEVED! No additional training needed.' :
  `📚 ${100 - employee.performanceScore} points away from perfect performance (100/100)`}`;

    } catch (error) {
      console.error('Error getting completion history:', error);
      return req.error(500, 'Failed to get completion history: ' + error.message);
    }
  });

  /**
   * RAG Chat Action: Handles AI queries with real employee data
   * This action fetches employee data and sends it to GROQ API with context
   */
  srv.on('chatWithAI', async (req) => {
    const { userMessage } = req.data;

    if (!userMessage) {
      return req.error(400, 'User message must be provided');
    }

    try {
      // Check if this is a general knowledge question
      if (_isGeneralKnowledgeQuestion(userMessage)) {
        console.log('Detected general knowledge question, using web search...');
        const webSearchResponse = await _handleGeneralKnowledgeQuestion(userMessage);
        return webSearchResponse;
      }

      // For employee-related questions, use RAG with employee data
      const employeeData = await _fetchEmployeeDataForRAG(req);

      // Build RAG prompt with real data
      const ragPrompt = _buildRAGPrompt(userMessage, employeeData);

      // Try GROQ API first
      try {
        const response = await _callGroqAPI(ragPrompt);
        return response;
      } catch (apiError) {
        console.log('GROQ API failed, using fallback response...');
        // If GROQ API fails, provide intelligent fallback
        return _generateFallbackResponse(userMessage, employeeData);
      }

    } catch (error) {
      console.error('RAG Chat error:', error);
      return _generateHelpfulErrorResponse(userMessage);
    }
  });

  /**
   * Fetch employee data for RAG context
   */
  async function _fetchEmployeeDataForRAG(req) {
    try {
      const tx = cds.transaction(req);

      // Fetch employees with skills and suggested courses
      const employees = await tx.run(
        SELECT.from(Employee)
          .columns('ID', 'name', 'role', 'performanceScore')
      );

      // Fetch all skills
      const skills = await tx.run(
        SELECT.from(Skill)
          .columns('ID', 'name', 'level', 'category', 'employee_ID')
      );

      // Fetch training recommendations
      const trainingRecommendations = await tx.run(
        SELECT.from(TrainingRecommendation)
          .columns('ID', 'courseName', 'platform', 'link', 'skillName')
      );

      // Fetch suggested courses
      const suggestedCourses = await tx.run(
        SELECT.from(SuggestedCourse)
          .columns('ID', 'course_ID', 'employee_ID', 'isCompleted', 'completedAt', 'completionScore')
      );

      // Organize data by employee
      const employeesWithData = employees.map(emp => {
        const empSkills = skills.filter(skill => skill.employee_ID === emp.ID);
        const empCourses = suggestedCourses.filter(course => course.employee_ID === emp.ID);

        return {
          ...emp,
          skills: empSkills,
          suggestedCourses: empCourses
        };
      });

      return {
        employees: employeesWithData,
        trainingRecommendations,
        totalEmployees: employees.length,
        totalSkills: skills.length,
        totalCourses: trainingRecommendations.length
      };

    } catch (error) {
      console.error('Error fetching employee data for RAG:', error);
      return {
        employees: [],
        trainingRecommendations: [],
        totalEmployees: 0,
        totalSkills: 0,
        totalCourses: 0
      };
    }
  }

  /**
   * Build RAG prompt with real employee data
   */
  function _buildRAGPrompt(userMessage, employeeData) {
    let context = "=== CURRENT EMPLOYEE DATABASE ===\n\n";

    // Add summary statistics
    context += `SUMMARY:\n`;
    context += `- Total Employees: ${employeeData.totalEmployees}\n`;
    context += `- Total Skills Recorded: ${employeeData.totalSkills}\n`;
    context += `- Available Training Courses: ${employeeData.totalCourses}\n\n`;

    // Add employee details
    context += "EMPLOYEES:\n";
    employeeData.employees.forEach(emp => {
      context += `• ${emp.name} (ID: ${emp.ID})\n`;
      context += `  Role: ${emp.role}\n`;
      context += `  Performance Score: ${emp.performanceScore}\n`;

      if (emp.skills && emp.skills.length > 0) {
        context += `  Skills:\n`;
        emp.skills.forEach(skill => {
          context += `    - ${skill.name}: Level ${skill.level}/5 (${skill.category})\n`;
        });
      }

      if (emp.suggestedCourses && emp.suggestedCourses.length > 0) {
        const completedCourses = emp.suggestedCourses.filter(sc => sc.isCompleted);
        const pendingCourses = emp.suggestedCourses.filter(sc => !sc.isCompleted);

        if (completedCourses.length > 0) {
          context += `  Completed Courses: ${completedCourses.length}\n`;
        }
        if (pendingCourses.length > 0) {
          context += `  Pending Courses: ${pendingCourses.length}\n`;
        }
      }
      context += "\n";
    });

    // Add available training courses
    if (employeeData.trainingRecommendations.length > 0) {
      context += "AVAILABLE TRAINING COURSES:\n";
      employeeData.trainingRecommendations.forEach(course => {
        context += `• ${course.courseName} (${course.platform})\n`;
        context += `  Target Skill: ${course.skillName}\n`;
        context += `  Link: ${course.link}\n\n`;
      });
    }

    // Build final prompt
    const ragPrompt = `${context}

=== USER QUESTION ===
${userMessage}

Please answer the user's question using the ACTUAL employee data provided above.
Be specific and reference real names, skills, and performance scores when relevant.
If asked about employees, use their actual names and data.
If asked about skills, reference the actual skill levels and categories.
If asked about courses, mention the real available training recommendations.
Keep responses helpful and professional.`;

    return ragPrompt;
  }

  /**
   * Check if the question is about general knowledge (not employee-specific)
   */
  function _isGeneralKnowledgeQuestion(userMessage) {
    const generalKeywords = [
      'what is', 'what are', 'define', 'explain', 'how does', 'how do',
      'python', 'java', 'javascript', 'react', 'node.js', 'sql', 'html', 'css',
      'programming', 'coding', 'software', 'technology', 'computer', 'algorithm',
      'database', 'framework', 'library', 'api', 'web development', 'machine learning',
      'artificial intelligence', 'data science', 'cloud computing', 'devops'
    ];

    const message = userMessage.toLowerCase();

    // Check if it's a general question and doesn't mention specific employees
    const isGeneral = generalKeywords.some(keyword => message.includes(keyword));
    const mentionsEmployees = message.includes('employee') || message.includes('john') ||
                              message.includes('sarah') || message.includes('mike') ||
                              message.includes('performance') || message.includes('skill level');

    return isGeneral && !mentionsEmployees;
  }

  /**
   * Handle general knowledge questions with web search or predefined responses
   */
  async function _handleGeneralKnowledgeQuestion(userMessage) {
    const message = userMessage.toLowerCase();

    // Predefined responses for common programming questions
    const knowledgeBase = {
      'python': 'Python is a high-level, interpreted programming language known for its simplicity and readability. It\'s widely used in web development, data science, artificial intelligence, automation, and scientific computing. Python features dynamic typing, automatic memory management, and a vast ecosystem of libraries.',

      'java': 'Java is a popular, object-oriented programming language that follows the "write once, run anywhere" principle. It\'s platform-independent, strongly typed, and widely used for enterprise applications, Android development, web services, and large-scale systems.',

      'javascript': 'JavaScript is a versatile, high-level programming language primarily used for web development. It enables interactive web pages, runs in browsers and servers (Node.js), and supports both functional and object-oriented programming paradigms.',

      'react': 'React is a popular JavaScript library for building user interfaces, especially web applications. Developed by Facebook, it uses a component-based architecture and virtual DOM for efficient rendering. React is widely used for creating interactive and dynamic web applications.',

      'node.js': 'Node.js is a JavaScript runtime built on Chrome\'s V8 engine that allows JavaScript to run on servers. It\'s known for its event-driven, non-blocking I/O model, making it efficient for building scalable network applications and APIs.',

      'sql': 'SQL (Structured Query Language) is a standard language for managing and manipulating relational databases. It\'s used to create, read, update, and delete data in databases, and is essential for data analysis and backend development.',

      'html': 'HTML (HyperText Markup Language) is the standard markup language for creating web pages. It describes the structure and content of web documents using elements and tags, forming the foundation of all websites.',

      'css': 'CSS (Cascading Style Sheets) is a stylesheet language used to describe the presentation and styling of HTML documents. It controls layout, colors, fonts, spacing, and responsive design for web pages.'
    };

    // Find matching knowledge
    for (const [topic, explanation] of Object.entries(knowledgeBase)) {
      if (message.includes(topic)) {
        return `📚 **${topic.toUpperCase()}**\n\n${explanation}\n\n💡 *This is general programming knowledge. For employee-specific questions about skills and training, I can provide detailed information from your database.*`;
      }
    }

    // Generic response for other general questions
    if (message.includes('what is') || message.includes('what are') || message.includes('define')) {
      return `🔍 I can help with general programming and technology questions! I have knowledge about:\n\n• Programming languages (Python, Java, JavaScript, etc.)\n• Web technologies (HTML, CSS, React, Node.js)\n• Databases and SQL\n• Software development concepts\n\nFor specific employee information, skills analysis, or training recommendations, I can provide detailed insights from your company database.\n\nWhat would you like to know more about?`;
    }

    return `🤖 I can help with both general technology questions and specific employee information from your database. Could you please rephrase your question or ask about:\n\n📚 **General Topics:** Programming languages, web development, databases\n👥 **Employee Data:** Skills, performance, training recommendations\n\nWhat would you like to know?`;
  }

  /**
   * Generate intelligent fallback response when GROQ API fails
   */
  function _generateFallbackResponse(userMessage, employeeData) {
    const message = userMessage.toLowerCase().trim();

    // Employee listing
    if ((message.includes('list') && message.includes('employee')) ||
        message.includes('all employees') ||
        message.includes('show employees') ||
        message === 'employees') {
      const employeeList = employeeData.employees.map(emp =>
        `• ${emp.name} (ID: ${emp.ID}) - ${emp.role} - Performance: ${emp.performanceScore}`
      ).join('\n');

      return `👥 **Current Employees:**\n\n${employeeList}\n\n📊 **Total:** ${employeeData.totalEmployees} employees`;
    }

    // Specific employee search by ID or name
    // Check for employee ID (e.g., "employee id 101", "ID 101", "employee 101")
    const idMatch = message.match(/(?:employee\s+)?(?:id\s+)?(\d+)/i);
    if (idMatch) {
      const employeeId = parseInt(idMatch[1]);
      const employee = employeeData.employees.find(emp => emp.ID === employeeId);

      if (employee) {
        const skills = employee.skills && employee.skills.length > 0
          ? employee.skills.map(skill =>
              `• ${skill.name}: Level ${skill.level}/5 (${skill.category})`
            ).join('\n')
          : '• No skills recorded yet';

        const completedCourses = employee.suggestedCourses
          ? employee.suggestedCourses.filter(sc => sc.isCompleted).length
          : 0;
        const pendingCourses = employee.suggestedCourses
          ? employee.suggestedCourses.filter(sc => !sc.isCompleted).length
          : 0;

        // Check if employee has perfect performance
        const trainingStatus = employee.performanceScore >= 100
          ? `🏆 **Perfect Performance Achieved!**\n• No additional training needed - performing at highest level!`
          : `📚 **Training Progress:**\n• Completed Courses: ${completedCourses}\n• Pending Courses: ${pendingCourses}`;

        return `👤 **${employee.name}** (ID: ${employee.ID})\n\n🏢 **Role:** ${employee.role}\n📊 **Performance Score:** ${employee.performanceScore}\n\n🎯 **Skills:**\n${skills}\n\n${trainingStatus}`;
      } else {
        return `❌ **Employee ID ${employeeId} not found.**\n\n👥 **Available Employees:**\n${employeeData.employees.map(emp => `• ${emp.name} (ID: ${emp.ID})`).join('\n')}`;
      }
    }

    // Search by employee name (check all employees, not just predefined names)
    for (const employee of employeeData.employees) {
      const employeeName = employee.name.toLowerCase();
      const firstName = employeeName.split(' ')[0];
      const lastName = employeeName.split(' ')[1] || '';

      if (message.includes(employeeName) ||
          message.includes(firstName) ||
          (lastName && message.includes(lastName)) ||
          message.includes(`about ${firstName}`) ||
          message.includes(`tell me about ${firstName}`) ||
          message.includes(`${firstName}'s`) ||
          message.includes(`${firstName} skills`)) {

        const skills = employee.skills && employee.skills.length > 0
          ? employee.skills.map(skill =>
              `• ${skill.name}: Level ${skill.level}/5 (${skill.category})`
            ).join('\n')
          : '• No skills recorded yet';

        const completedCourses = employee.suggestedCourses
          ? employee.suggestedCourses.filter(sc => sc.isCompleted).length
          : 0;
        const pendingCourses = employee.suggestedCourses
          ? employee.suggestedCourses.filter(sc => !sc.isCompleted).length
          : 0;

        // Check if employee has perfect performance
        const trainingStatus = employee.performanceScore >= 100
          ? `🏆 **Perfect Performance Achieved!**\n• No additional training needed - performing at highest level!`
          : `📚 **Training Progress:**\n• Completed Courses: ${completedCourses}\n• Pending Courses: ${pendingCourses}`;

        return `👤 **${employee.name}** (ID: ${employee.ID})\n\n🏢 **Role:** ${employee.role}\n📊 **Performance Score:** ${employee.performanceScore}\n\n🎯 **Skills:**\n${skills}\n\n${trainingStatus}`;
      }
    }

    // Skills search
    if (message.includes('skill') || message.includes('javascript') || message.includes('react')) {
      const allSkills = employeeData.employees.flatMap(emp => emp.skills);
      const uniqueSkills = [...new Set(allSkills.map(skill => skill.name))];

      return `🎯 **Available Skills in Database:**\n\n${uniqueSkills.map(skill => `• ${skill}`).join('\n')}\n\n💡 Ask about specific employees or skills for detailed information!`;
    }

    // Training courses
    if (message.includes('training') || message.includes('course')) {
      const courses = employeeData.trainingRecommendations.slice(0, 5).map(course =>
        `• ${course.courseName} (${course.platform}) - ${course.skillName}`
      ).join('\n');

      return `📚 **Available Training Courses:**\n\n${courses}\n\n🎓 Total: ${employeeData.totalCourses} courses available`;
    }

    return `🤖 I'm here to help! I can provide information about:\n\n👥 **Employees:** Names, roles, performance scores\n🎯 **Skills:** Levels, categories, employee skills\n📚 **Training:** Available courses and recommendations\n📊 **Analysis:** Performance insights and skill gaps\n\nWhat would you like to know?`;
  }

  /**
   * Generate helpful error response
   */
  function _generateHelpfulErrorResponse(userMessage) {
    return `🤖 I'm experiencing some technical difficulties, but I'm still here to help!\n\n💡 **I can assist you with:**\n• Employee information and skills\n• Training recommendations\n• Performance analysis\n• General programming questions\n\nPlease try rephrasing your question, and I'll do my best to provide helpful information from the available data.`;
  }

  /**
   * Call GROQ API with RAG prompt
   */
  async function _callGroqAPI(prompt) {
    const fetch = require('node-fetch');

    const systemPrompt = `You are a helpful AI assistant for the Skill Gap Analyzer application with access to REAL employee data.

You help users with:
- Specific employee information (names, roles, performance scores)
- Actual employee skills and their levels
- Real training recommendations and course suggestions
- Data analysis based on actual database content
- General questions about the application

IMPORTANT: Use the actual employee data provided in the user's message context.
Reference real employee names, actual skill levels, and specific performance scores.
Do not make up or hallucinate any employee information.

Keep responses helpful, professional, and based on the real data provided.`;

    const requestBody = {
      model: "llama3-8b-8192",
      messages: [
        {
          role: "system",
          content: systemPrompt
        },
        {
          role: "user",
          content: prompt
        }
      ],
      temperature: 0.3,
      max_tokens: 1500,
      top_p: 0.95,
      stream: false
    };

    try {
      const response = await fetch(GROQ_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${GROQ_API_KEY}`
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        throw new Error(`GROQ API request failed: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();

      if (data.choices && data.choices.length > 0) {
        return data.choices[0].message.content.trim();
      } else {
        throw new Error("No response from GROQ API");
      }
    } catch (error) {
      console.error('GROQ API call failed:', error);
      throw error;
    }
  }
};
