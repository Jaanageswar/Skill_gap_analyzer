sap.ui.define([
    "sap/ui/base/Object"
], function (BaseObject) {
    "use strict";

    return BaseObject.extend("skill.analyzer.empskillanalyzer.service.AIService", {
        
        constructor: function() {
            // Use backend service instead of direct API calls (secure)
            this.serviceUrl = "/odata/v4/employee/";

            // Keep retry configuration for fallback scenarios
            this.MAX_RETRIES = 3;
            this.RETRY_DELAY = 1000; // 1 second
        },
        getSuggestionsForEmployee: async function(employee, improvementAreas) {
            try {
                // Generate course recommendations based on improvement areas
                const recommendations = await this.generateTrainingRecommendations(employee, improvementAreas);
                console.log("Generated recommendations:", recommendations);
                return recommendations;
            } catch (error) {
                console.error("Error getting suggestions:", error);
                throw error;
            }
        },

        analyzeSkillGap: async function(employee, currentSkills) {
            try {
                // Build a comprehensive prompt for the backend RAG service
                const analysisPrompt = this._buildSkillAnalysisPrompt(employee, currentSkills);

                // Use backend RAG service instead of direct API calls
                const response = await this._callBackendRAGService(analysisPrompt);

                // Try to parse as structured response, fallback to text if needed
                return this._parseAnalysisResponse(response, employee, currentSkills);

            } catch (error) {
                console.error("AI Analysis failed:", error);

                // Return intelligent fallback analysis
                return this._getFallbackSkillGapAnalysis(employee, currentSkills);
            }
        },

        generateTrainingRecommendations: async function(employee, improvementAreas) {
            try {
                // Build recommendation prompt for backend service
                const prompt = this._buildRecommendationPrompt(employee, improvementAreas);

                // Use backend RAG service
                const response = await this._callBackendRAGService(prompt);
                const recommendations = this._parseRecommendationResponse(response);

                // Save recommendations to SuggestedCourse table
                await this._saveSuggestedCourses(employee.ID, recommendations.recommendations);

                return recommendations;
            } catch (error) {
                console.error("Recommendation generation failed:", error);

                // Use intelligent backend recommendations instead of basic fallback
                console.log("🎯 Using intelligent backend recommendation system...");
                await this._useIntelligentBackendRecommendations(employee.ID);

                // Return fallback recommendations for UI display
                const fallbackRecommendations = this._getFallbackRecommendations(employee, improvementAreas);
                return fallbackRecommendations;
            }
        },

        // New backend service methods for secure API communication
        _callBackendRAGService: async function(userMessage) {
            try {
                const response = await fetch(`${this.serviceUrl}chatWithAI`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify({
                        userMessage: userMessage
                    })
                });

                if (!response.ok) {
                    throw new Error(`Backend service failed: ${response.status} ${response.statusText}`);
                }

                const data = await response.json();
                return data.value || "I received your request but couldn't generate a proper response.";

            } catch (error) {
                console.error("Backend RAG service error:", error);
                throw error;
            }
        },

        _buildSkillAnalysisPrompt: function(employee, currentSkills) {
            const skillsList = currentSkills.map(skill =>
                `${skill.name}: Level ${skill.level}/5 (${skill.category})`
            ).join(', ');

            return `Analyze skill gaps for employee ${employee.name} (${employee.role}) with performance score ${employee.performanceScore}/100.

Current skills: ${skillsList}

Please provide a detailed skill gap analysis including:
1. Areas that need improvement
2. Recommended skill levels for the role
3. Priority areas for development
4. Specific training recommendations

Focus on actionable insights for professional development.`;
        },

        _parseAnalysisResponse: function(response, employee, currentSkills) {
            try {
                // Try to extract structured information from the response
                const lines = response.split('\n');
                const improvementAreas = [];
                const recommendations = [];

                // Look for improvement areas and recommendations in the response
                let currentSection = '';

                for (const line of lines) {
                    const trimmedLine = line.trim();

                    if (trimmedLine.toLowerCase().includes('improvement') ||
                        trimmedLine.toLowerCase().includes('develop') ||
                        trimmedLine.toLowerCase().includes('enhance')) {

                        // Extract skill improvement suggestions
                        for (const skill of currentSkills) {
                            if (trimmedLine.toLowerCase().includes(skill.name.toLowerCase())) {
                                const targetLevel = Math.min(5, skill.level + 1);
                                improvementAreas.push({
                                    name: skill.name,
                                    currentLevel: skill.level,
                                    requiredLevel: targetLevel,
                                    priority: skill.level <= 2 ? "High" : skill.level <= 3 ? "Medium" : "Low",
                                    category: skill.category
                                });
                            }
                        }
                    }

                    if (trimmedLine.toLowerCase().includes('recommend') ||
                        trimmedLine.toLowerCase().includes('training') ||
                        trimmedLine.toLowerCase().includes('course')) {
                        recommendations.push(trimmedLine);
                    }
                }

                // If no structured data found, create basic analysis
                if (improvementAreas.length === 0) {
                    // Find skills that are below level 4 for improvement
                    currentSkills.forEach(skill => {
                        if (skill.level < 4) {
                            improvementAreas.push({
                                name: skill.name,
                                currentLevel: skill.level,
                                requiredLevel: Math.min(5, skill.level + 1),
                                priority: skill.level <= 2 ? "High" : "Medium",
                                category: skill.category
                            });
                        }
                    });
                }

                return {
                    improvementAreas: improvementAreas,
                    overallAssessment: response.substring(0, 200) + "...",
                    recommendedFocus: improvementAreas.length > 0 ?
                        `Focus on improving ${improvementAreas[0].name} skills` :
                        "Continue developing current skill set",
                    recommendations: recommendations.slice(0, 3) // Limit to 3 recommendations
                };

            } catch (error) {
                console.error("Error parsing analysis response:", error);
                return this._getFallbackSkillGapAnalysis(employee, currentSkills);
            }
        },

        _buildSkillGapPrompt: function(employee, currentSkills) {
            return `
You are a senior AI consultant specializing in enterprise talent development and skill gap analysis. Your expertise spans across multiple industries and you have extensive knowledge of current market skill requirements.

EMPLOYEE PROFILE ANALYSIS:
- Employee Name: ${employee.name}
- Current Role: ${employee.role}
- Performance Rating: ${employee.performanceScore}/100
- Department: Enterprise Operations

CURRENT SKILL INVENTORY:
${currentSkills.map(skill => `• ${skill.name}: Proficiency Level ${skill.level}/5 (${this._getLevelDescription(skill.level)}) | Category: ${skill.category}`).join('\n')}

ANALYSIS REQUIREMENTS:
As a professional consultant, conduct a comprehensive skill gap analysis based on:
1. Industry benchmarks for "${employee.role}" position
2. Current market demands and emerging trends
3. Performance correlation with skill proficiency
4. Career progression requirements

DELIVERABLE FORMAT:
Provide your analysis in the following JSON structure with no additional commentary:

{
  "improvementAreas": [
    {
      "name": "skill_name_from_current_inventory",
      "currentLevel": current_numeric_level,
      "requiredLevel": target_numeric_level,
      "priority": "Critical|High|Medium|Low",
      "priorityState": "Error|Warning|Information|Success",
      "impact": "detailed_business_impact_description",
      "reason": "professional_justification_for_improvement",
      "marketDemand": "current_industry_demand_level"
    }
  ],
  "executiveSummary": "comprehensive_professional_assessment",
  "riskLevel": "Critical|High|Medium|Low",
  "recommendedActions": "strategic_next_steps"
}`;
        },

        _buildRecommendationPrompt: function(employee, improvementAreas) {
            return `
You are a senior learning and development consultant with expertise in corporate training programs and professional development pathways. You have access to comprehensive training databases and industry partnerships.

EMPLOYEE CONTEXT:
- Name: ${employee.name}
- Role: ${employee.role}
- Performance Level: ${employee.performanceScore}/100

SKILL DEVELOPMENT REQUIREMENTS:
${improvementAreas.map(area => `• ${area.name}: Current Level ${area.currentLevel} → Target Level ${area.requiredLevel} (${area.priority} Priority)\n  Business Impact: ${area.impact}`).join('\n\n')}

TRAINING RESOURCE DATABASE ACCESS:
You have access to our corporate training partnerships and approved learning platforms. The system will:
- PRIORITY 1: First check existing Training Recommendation database for matching courses
- PRIORITY 2: If you suggest new courses not in our database, they will be automatically added to our Training Recommendations

RECOMMENDATION CRITERIA:
1. Prioritize courses that directly address identified skill gaps
2. Consider learning progression and prerequisite requirements
3. Align with corporate learning budgets and time constraints
4. Ensure certification and measurable outcomes
5. Leverage existing corporate partnerships for cost optimization
6. Feel free to suggest innovative courses - they will be added to our training catalog automatically

DELIVERABLE REQUIREMENTS:
Provide strategic learning recommendations in this exact JSON format:

{
  "recommendations": [
    {
      "courseName": "specific_course_title",
      "platform": "learning_platform_name",
      "skillName": "target_skill_from_gap_analysis",
      "duration": "time_commitment_estimate",
      "level": "Beginner|Intermediate|Advanced|Expert",
      "link": "direct_course_url_when_available",
      "priority": "Critical|High|Medium|Low",
      "description": "comprehensive_course_overview",
      "certification": "available_certification_details",
      "cost": "estimated_investment_range",
      "prerequisites": "required_prior_knowledge"
    }
  ],
  "strategicLearningPath": "sequential_development_roadmap",
  "totalInvestment": "comprehensive_time_and_cost_estimate",
  "expectedOutcomes": "measurable_skill_improvement_targets",
  "executiveInsights": "strategic_recommendations_for_management"
}`;
        },

        _getLevelDescription: function(level) {
            const descriptions = {
                1: "Novice - Basic awareness",
                2: "Developing - Limited experience", 
                3: "Competent - Practical application",
                4: "Proficient - Advanced capability",
                5: "Expert - Industry leadership"
            };
            return descriptions[level] || "Undefined";
        },

        // OLD METHOD - Commented out to prevent CORS issues
        // Now using backend RAG service instead of direct API calls
        /*
        _callGroqAPI: async function(prompt, retryCount = 0) {
            // This method has been replaced by _callBackendRAGService
            // to prevent CORS issues and improve security
        },
        */

        _parseSkillGapResponse: function(response) {
            try {
                // Extract JSON object/string from response (everything between first { and last })
                const startIndex = response.indexOf("{");
                const endIndex = response.lastIndexOf("}") + 1;
                if (startIndex < 0 || endIndex < 0) {
                    throw new Error("No valid JSON found in response");
                }
                let jsonString = response.substring(startIndex, endIndex);
        
                // Fix common JSON issues (e.g., trailing commas before closing ] or })
                jsonString = jsonString.replace(/,\s*([\]}])/g, "$1");
        
                // Parse cleaned JSON
                const parsed = JSON.parse(jsonString);
        
                return {
                    improvementAreas: parsed.improvementAreas || [],
                    summary: parsed.summary || parsed.executiveSummary || "Analysis completed",
                    riskLevel: parsed.riskLevel || "Medium"
                };
            } catch (error) {
                console.error("Failed to parse skill gap response:", error);
                // Return fallback data if parse fails
                return {
                    improvementAreas: [{
                        name: "Data Analysis",
                        currentLevel: 2,
                        requiredLevel: 4,
                        priority: "High",
                        priorityState: "Error",
                        impact: "Critical for role performance",
                        reason: "Essential for data-driven decisions"
                    }],
                    summary: "AI analysis completed with fallback data",
                    riskLevel: "Medium"
                };
            }
        },
        chatWithAI: async function(userMessage) {
            const messages = [
                {
                    role: "system",
                    content: "You are a helpful assistant answering questions about employee skills and training recommendations."
                },
                {
                    role: "user",
                    content: userMessage
                }
            ];
        
            const requestBody = {
                model: "llama3-8b-8192",
                messages: messages,
                temperature: 0.7,      // Controls creativity of responses
                max_tokens: 500,       // Limit response length
                top_p: 0.95,
                stream: false
            };
        
            try {
                const response = await fetch(this.GROQ_API_URL, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${this.GROQ_API_KEY}`
                    },
                    body: JSON.stringify(requestBody)
                });
        
                if (!response.ok) {
                    const errorText = await response.text();
                    throw new Error(`API request failed: ${response.status} ${response.statusText} - ${errorText}`);
                }
        
                const data = await response.json();
        
                if (!data.choices || data.choices.length === 0 || !data.choices[0].message) {
                    throw new Error("Invalid API response format");
                }
        
                // Return the AI's textual reply (trimmed)
                return data.choices[0].message.content.trim();
        
            } catch (error) {
                console.error("Error in chatWithAI:", error);
                throw error;
            }
        },
        

        _saveSuggestedCourses: async function(employeeId, recommendations) {
            try {
                const serviceUrl = "/odata/v4/employee/";
                let savedCount = 0;
                let newTrainingRecommendationsCreated = 0;

                console.log("=== Starting to save AI recommendations with PRIORITY to existing Training Recommendations ===");
                console.log("Employee ID:", employeeId);
                console.log("Recommendations to process:", recommendations.length);

                // First, get all existing TrainingRecommendations
                const getAllUrl = `${serviceUrl}TrainingRecommendation`;
                console.log("Fetching all existing TrainingRecommendations from:", getAllUrl);

                const getAllResponse = await fetch(getAllUrl, {
                    method: 'GET',
                    headers: {
                        'Accept': 'application/json'
                    }
                });

                if (!getAllResponse.ok) {
                    throw new Error("Failed to fetch existing TrainingRecommendations");
                }
                
                const allTrainings = await getAllResponse.json();
                console.log("Found", allTrainings.value.length, "existing TrainingRecommendations");
                
                for (let i = 0; i < recommendations.length; i++) {
                    const recommendation = recommendations[i];
                    console.log(`\n--- Processing recommendation ${i + 1}/${recommendations.length} ---`);
                    console.log("AI Recommendation:", {
                        courseName: recommendation.courseName,
                        platform: recommendation.platform,
                        skillName: recommendation.skillName
                    });
                    
                    try {
                        // Find exact match in existing TrainingRecommendations
                        const exactMatch = allTrainings.value.find(training => 
                            training.courseName === recommendation.courseName &&
                            training.platform === recommendation.platform &&
                            training.skillName === recommendation.skillName
                        );
                        
                        let trainingId;

                        if (!exactMatch) {
                            // PRIORITY 2: Create new TrainingRecommendation for AI-suggested course
                            console.log("🆕 PRIORITY 2: No existing match found - creating new TrainingRecommendation");
                            console.log("Available TrainingRecommendations:");
                            allTrainings.value.forEach(training => {
                                console.log(`  - ID: ${training.ID}, Course: "${training.courseName}", Platform: "${training.platform}", Skill: "${training.skillName}"`);
                            });

                            // Get the next available ID
                            const maxId = Math.max(...allTrainings.value.map(t => t.ID || 0), 400);
                            const newId = maxId + 1;

                            const newTrainingData = {
                                ID: newId,
                                courseName: recommendation.courseName || "AI Recommended Course",
                                platform: recommendation.platform || "AI Suggested",
                                link: recommendation.link || "",
                                skillName: recommendation.skillName || "General"
                            };

                            console.log("Creating new TrainingRecommendation with data:", newTrainingData);

                            const createTrainingResponse = await fetch(serviceUrl + "TrainingRecommendation", {
                                method: 'POST',
                                headers: {
                                    'Content-Type': 'application/json',
                                    'Accept': 'application/json'
                                },
                                body: JSON.stringify(newTrainingData)
                            });

                            if (createTrainingResponse.ok) {
                                const createdTraining = await createTrainingResponse.json();
                                trainingId = createdTraining.ID;
                                newTrainingRecommendationsCreated++;

                                // Add to our local array for future matches in this batch
                                allTrainings.value.push(createdTraining);

                                console.log("✅ Created new TrainingRecommendation with ID:", trainingId);
                                console.log("New training record:", createdTraining);
                            } else {
                                const errorText = await createTrainingResponse.text();
                                console.error("❌ Failed to create new TrainingRecommendation:", errorText);
                                continue; // Skip this recommendation if we can't create the training record
                            }
                        } else {
                            // PRIORITY 1: Use existing TrainingRecommendation
                            trainingId = exactMatch.ID;
                            console.log("✅ PRIORITY 1: Found existing TrainingRecommendation with ID:", trainingId);
                            console.log("Matched record:", {
                                ID: exactMatch.ID,
                                courseName: exactMatch.courseName,
                                platform: exactMatch.platform,
                                skillName: exactMatch.skillName
                            });
                        }

                        // Check if SuggestedCourse already exists (common for both priorities)
                        const suggestedSearchUrl = `${serviceUrl}SuggestedCourse?$filter=course_ID eq ${trainingId} and employee_ID eq ${employeeId}`;
                        console.log("Checking for existing SuggestedCourse:", suggestedSearchUrl);

                        const suggestedSearchResponse = await fetch(suggestedSearchUrl, {
                            method: 'GET',
                            headers: {
                                'Accept': 'application/json'
                            }
                        });

                        if (suggestedSearchResponse.ok) {
                            const suggestedSearchResult = await suggestedSearchResponse.json();

                            if (suggestedSearchResult.value && suggestedSearchResult.value.length > 0) {
                                console.log("⚠️ SuggestedCourse already exists for employee", employeeId, "and course", trainingId);
                                savedCount++;
                                continue;
                            }
                        }

                        // Create SuggestedCourse entry
                        const suggestedCourseData = {
                            course_ID: trainingId,
                            employee_ID: employeeId
                        };

                        console.log("Creating SuggestedCourse with data:", suggestedCourseData);

                        const suggestedResponse = await fetch(serviceUrl + "SuggestedCourse", {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'Accept': 'application/json'
                            },
                            body: JSON.stringify(suggestedCourseData)
                        });

                        if (suggestedResponse.ok) {
                            const createdSuggested = await suggestedResponse.json();
                            console.log("✅ Created SuggestedCourse with ID:", createdSuggested.ID);
                            console.log("Linked to TrainingRecommendation ID:", trainingId);
                            savedCount++;
                        } else {
                            const errorText = await suggestedResponse.text();
                            console.error("❌ Failed to create SuggestedCourse:", errorText);
                        }
                        
                    } catch (itemError) {
                        console.error("❌ Error processing recommendation:", itemError);
                    }
                }
                
                console.log(`\n=== ENHANCED AI RECOMMENDATION SUMMARY ===`);
                console.log(`✅ Successfully processed ${savedCount}/${recommendations.length} AI recommendations`);
                console.log(`🆕 Created ${newTrainingRecommendationsCreated} new TrainingRecommendation entries for AI-suggested courses`);
                console.log(`📚 Used ${savedCount - newTrainingRecommendationsCreated} existing TrainingRecommendation entries (PRIORITY 1)`);
                console.log(`🔄 All recommendations now available in SuggestedCourse table with proper TrainingRecommendation links`);
                const skippedCount = recommendations.length - savedCount;
                if (skippedCount > 0) {
                    console.log(`⚠️ ${skippedCount} recommendations were skipped due to errors`);
                }
                return {
                    totalProcessed: savedCount,
                    newTrainingRecommendations: newTrainingRecommendationsCreated,
                    existingTrainingRecommendations: savedCount - newTrainingRecommendationsCreated,
                    skipped: skippedCount
                };
                
            } catch (error) {
                console.error("Failed to save suggested courses:", error);
                throw error;
            }
        },

        _parseRecommendationResponse: function(response) {
            try {
                const jsonMatch = response.match(/\{[\s\S]*\}/);
                if (!jsonMatch) {
                    throw new Error("No JSON found in response");
                }
                
                const parsed = JSON.parse(jsonMatch[0]);
                
                return {
                    recommendations: parsed.recommendations || [],
                    learningPath: parsed.strategicLearningPath || "Follow recommended sequence",
                    estimatedTimeframe: parsed.totalInvestment || "3-6 months",
                    insights: parsed.executiveInsights || "Personalized learning recommendations generated",
                    expectedOutcomes: parsed.expectedOutcomes || "Improved skill proficiency"
                };
            } catch (error) {
                console.error("Failed to parse recommendation response:", error);
                // Return intelligent fallback based on available courses
                return this._getIntelligentFallbackRecommendations();
            }
        },

        _getFallbackRecommendations: function(employee, improvementAreas) {
            console.log("Using intelligent fallback recommendations for employee:", employee.name, "Role:", employee.role);

            // Create intelligent fallback based on employee role, skills, and performance
            const roleBasedRecommendations = this._getRoleBasedRecommendations(employee.role);
            const skillBasedRecommendations = this._getSkillBasedRecommendations(improvementAreas);
            const performanceBasedRecommendations = this._getPerformanceBasedRecommendations(employee.performanceScore);

            // Combine and prioritize recommendations
            let allRecommendations = [
                ...skillBasedRecommendations,     // Priority 1: Address skill gaps
                ...roleBasedRecommendations,      // Priority 2: Role-specific courses
                ...performanceBasedRecommendations // Priority 3: Performance improvement
            ];

            // Remove duplicates and limit to 3 recommendations
            const uniqueRecommendations = this._removeDuplicateRecommendations(allRecommendations);

            return {
                recommendations: uniqueRecommendations.slice(0, 3),
                learningPath: `Structured learning path for ${employee.role} focusing on skill development and performance improvement`,
                estimatedTimeframe: "2-4 months",
                insights: `Personalized recommendations for ${employee.name} (${employee.role}) targeting identified improvement areas and role-specific competencies`,
                expectedOutcomes: "Enhanced job performance, skill advancement, and career development opportunities"
            };
        },

        _getIntelligentFallbackRecommendations: function() {
            // Return a diverse set of popular courses instead of the same one
            const diverseCourses = [
                {
                    courseName: "Advanced JavaScript Concepts",
                    platform: "Udemy",
                    skillName: "JavaScript",
                    duration: "6-8 weeks",
                    level: "Advanced",
                    link: "https://udemy.com/advanced-js",
                    priority: "High",
                    description: "Master advanced JavaScript concepts and patterns",
                    certification: "Udemy Certificate"
                },
                {
                    courseName: "Python for Data Science",
                    platform: "Coursera",
                    skillName: "Python",
                    duration: "4-6 weeks",
                    level: "Intermediate",
                    link: "https://coursera.org/python-data",
                    priority: "High",
                    description: "Learn Python programming for data analysis",
                    certification: "Coursera Certificate"
                },
                {
                    courseName: "Professional Development Fundamentals",
                    platform: "LinkedIn Learning",
                    skillName: "Professional Skills",
                    duration: "4-6 weeks",
                    level: "Intermediate",
                    link: "https://linkedin.com/learning",
                    priority: "Medium",
                    description: "Comprehensive professional development course",
                    certification: "LinkedIn Certificate"
                }
            ];

            // Randomly select one course to provide variety
            const randomCourse = diverseCourses[Math.floor(Math.random() * diverseCourses.length)];

            return {
                recommendations: [randomCourse],
                learningPath: "Begin with foundational concepts, progress to specialized applications",
                estimatedTimeframe: "3-4 months with dedicated practice",
                insights: "Focus on practical application and measurable skill development",
                expectedOutcomes: "25-40% improvement in target skill areas"
            };
        },

        _getRoleBasedRecommendations: function(role) {
            const roleMapping = {
                "Software Developer": [
                    { courseName: "Advanced JavaScript Concepts", platform: "Udemy", skillName: "JavaScript", priority: "High", link: "https://udemy.com/advanced-js" },
                    { courseName: "Python for Data Science", platform: "Coursera", skillName: "Python", priority: "High", link: "https://coursera.org/python-data" },
                    { courseName: "React Advanced Patterns", platform: "Frontend Masters", skillName: "React", priority: "Medium", link: "https://frontendmasters.com/react" }
                ],
                "Data Analyst": [
                    { courseName: "Python for Data Science", platform: "Coursera", skillName: "Python", priority: "High", link: "https://coursera.org/python-data" },
                    { courseName: "Database Design and SQL", platform: "Codecademy", skillName: "SQL", priority: "High", link: "https://codecademy.com/sql" },
                    { courseName: "Business Analysis Techniques", platform: "Coursera", skillName: "Business Analysis", priority: "Medium", link: "https://coursera.org/business-analysis" }
                ],
                "UI/UX Designer": [
                    { courseName: "UI/UX Design Masterclass", platform: "Skillshare", skillName: "Figma", priority: "High", link: "https://skillshare.com/ui-ux" },
                    { courseName: "Professional Development Fundamentals", platform: "LinkedIn Learning", skillName: "Communication", priority: "Medium", link: "https://linkedin.com/learning" }
                ],
                "DevOps Engineer": [
                    { courseName: "Docker and Kubernetes", platform: "Pluralsight", skillName: "Docker", priority: "High", link: "https://pluralsight.com/docker" },
                    { courseName: "AWS Cloud Practitioner", platform: "AWS Training", skillName: "Cloud Computing", priority: "High", link: "https://aws.amazon.com/training" }
                ],
                "Product Manager": [
                    { courseName: "Product Management Fundamentals", platform: "LinkedIn Learning", skillName: "Product Strategy", priority: "High", link: "https://linkedin.com/product-mgmt" },
                    { courseName: "Business Analysis Techniques", platform: "Coursera", skillName: "Business Analysis", priority: "Medium", link: "https://coursera.org/business-analysis" }
                ],
                "Backend Developer": [
                    { courseName: "Node.js Complete Guide", platform: "Udemy", skillName: "Node.js", priority: "High", link: "https://udemy.com/nodejs-complete" },
                    { courseName: "Database Design and SQL", platform: "Codecademy", skillName: "SQL", priority: "Medium", link: "https://codecademy.com/sql" }
                ],
                "Frontend Developer": [
                    { courseName: "React Advanced Patterns", platform: "Frontend Masters", skillName: "React", priority: "High", link: "https://frontendmasters.com/react" },
                    { courseName: "Advanced JavaScript Concepts", platform: "Udemy", skillName: "JavaScript", priority: "High", link: "https://udemy.com/advanced-js" }
                ],
                "QA Engineer": [
                    { courseName: "Software Testing Fundamentals", platform: "Udacity", skillName: "Testing", priority: "High", link: "https://udacity.com/testing" }
                ],
                "System Architect": [
                    { courseName: "System Architecture Patterns", platform: "O'Reilly", skillName: "System Design", priority: "High", link: "https://oreilly.com/architecture" }
                ],
                "Business Analyst": [
                    { courseName: "Business Analysis Techniques", platform: "Coursera", skillName: "Business Analysis", priority: "High", link: "https://coursera.org/business-analysis" }
                ],
                "Security Specialist": [
                    { courseName: "Cybersecurity Essentials", platform: "edX", skillName: "Security", priority: "High", link: "https://edx.org/cybersecurity" }
                ],
                "Mobile Developer": [
                    { courseName: "Mobile App Development", platform: "Udemy", skillName: "Mobile Development", priority: "High", link: "https://udemy.com/mobile-dev" }
                ],
                "Cloud Engineer": [
                    { courseName: "AWS Cloud Practitioner", platform: "AWS Training", skillName: "Cloud Computing", priority: "High", link: "https://aws.amazon.com/training" }
                ],
                "Scrum Master": [
                    { courseName: "Agile and Scrum Mastery", platform: "Scrum Alliance", skillName: "Scrum", priority: "High", link: "https://scrumalliance.org/training" }
                ]
            };

            return roleMapping[role] || [
                { courseName: "Professional Development Fundamentals", platform: "LinkedIn Learning", skillName: "Professional Skills", priority: "Medium", link: "https://linkedin.com/learning" }
            ];
        },

        _getSkillBasedRecommendations: function(improvementAreas) {
            if (!improvementAreas || improvementAreas.length === 0) {
                return [];
            }

            const skillMapping = {
                "JavaScript": { courseName: "Advanced JavaScript Concepts", platform: "Udemy", skillName: "JavaScript", priority: "High", link: "https://udemy.com/advanced-js" },
                "Python": { courseName: "Python for Data Science", platform: "Coursera", skillName: "Python", priority: "High", link: "https://coursera.org/python-data" },
                "React": { courseName: "React Advanced Patterns", platform: "Frontend Masters", skillName: "React", priority: "High", link: "https://frontendmasters.com/react" },
                "Node.js": { courseName: "Node.js Complete Guide", platform: "Udemy", skillName: "Node.js", priority: "High", link: "https://udemy.com/nodejs-complete" },
                "Docker": { courseName: "Docker and Kubernetes", platform: "Pluralsight", skillName: "Docker", priority: "High", link: "https://pluralsight.com/docker" },
                "SQL": { courseName: "Database Design and SQL", platform: "Codecademy", skillName: "SQL", priority: "High", link: "https://codecademy.com/sql" },
                "Figma": { courseName: "UI/UX Design Masterclass", platform: "Skillshare", skillName: "Figma", priority: "High", link: "https://skillshare.com/ui-ux" },
                "Communication": { courseName: "Professional Development Fundamentals", platform: "LinkedIn Learning", skillName: "Professional Skills", priority: "Medium", link: "https://linkedin.com/learning" },
                "Leadership": { courseName: "Professional Development Fundamentals", platform: "LinkedIn Learning", skillName: "Professional Skills", priority: "Medium", link: "https://linkedin.com/learning" }
            };

            return improvementAreas.map(area => {
                return skillMapping[area.name] || {
                    courseName: "Professional Development Fundamentals",
                    platform: "LinkedIn Learning",
                    skillName: "Professional Skills",
                    priority: "Medium",
                    link: "https://linkedin.com/learning"
                };
            });
        },

        _getPerformanceBasedRecommendations: function(performanceScore) {
            if (performanceScore >= 90) {
                return []; // High performers don't need basic courses
            } else if (performanceScore >= 70) {
                return [
                    { courseName: "Professional Development Fundamentals", platform: "LinkedIn Learning", skillName: "Professional Skills", priority: "Medium", link: "https://linkedin.com/learning" }
                ];
            } else {
                return [
                    { courseName: "Professional Development Fundamentals", platform: "LinkedIn Learning", skillName: "Professional Skills", priority: "High", link: "https://linkedin.com/learning" },
                    { courseName: "Business Analysis Techniques", platform: "Coursera", skillName: "Business Analysis", priority: "Medium", link: "https://coursera.org/business-analysis" }
                ];
            }
        },

        _removeDuplicateRecommendations: function(recommendations) {
            const seen = new Set();
            return recommendations.filter(rec => {
                const key = rec.courseName + rec.platform;
                if (seen.has(key)) {
                    return false;
                }
                seen.add(key);
                return true;
            });
        },

        _useIntelligentBackendRecommendations: async function(employeeId) {
            try {
                console.log("🎯 Calling intelligent backend recommendation system for employee:", employeeId);

                const response = await fetch("/odata/v4/employee/addIntelligentTrainingRecommendations", {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify({
                        employeeID: employeeId
                    })
                });

                if (!response.ok) {
                    const errorText = await response.text();
                    console.error("Backend recommendation failed:", response.status, errorText);
                    throw new Error(`Backend recommendation failed: ${response.status}`);
                }

                const result = await response.text();
                console.log("✅ Intelligent backend recommendations result:", result);
                return result;

            } catch (error) {
                console.error("Failed to use intelligent backend recommendations:", error);
                // Fallback to basic recommendation system
                console.log("🔄 Falling back to basic recommendation system...");

                try {
                    const fallbackResponse = await fetch("/odata/v4/employee/addTrainingRecommendationsToSuggestedCourses", {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Accept': 'application/json'
                        },
                        body: JSON.stringify({
                            employeeID: employeeId
                        })
                    });

                    if (fallbackResponse.ok) {
                        const fallbackResult = await fallbackResponse.text();
                        console.log("✅ Fallback recommendation result:", fallbackResult);
                        return fallbackResult;
                    }
                } catch (fallbackError) {
                    console.error("Fallback recommendation also failed:", fallbackError);
                }

                throw error;
            }
        }
    });
});
