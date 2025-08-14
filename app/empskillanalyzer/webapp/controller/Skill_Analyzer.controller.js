 sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel",
    "skill/analyzer/empskillanalyzer/service/AIService"
], function (Controller, MessageToast, JSONModel, AIService) {
    "use strict";

    return Controller.extend("skill.analyzer.empskillanalyzer.controller.Skill_Analyzer", {

        onInit: function () {
            console.log("Skill Analyzer page initialized");
            
            this._aiService = new AIService();
            this._initializeModels();
            this._loadEmployeeData();
            // Chat model removed - using global floating chatbox instead
        },
        onStartAIAnalysis: async function () {
            if (!this._selectedEmployee || !this._currentSkills) {
                MessageToast.show("Please select an employee first");
                return;
            }
        
            this._showAnalysisProgress(true);
            this.byId("aiStatusText").setText("🤖 AI is analyzing skill gaps...");
        
            try {
                // Call AIService to analyze skill gap
                const analysisResult = await this._aiService.analyzeSkillGap(
                    this._selectedEmployee, 
                    this._currentSkills
                );
        
                this._displaySkillGapResults(analysisResult);
                this.byId("generateRecommendationsBtn").setEnabled(true);
                this.byId("aiStatusText").setText("✅ AI analysis completed! Generate recommendations next.");
        
                MessageToast.show("AI skill gap analysis completed successfully!");
            } catch (error) {
                console.error("AI Analysis failed:", error);
                MessageToast.show("AI analysis failed: " + error.message);
                this.byId("aiStatusText").setText("❌ AI analysis failed. Please try again.");
            } finally {
                this._showAnalysisProgress(false);
            }
        },
        // Chat methods removed - using global floating chatbox instead

        
        onGenerateRecommendations: async function () {
            if (!this._analysisResult) {
                MessageToast.show("Please run skill gap analysis first");
                return;
            }
        
            this._showAnalysisProgress(true);
            this.byId("aiStatusText").setText("🎯 AI is generating personalized recommendations...");
        
            try {
                // Call AIService to generate training recommendations based on gap analysis
                const recommendations = await this._aiService.generateTrainingRecommendations(
                    this._selectedEmployee,
                    this._analysisResult.improvementAreas
                );
        
                this._displayRecommendations(recommendations);
                this.byId("aiStatusText").setText("🎉 AI recommendations generated and saved to database!");
        
                // Refresh OData Model to reflect new SuggestedCourse data if needed
                this.getView().getModel().refresh();
        
                MessageToast.show("AI training recommendations generated and saved successfully!");
            } catch (error) {
                console.error("Failed to generate recommendations:", error);
                MessageToast.show("Failed to generate AI recommendations: " + error.message);
                this.byId("aiStatusText").setText("❌ Failed to generate recommendations. Please try again.");
            } finally {
                this._showAnalysisProgress(false);
            }
        },
        
        _displaySkillGapResults: function (analysisResult) {
            this.getView().getModel("gapModel").setData({
                improvementAreas: analysisResult.improvementAreas
            });
        
            const insightsHtml = `
                <h3>🤖 AI Analysis Summary</h3>
                <p><strong>Risk Level:</strong> <span style="color: ${this._getRiskColor(analysisResult.riskLevel)}">${analysisResult.riskLevel}</span></p>
                <p>${analysisResult.summary || analysisResult.executiveSummary || "Summary unavailable"}</p>
                <h4>Key Findings:</h4>
                <ul>
                    ${analysisResult.improvementAreas.map(area => 
                        `<li><strong>${area.name}</strong> (${area.priority} Priority): Level ${area.currentLevel} → ${area.requiredLevel} - ${area.reason || area.impact}</li>`
                    ).join('')}
                </ul>
            `;
        
            this.byId("aiInsightsText").setHtmlText(insightsHtml);
            this.byId("aiResultsPanel").setVisible(true);
            this._analysisResult = analysisResult;
        },
        
        _displayRecommendations: function (recommendations) {
            this.getView().getModel("recommendModel").setData({
                recommendations: recommendations.recommendations || []
            });
        
            const currentInsights = this.byId("aiInsightsText").getHtmlText();
            const learningPathHtml = `
                ${currentInsights}
                <hr style="margin: 1rem 0;">
                <h3>🎯 Personalized Learning Path</h3>
                <p><strong>Estimated Timeframe:</strong> ${recommendations.estimatedTimeframe || "N/A"}</p>
                <p><strong>Learning Strategy:</strong> ${recommendations.learningPath || "N/A"}</p>
                <p><strong>AI Insights:</strong> ${recommendations.insights || "N/A"}</p>
            `;
        
            this.byId("aiInsightsText").setHtmlText(learningPathHtml);
        },
        
        _getRiskColor: function (riskLevel) {
            switch (riskLevel) {
                case "Critical": return "#d32f2f";
                case "High": return "#f44336";
                case "Medium": return "#f57c00";
                case "Low": return "#388e3c";
                default: return "#666";
            }
        },
        

        _initializeModels: function () {
            var oSkillsModel = new JSONModel({ skills: [] });
            this.getView().setModel(oSkillsModel, "skillsModel");
            
            var oGapModel = new JSONModel({ missingSkills: [] });
            this.getView().setModel(oGapModel, "gapModel");
            
            var oRecommendModel = new JSONModel({ recommendations: [] });
            this.getView().setModel(oRecommendModel, "recommendModel");
        },

        _loadEmployeeData: function () {
            var oModel = this.getView().getModel();
            var that = this;
            
            if (oModel) {
                var oBinding = oModel.bindList("/Employee");
                oBinding.requestContexts().then(function(aContexts) {
                    console.log("Employees loaded successfully:", aContexts.length + " records");
                }).catch(function(oError) {
                    MessageToast.show("Failed to load employee data");
                    console.error("Error loading employees:", oError);
                });
            }
        },

        onEmployeeSelectionChange: function (oEvent) {
            var oSelectedItem = oEvent.getParameter("selectedItem");
            if (oSelectedItem) {
                var sEmployeeId = oSelectedItem.getKey();
                this._selectedEmployeeId = sEmployeeId;
                this._loadEmployeeDetails(sEmployeeId);
                this._enableAnalysisControls(true);
            }
        },

        _loadEmployeeDetails: function (sEmployeeId) {
            var oModel = this.getView().getModel();
            var that = this;
            
            if (!oModel) {
                console.error("No OData model available");
                return;
            }
            
            // Load employee details using OData V4 syntax
            var oBinding = oModel.bindContext("/Employee(" + sEmployeeId + ")");
            oBinding.requestObject().then(function(oData) {
                that._selectedEmployee = oData;
                that._displayEmployeeDetails(oData);
                that._loadEmployeeSkills(sEmployeeId);
            }).catch(function(oError) {
                MessageToast.show("Failed to load employee details");
                console.error("Error:", oError);
            });
        },

        _displayEmployeeDetails: function (oEmployee) {
            this.byId("empNameText").setText(oEmployee.name);
            this.byId("empRoleText").setText(oEmployee.role);
            this.byId("empPerformanceText").setText(oEmployee.performanceScore + "/100");
            this.byId("employeeDetailsPanel").setVisible(true);
        },

        _loadEmployeeSkills: function (sEmployeeId) {
            var oModel = this.getView().getModel();
            var that = this;
            
            if (!oModel) {
                console.error("No OData model available for loading skills");
                return;
            }
            
            // Load skills using OData V4 with filter
            var oBinding = oModel.bindList("/Skill", null, null, [
                new sap.ui.model.Filter("employee_ID", sap.ui.model.FilterOperator.EQ, parseInt(sEmployeeId))
            ]);
            
            oBinding.requestContexts().then(function(aContexts) {
                var aSkills = aContexts.map(function(oContext) {
                    var skill = oContext.getObject();
                    return {
                        name: skill.name,
                        level: skill.level,
                        proficiencyText: that._getProficiencyText(skill.level),
                        proficiencyState: that._getProficiencyState(skill.level)
                    };
                });
                
                that.getView().getModel("skillsModel").setData({ skills: aSkills });
                that._currentSkills = aSkills;
                that.byId("currentSkillsPanel").setVisible(true);
            }).catch(function(oError) {
                MessageToast.show("Failed to load employee skills");
                console.error("Error:", oError);
            });
        },

        _getProficiencyText: function (level) {
            switch (level) {
                case 1: return "Beginner";
                case 2: return "Basic";
                case 3: return "Intermediate";
                case 4: return "Advanced";
                case 5: return "Expert";
                default: return "Unknown";
            }
        },

        _getProficiencyState: function (level) {
            if (level <= 2) return "Error";
            if (level <= 3) return "Warning";
            return "Success";
        },

        _enableAnalysisControls: function (bEnabled) {
            this.byId("startAnalysisBtn").setEnabled(bEnabled);
            if (bEnabled) {
                this.byId("aiStatusText").setText("Ready for AI analysis. Click 'Start AI Analysis' to begin.");
            }
        },

        onStartAIAnalysis: async function () {
            if (!this._selectedEmployee || !this._currentSkills) {
                MessageToast.show("Please select an employee first");
                return;
            }

            this._showAnalysisProgress(true);
            this.byId("aiStatusText").setText("🤖 AI is analyzing skill gaps...");

            try {
                const analysisResult = await this._aiService.analyzeSkillGap(
                    this._selectedEmployee, 
                    this._currentSkills
                );

                this._displaySkillGapResults(analysisResult);
                this.byId("generateRecommendationsBtn").setEnabled(true);
                this.byId("aiStatusText").setText("✅ AI analysis completed! Generate recommendations next.");
                
                MessageToast.show("AI skill gap analysis completed successfully!");

            } catch (error) {
                console.error("AI Analysis failed:", error);
                MessageToast.show("AI analysis failed: " + error.message);
                this.byId("aiStatusText").setText("❌ AI analysis failed. Please try again.");
            } finally {
                this._showAnalysisProgress(false);
            }
        },

        _displaySkillGapResults: function (analysisResult) {
            this.getView().getModel("gapModel").setData({
                improvementAreas: analysisResult.improvementAreas
            });

            // Display AI insights
            const insightsHtml = `
                <h3>🤖 AI Analysis Summary</h3>
                <p><strong>Risk Level:</strong> <span style="color: ${this._getRiskColor(analysisResult.riskLevel)}">${analysisResult.riskLevel}</span></p>
                <p>${analysisResult.summary}</p>
                <h4>Key Findings:</h4>
                <ul>
                    ${analysisResult.improvementAreas.map(area => 
                        `<li><strong>${area.name}</strong> (${area.priority} Priority): Level ${area.currentLevel} → ${area.requiredLevel} - ${area.reason}</li>`
                    ).join('')}
                </ul>
            `;

            this.byId("aiInsightsText").setHtmlText(insightsHtml);
            this.byId("aiResultsPanel").setVisible(true);
            this._analysisResult = analysisResult;
        },

        _getRiskColor: function (riskLevel) {
            switch (riskLevel) {
                case "High": return "#d32f2f";
                case "Medium": return "#f57c00";
                case "Low": return "#388e3c";
                default: return "#666";
            }
        },

        onGenerateRecommendations: async function () {
            if (!this._analysisResult) {
                MessageToast.show("Please run skill gap analysis first");
                return;
            }

            this._showAnalysisProgress(true);
            this.byId("aiStatusText").setText("🎯 AI is generating personalized recommendations...");

            try {
                const recommendations = await this._aiService.generateTrainingRecommendations(
                    this._selectedEmployee,
                    this._analysisResult.improvementAreas
                );

                this._displayRecommendations(recommendations);
                this.byId("aiStatusText").setText("🎉 AI recommendations generated and saved to database!");
                
                // Refresh the model to show new data in DataManagement view
                this.getView().getModel().refresh();
                
                MessageToast.show("AI training recommendations generated and saved successfully!");
            } catch (error) {
                console.error("Failed to generate recommendations:", error);
                MessageToast.show("Failed to generate AI recommendations: " + error.message);
                this.byId("aiStatusText").setText("❌ Failed to generate recommendations. Please try again.");
            } finally {
                this._showAnalysisProgress(false);
            }
        },

        _displayRecommendations: function (recommendations) {
            this.getView().getModel("recommendModel").setData({
                recommendations: recommendations.recommendations
            });

            // Update AI insights with learning path
            const currentInsights = this.byId("aiInsightsText").getHtmlText();
            const learningPathHtml = `
                ${currentInsights}
                <hr style="margin: 1rem 0;">
                <h3>🎯 Personalized Learning Path</h3>
                <p><strong>Estimated Timeframe:</strong> ${recommendations.estimatedTimeframe}</p>
                <p><strong>Learning Strategy:</strong> ${recommendations.learningPath}</p>
                <p><strong>AI Insights:</strong> ${recommendations.insights}</p>
            `;

            this.byId("aiInsightsText").setHtmlText(learningPathHtml);
        },

        _showAnalysisProgress: function (bShow) {
            this.byId("analysisProgress").setVisible(bShow);
            if (bShow) {
                this.byId("analysisProgress").setPercentValue(0);
                this._animateProgress();
            }
        },

        _animateProgress: function () {
            var oProgress = this.byId("analysisProgress");
            var iValue = 0;
            var that = this;

            var oInterval = setInterval(function () {
                iValue += Math.random() * 15;
                if (iValue >= 100) {
                    iValue = 100;
                    clearInterval(oInterval);
                }
                oProgress.setPercentValue(iValue);
            }, 200);

            // Store interval for cleanup
            this._progressInterval = oInterval;
        },

        _delay: function (ms) {
            return new Promise(resolve => setTimeout(resolve, ms));
        },

        onNavigateBack: function () {
            var oRouter = this.getOwnerComponent().getRouter();
            oRouter.navTo("Home");
        },

        onExportReport: function () {
            if (!this._analysisResult || !this._selectedEmployee) {
                MessageToast.show("No analysis data to export");
                return;
            }
            
            MessageToast.show("📊 Generating PDF report...");
            this._generatePDFReport();
        },

        _generatePDFReport: function () {
            try {
                // Import jsPDF library dynamically
                if (typeof window.jsPDF === 'undefined') {
                    this._loadJsPDFLibrary().then(() => {
                        this._createPDFDocument();
                    });
                } else {
                    this._createPDFDocument();
                }
            } catch (error) {
                console.error("Failed to generate PDF:", error);
                MessageToast.show("❌ Failed to generate PDF report");
            }
        },

        _loadJsPDFLibrary: function() {
            return new Promise((resolve, reject) => {
                const script = document.createElement('script');
                script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
                script.onload = resolve;
                script.onerror = reject;
                document.head.appendChild(script);
            });
        },

        _createPDFDocument: function() {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF();
            
            const employee = this._selectedEmployee;
            const analysis = this._analysisResult;
            const currentDate = new Date().toLocaleDateString();
            
            // Set document properties
            doc.setProperties({
                title: `Skill Gap Analysis - ${employee.name}`,
                subject: 'AI-Powered Skill Gap Analysis Report',
                author: 'Skill Gap Analyzer System',
                creator: 'AI Skill Analyzer'
            });
            
            let yPosition = 20;
            
            // Header with logo area
            doc.setFillColor(59, 130, 246);
            doc.rect(0, 0, 210, 30, 'F');
            
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(24);
            doc.setFont(undefined, 'bold');
            doc.text('🤖 AI SKILL GAP ANALYSIS', 20, 20);
            
            doc.setFontSize(12);
            doc.setFont(undefined, 'normal');
            doc.text(`Generated: ${currentDate}`, 150, 20);
            
            yPosition = 45;
            doc.setTextColor(0, 0, 0);
            
            // Employee Information Section
            this._addSectionHeader(doc, 'EMPLOYEE INFORMATION', yPosition);
            yPosition += 15;
            
            doc.setFontSize(11);
            doc.setFont(undefined, 'normal');

            // Safely handle employee data with fallbacks
            const employeeName = employee.name || 'Unknown Employee';
            const employeeRole = employee.role || 'Unknown Role';
            const performanceScore = employee.performanceScore || 0;

            doc.text(`Name: ${employeeName}`, 20, yPosition);
            yPosition += 8;
            doc.text(`Role: ${employeeRole}`, 20, yPosition);
            yPosition += 8;
            doc.text(`Performance Score: ${performanceScore}/100`, 20, yPosition);
            yPosition += 8;
            doc.text(`Analysis Date: ${currentDate}`, 20, yPosition);
            yPosition += 20;
            
            // Current Skills Section
            this._addSectionHeader(doc, 'CURRENT SKILLS INVENTORY', yPosition);
            yPosition += 15;
            
            if (this._currentSkills && this._currentSkills.length > 0) {
                this._currentSkills.forEach(skill => {
                    if (yPosition > 270) {
                        doc.addPage();
                        yPosition = 20;
                    }

                    // Safely handle skill data
                    const skillName = skill.name || 'Unknown Skill';
                    const skillLevel = skill.level || 0;
                    const proficiencyText = skill.proficiencyText || 'Unknown';

                    doc.text(`• ${skillName}: Level ${skillLevel}/5 (${proficiencyText})`, 25, yPosition);
                    yPosition += 7;
                });
            } else {
                doc.text('No skills recorded yet.', 25, yPosition);
                yPosition += 7;
            }
            yPosition += 15;
            
            // AI Analysis Summary
            this._addSectionHeader(doc, 'AI ANALYSIS SUMMARY', yPosition);
            yPosition += 15;
            
            // Risk Level with color coding
            doc.setFont(undefined, 'bold');
            doc.text('Risk Level: ', 20, yPosition);

            const riskLevel = analysis.riskLevel || 'Unknown';
            const riskColor = this._getRiskColorRGB(riskLevel);
            doc.setTextColor(riskColor.r, riskColor.g, riskColor.b);
            doc.text(riskLevel, 50, yPosition);
            doc.setTextColor(0, 0, 0);
            yPosition += 10;

            doc.setFont(undefined, 'normal');
            const summaryText = analysis.summary || 'No analysis summary available.';
            const summaryLines = doc.splitTextToSize(`Summary: ${summaryText}`, 170);
            doc.text(summaryLines, 20, yPosition);
            yPosition += summaryLines.length * 7 + 15;
            
            // Check if new page needed
            if (yPosition > 250) {
                doc.addPage();
                yPosition = 20;
            }
            
            // Skill Gap Analysis
            this._addSectionHeader(doc, 'SKILL GAP ANALYSIS', yPosition);
            yPosition += 15;
            
            if (analysis.improvementAreas && analysis.improvementAreas.length > 0) {
                analysis.improvementAreas.forEach((area, index) => {
                    if (yPosition > 250) {
                        doc.addPage();
                        yPosition = 20;
                    }
                    
                    doc.setFont(undefined, 'bold');
                    doc.text(`${index + 1}. ${area.name}`, 20, yPosition);
                    yPosition += 8;
                    
                    doc.setFont(undefined, 'normal');
                    doc.text(`   Current Level: ${area.currentLevel}/5`, 25, yPosition);
                    yPosition += 6;
                    doc.text(`   Required Level: ${area.requiredLevel}/5`, 25, yPosition);
                    yPosition += 6;
                    doc.text(`   Priority: ${area.priority}`, 25, yPosition);
                    yPosition += 6;
                    
                    const impactLines = doc.splitTextToSize(`   Impact: ${area.impact || area.reason}`, 160);
                    doc.text(impactLines, 25, yPosition);
                    yPosition += impactLines.length * 6 + 8;
                });
            }
            
            // Training Recommendations with Enhanced Course Details
            const recommendData = this.getView().getModel("recommendModel")?.getData();
            if (recommendData && recommendData.recommendations && recommendData.recommendations.length > 0) {
                if (yPosition > 200) {
                    doc.addPage();
                    yPosition = 20;
                }

                this._addSectionHeader(doc, 'TRAINING RECOMMENDATIONS', yPosition);
                yPosition += 15;

                recommendData.recommendations.forEach((rec, index) => {
                    if (yPosition > 220) {
                        doc.addPage();
                        yPosition = 20;
                    }

                    // Course Title
                    doc.setFont(undefined, 'bold');
                    doc.setFontSize(12);
                    const courseTitle = rec.courseName || `Course ${index + 1}`;
                    doc.text(`${index + 1}. ${courseTitle}`, 20, yPosition);
                    yPosition += 10;

                    // Course Details Box
                    doc.setFillColor(248, 250, 252);
                    doc.rect(20, yPosition - 2, 170, 35, 'F');
                    doc.setDrawColor(226, 232, 240);
                    doc.rect(20, yPosition - 2, 170, 35, 'S');

                    doc.setFont(undefined, 'normal');
                    doc.setFontSize(10);

                    // Platform
                    if (rec.platform) {
                        doc.setFont(undefined, 'bold');
                        doc.text('Platform:', 25, yPosition + 5);
                        doc.setFont(undefined, 'normal');
                        doc.text(rec.platform, 55, yPosition + 5);
                    }

                    // Skill Focus
                    if (rec.skillName) {
                        doc.setFont(undefined, 'bold');
                        doc.text('Skill Focus:', 25, yPosition + 12);
                        doc.setFont(undefined, 'normal');
                        doc.text(rec.skillName, 65, yPosition + 12);
                    }

                    // Priority
                    if (rec.priority) {
                        doc.setFont(undefined, 'bold');
                        doc.text('Priority:', 25, yPosition + 19);
                        doc.setFont(undefined, 'normal');

                        // Color code priority
                        const priorityColor = this._getPriorityColor(rec.priority);
                        doc.setTextColor(priorityColor.r, priorityColor.g, priorityColor.b);
                        doc.text(rec.priority, 55, yPosition + 19);
                        doc.setTextColor(0, 0, 0);
                    }

                    // Duration
                    if (rec.duration) {
                        doc.setFont(undefined, 'bold');
                        doc.text('Duration:', 25, yPosition + 26);
                        doc.setFont(undefined, 'normal');
                        doc.text(rec.duration, 60, yPosition + 26);
                    }

                    yPosition += 40;

                    // Course Link (Clickable)
                    if (rec.link && rec.link.trim() !== '') {
                        doc.setFont(undefined, 'bold');
                        doc.text('🔗 Course Link:', 25, yPosition);
                        yPosition += 8;

                        doc.setFont(undefined, 'normal');
                        doc.setTextColor(59, 130, 246);
                        doc.setFontSize(9);

                        // Make link clickable and wrap if too long
                        const linkText = rec.link.length > 60 ? rec.link.substring(0, 60) + '...' : rec.link;
                        doc.textWithLink(linkText, 25, yPosition, { url: rec.link });
                        doc.setTextColor(0, 0, 0);
                        doc.setFontSize(10);
                        yPosition += 10;
                    }

                    // Course Description (if available)
                    if (rec.description) {
                        doc.setFont(undefined, 'bold');
                        doc.text('Description:', 25, yPosition);
                        yPosition += 8;

                        doc.setFont(undefined, 'normal');
                        const descLines = doc.splitTextToSize(rec.description, 160);
                        doc.text(descLines, 25, yPosition);
                        yPosition += descLines.length * 6;
                    }

                    yPosition += 10; // Space between courses
                });
            }

            // Add Current Suggested Courses Section
            this._addSuggestedCoursesSection(doc, yPosition);

            // Footer
            const pageCount = doc.internal.getNumberOfPages();
            for (let i = 1; i <= pageCount; i++) {
                doc.setPage(i);
                doc.setFontSize(8);
                doc.setTextColor(128, 128, 128);
                doc.text(`Page ${i} of ${pageCount}`, 180, 290);
                doc.text('Generated by AI Skill Gap Analyzer', 20, 290);
                doc.text(`Report ID: ${employee.ID}-${Date.now()}`, 20, 285);
            }
            
            // Save the PDF
            const fileName = `Skill_Analysis_${employee.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`;
            doc.save(fileName);
            
            console.log("PDF report generated:", fileName);
        },

        _addSectionHeader: function(doc, title, yPosition) {
            doc.setFillColor(240, 242, 247);
            doc.rect(15, yPosition - 5, 180, 12, 'F');
            
            doc.setFontSize(14);
            doc.setFont(undefined, 'bold');
            doc.setTextColor(30, 41, 59);
            doc.text(title, 20, yPosition + 3);
            doc.setTextColor(0, 0, 0);
        },

        _getRiskColorRGB: function(riskLevel) {
            switch (riskLevel) {
                case "High": return { r: 211, g: 47, b: 47 };
                case "Medium": return { r: 245, g: 124, b: 0 };
                case "Low": return { r: 56, g: 142, b: 60 };
                default: return { r: 102, g: 102, b: 102 };
            }
        },

        _getPriorityColor: function(priority) {
            switch (priority?.toLowerCase()) {
                case "high": return { r: 220, g: 38, b: 38 };
                case "medium": return { r: 245, g: 158, b: 11 };
                case "low": return { r: 34, g: 197, b: 94 };
                default: return { r: 107, g: 114, b: 128 };
            }
        },

        _addSuggestedCoursesSection: function(doc, startY) {
            let yPosition = startY;

            // Get suggested courses from the model
            const suggestedCoursesModel = this.getView().getModel("suggestedCoursesModel");
            const suggestedCourses = suggestedCoursesModel?.getData() || [];

            // Filter for current employee's courses that are not completed
            const employeeId = this._selectedEmployee?.ID;
            const activeCourses = suggestedCourses.filter(course =>
                course.employee_ID === employeeId && !course.isCompleted
            );

            if (activeCourses.length > 0) {
                // Check if new page needed
                if (yPosition > 200) {
                    doc.addPage();
                    yPosition = 20;
                }

                this._addSectionHeader(doc, 'CURRENT SUGGESTED COURSES', yPosition);
                yPosition += 15;

                activeCourses.forEach((course, index) => {
                    if (yPosition > 240) {
                        doc.addPage();
                        yPosition = 20;
                    }

                    // Get course details from training recommendations
                    const trainingModel = this.getView().getModel("trainingModel");
                    const trainingData = trainingModel?.getData() || [];
                    const courseDetails = trainingData.find(tr => tr.ID === course.course_ID);

                    if (courseDetails) {
                        // Course Title
                        doc.setFont(undefined, 'bold');
                        doc.setFontSize(11);
                        doc.text(`${index + 1}. ${courseDetails.courseName || 'Unknown Course'}`, 20, yPosition);
                        yPosition += 8;

                        // Course Details
                        doc.setFont(undefined, 'normal');
                        doc.setFontSize(10);

                        if (courseDetails.platform) {
                            doc.text(`   Platform: ${courseDetails.platform}`, 25, yPosition);
                            yPosition += 6;
                        }

                        if (courseDetails.skillName) {
                            doc.text(`   Target Skill: ${courseDetails.skillName}`, 25, yPosition);
                            yPosition += 6;
                        }

                        // Course Link
                        if (courseDetails.link && courseDetails.link.trim() !== '') {
                            doc.setTextColor(59, 130, 246);
                            doc.text(`   🔗 Link: ${courseDetails.link}`, 25, yPosition);
                            doc.setTextColor(0, 0, 0);
                            yPosition += 6;
                        }

                        // Status
                        doc.setTextColor(34, 197, 94);
                        doc.text(`   Status: Available for completion`, 25, yPosition);
                        doc.setTextColor(0, 0, 0);
                        yPosition += 10;
                    }
                });

                yPosition += 10;
            }

            return yPosition;
        },

        onRefreshData: function () {
            this._loadEmployeeData();
            MessageToast.show("🔄 Data refreshed");
        },
        
    });
});
