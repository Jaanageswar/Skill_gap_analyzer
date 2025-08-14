
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/model/json/JSONModel",
    "sap/m/Dialog",
    "sap/m/Button",
    "sap/m/Input",
    "sap/m/Label",
    "sap/m/VBox",
    "sap/m/HBox",
    "sap/m/ComboBox",
    "sap/ui/core/Item",
    "sap/m/Text"
], function (Controller, MessageToast, MessageBox, JSONModel, Dialog, Button, Input, Label, VBox, HBox, ComboBox, Item, Text) {
    "use strict";

    return Controller.extend("skill.analyzer.empskillanalyzer.controller.DataManagement", {

        onInit: function () {
            console.log("=== DataManagement Controller onInit called ===");
            
            var oModel = this.getOwnerComponent().getModel();
            if (oModel) {
                this.getView().setModel(oModel);
                this._loadAllData();
            } else {
                console.error("No OData model found on component");
                MessageToast.show("Error: No data service available");
            }
            
            this._currentEntity = "Employee";
        },

        _onModelRequestCompleted: function() {
            // Refresh suggested courses when model updates
            if (this._currentEntity === "SuggestedCourse") {
                this._loadSuggestedCourses();
            }
        },

        // Add new function for employee skill lookup
        onSearchEmployeeSkills: function () {
            var sEmployeeId = this.byId("employeeSkillSearchInput").getValue().trim();
            
            if (!sEmployeeId || isNaN(parseInt(sEmployeeId))) {
                MessageToast.show("Please enter a valid Employee ID");
                return;
            }
            
            this._loadEmployeeSkillsById(parseInt(sEmployeeId));
        },

        _loadEmployeeSkillsById: function (iEmployeeId) {
            var oModel = this.getView().getModel();
            var that = this;
            
            if (!oModel) {
                MessageToast.show("No data model available");
                return;
            }
            
            // First check if employee exists
            var oEmployeeBinding = oModel.bindContext("/Employee(" + iEmployeeId + ")");
            oEmployeeBinding.requestObject().then(function(oEmployee) {
                // Employee exists, now load their skills
                var oSkillBinding = oModel.bindList("/Skill", null, null, [
                    new sap.ui.model.Filter("employee_ID", sap.ui.model.FilterOperator.EQ, iEmployeeId)
                ]);
                
                oSkillBinding.requestContexts().then(function(aContexts) {
                    var aSkills = aContexts.map(function(oContext) {
                        return oContext.getObject();
                    });
                    
                    that._displayEmployeeSkillsResult(oEmployee, aSkills);
                }).catch(function(oError) {
                    MessageToast.show("Failed to load skills for employee");
                    console.error("Error loading skills:", oError);
                });
                
            }).catch(function(oError) {
                MessageToast.show("Employee with ID " + iEmployeeId + " not found");
                console.error("Employee not found:", oError);
            });
        },

        _displayEmployeeSkillsResult: function (oEmployee, aSkills) {
            var that = this;
            
            // Create skills list content
            var sSkillsContent = "";
            if (aSkills.length === 0) {
                sSkillsContent = "<p><em>No skills found for this employee.</em></p>";
            } else {
                sSkillsContent = "<ul>";
                aSkills.forEach(function(oSkill) {
                    var sLevelText = that._getLevelText(oSkill.level);
                    sSkillsContent += "<li><strong>" + oSkill.name + "</strong> - Level " + oSkill.level + " (" + sLevelText + ") - Category: " + oSkill.category + "</li>";
                });
                sSkillsContent += "</ul>";
            }
            
            var oResultDialog = new Dialog({
                title: "Skills for " + oEmployee.name,
                contentWidth: "500px",
                content: [
                    new VBox({
                        items: [
                            new HBox({
                                items: [
                                    new Label({ text: "Employee ID:", width: "120px", id: "empIdLabel" + Date.now() }),
                                    new Text({ text: oEmployee.ID, id: "empIdText" + Date.now() })
                                ]
                            }).addStyleClass("sapUiSmallMargin"),
                            new HBox({
                                items: [
                                    new Label({ text: "Name:", width: "120px", id: "empNameLabel" + Date.now() }),
                                    new Text({ text: oEmployee.name, id: "empNameText" + Date.now() })
                                ]
                            }).addStyleClass("sapUiSmallMargin"),
                            new HBox({
                                items: [
                                    new Label({ text: "Role:", width: "120px", id: "empRoleLabel" + Date.now() }),
                                    new Text({ text: oEmployee.role, id: "empRoleText" + Date.now() })
                                ]
                            }).addStyleClass("sapUiSmallMargin"),
                            new HBox({
                                items: [
                                    new Label({ text: "Performance:", width: "120px", id: "empPerfLabel" + Date.now() }),
                                    new Text({ text: oEmployee.performanceScore + "/100", id: "empPerfText" + Date.now() })
                                ]
                            }).addStyleClass("sapUiSmallMargin"),
                            new Label({ text: "Skills (" + aSkills.length + "):", id: "skillsLabel" + Date.now() }).addStyleClass("sapUiMediumMarginTop"),
                            new sap.ui.core.HTML({
                                content: sSkillsContent,
                                id: "skillsHTML" + Date.now()
                            }).addStyleClass("sapUiSmallMarginTop")
                        ]
                    })
                ],
                endButton: new Button({
                    text: "Close",
                    id: "closeBtn" + Date.now(),
                    press: function () {
                        oResultDialog.close();
                    }
                }),
                afterClose: function () {
                    oResultDialog.destroy();
                }
            });
            
            this.getView().addDependent(oResultDialog);
            oResultDialog.open();
        },

        _getLevelText: function (iLevel) {
            switch (iLevel) {
                case 1: return "Beginner";
                case 2: return "Basic";
                case 3: return "Intermediate";
                case 4: return "Advanced";
                case 5: return "Expert";
                default: return "Unknown";
            }
        },

        _loadAllData: function () {
            var oModel = this.getView().getModel();
            if (oModel) {
                this._loadEmployees();
                this._loadSkills();
                this._loadSuggestedCourses();
                this._loadTrainingRecommendations();
            }
        },

        _loadEmployees: function () {
            var oModel = this.getView().getModel();
            if (!oModel) return;
            
            var oBinding = oModel.bindList("/Employee");
            oBinding.requestContexts().then(function(aContexts) {
                console.log("Employees loaded:", aContexts.length + " records");
            }).catch(function(oError) {
                MessageToast.show("Failed to load employees");
                console.error("Error loading employees:", oError);
            });
        },

        _loadSkills: function () {
            var oModel = this.getView().getModel();
            if (!oModel) return;
            
            var oBinding = oModel.bindList("/Skill");
            oBinding.requestContexts().then(function(aContexts) {
                console.log("Skills loaded:", aContexts.length + " records");
            }).catch(function(oError) {
                MessageToast.show("Failed to load skills");
                console.error("Error loading skills:", oError);
            });
        },

        _loadSuggestedCourses: function () {
            var oModel = this.getView().getModel();
            if (!oModel) return;
            
            var oBinding = oModel.bindList("/SuggestedCourse");
            oBinding.requestContexts().then(function(aContexts) {
                console.log("Suggested courses loaded:", aContexts.length + " records");
                // Force table refresh
                var oTable = this.byId("suggestedCourseTable");
                if (oTable && oTable.getBinding("items")) {
                    oTable.getBinding("items").refresh();
                }
            }.bind(this)).catch(function(oError) {
                MessageToast.show("Failed to load suggested courses");
                console.error("Error loading suggested courses:", oError);
            });
        },

        _loadTrainingRecommendations: function () {
            var oModel = this.getView().getModel();
            if (!oModel) return;
            
            var oBinding = oModel.bindList("/TrainingRecommendation");
            oBinding.requestContexts().then(function(aContexts) {
                console.log("Training recommendations loaded:", aContexts.length + " records");
            }).catch(function(oError) {
                MessageToast.show("Failed to load training recommendations");
                console.error("Error loading training recommendations:", oError);
            });
        },

        onSelectEntity: function (oEvent) {
            var sEntity = oEvent.getSource().data("entity");
            this._currentEntity = sEntity;
            
            // Add transition classes before hiding
            this.byId("employeePanel").addStyleClass("panel-hiding");
            this.byId("skillPanel").addStyleClass("panel-hiding");
            this.byId("trainingRecommendationPanel").addStyleClass("panel-hiding");
            this.byId("suggestedCoursePanel").addStyleClass("panel-hiding");
            
            // Reset button styles with transition
            this.byId("employeeBtn").setType("Default").removeStyleClass("btn-active");
            this.byId("skillBtn").setType("Default").removeStyleClass("btn-active");
            this.byId("trainingRecommendationBtn").setType("Default").removeStyleClass("btn-active");
            this.byId("suggestedCourseBtn").setType("Default").removeStyleClass("btn-active");
            
            // Wait for hide animation, then show selected panel
            setTimeout(() => {
                // Hide all panels
                this.byId("employeePanel").setVisible(false).removeStyleClass("panel-hiding");
                this.byId("skillPanel").setVisible(false).removeStyleClass("panel-hiding");
                this.byId("trainingRecommendationPanel").setVisible(false).removeStyleClass("panel-hiding");
                this.byId("suggestedCoursePanel").setVisible(false).removeStyleClass("panel-hiding");
                
                // Show selected panel with animation
                switch (sEntity) {
                    case "Employee":
                        this.byId("employeePanel").setVisible(true).addStyleClass("panel-showing");
                        this.byId("employeeBtn").setType("Emphasized").addStyleClass("btn-active");
                        this._loadEmployees();
                        break;
                    case "Skill":
                        this.byId("skillPanel").setVisible(true).addStyleClass("panel-showing");
                        this.byId("skillBtn").setType("Emphasized").addStyleClass("btn-active");
                        this._loadSkills();
                        break;
                    case "TrainingRecommendation":
                        this.byId("trainingRecommendationPanel").setVisible(true).addStyleClass("panel-showing");
                        this.byId("trainingRecommendationBtn").setType("Emphasized").addStyleClass("btn-active");
                        this._loadTrainingRecommendations();
                        break;
                    case "SuggestedCourse":
                        this.byId("suggestedCoursePanel").setVisible(true).addStyleClass("panel-showing");
                        this.byId("suggestedCourseBtn").setType("Emphasized").addStyleClass("btn-active");
                        this._loadSuggestedCourses();
                        break;
                }
                
                // Remove showing class after animation
                setTimeout(() => {
                    this.byId("employeePanel").removeStyleClass("panel-showing");
                    this.byId("skillPanel").removeStyleClass("panel-showing");
                    this.byId("trainingRecommendationPanel").removeStyleClass("panel-showing");
                    this.byId("suggestedCoursePanel").removeStyleClass("panel-showing");
                }, 500);
                
            }, 300);
        },

        _updateButtonStyles: function (sSelectedEntity) {
            var aButtons = ["employeeBtn", "skillBtn", "suggestedCourseBtn", "trainingRecommendationBtn"];
            var that = this;
            
            aButtons.forEach(function (sButtonId) {
                var oButton = that.byId(sButtonId);
                if (oButton) {
                    oButton.setType("Default");
                }
            });
            
            var sSelectedButtonId = sSelectedEntity.toLowerCase() === "employee" ? "employeeBtn" :
                                   sSelectedEntity.toLowerCase() === "skill" ? "skillBtn" :
                                   sSelectedEntity.toLowerCase() === "suggestedcourse" ? "suggestedCourseBtn" :
                                   "trainingRecommendationBtn";
            
            this.byId(sSelectedButtonId).setType("Emphasized");
        },

        // Employee CRUD Operations
        onAddEmployee: function () {
            this._openEmployeeDialog();
        },

        onEditEmployee: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext();
            var oData = oContext.getObject();
            this._openEmployeeDialog(oData);
        },

        onDeleteEmployee: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext();
            var oData = oContext.getObject();
            var that = this;
            
            MessageBox.confirm("Are you sure you want to delete employee '" + oData.name + "'?", {
                onClose: function (sAction) {
                    if (sAction === MessageBox.Action.OK) {
                        that._deleteEntity("/Employee(" + oData.ID + ")", "Employee deleted successfully");
                    }
                }
            });
        },

        _openEmployeeDialog: function (oData) {
            var that = this;
            var bEdit = !!oData;
            
            if (this._employeeDialog) {
                this._employeeDialog.destroy();
                this._employeeDialog = null;
            }
            
            this._employeeDialog = new Dialog({
                title: bEdit ? "Edit Employee" : "Add Employee",
                contentWidth: "500px",
                content: [
                    new VBox({
                        items: [
                            new HBox({
                                items: [
                                    new Label({ text: "Name:", width: "100px" }),
                                    new Input({ 
                                        value: bEdit ? oData.name : "",
                                        width: "250px",
                                        required: true
                                    }).addStyleClass("employeeNameInput")
                                ]
                            }).addStyleClass("sapUiSmallMargin"),
                            new HBox({
                                items: [
                                    new Label({ text: "Role:", width: "100px" }),
                                    new Input({ 
                                        value: bEdit ? oData.role : "",
                                        width: "250px",
                                        required: true
                                    }).addStyleClass("employeeRoleInput")
                                ]
                            }).addStyleClass("sapUiSmallMargin"),
                            new HBox({
                                items: [
                                    new Label({ text: "Score:", width: "100px" }),
                                    new Input({ 
                                        value: bEdit ? oData.performanceScore : "",
                                        type: "Number",
                                        width: "250px",
                                        required: true
                                    }).addStyleClass("employeeScoreInput")
                                ]
                            }).addStyleClass("sapUiSmallMargin")
                        ]
                    })
                ],
                beginButton: new Button({
                    text: bEdit ? "Update" : "Create",
                    type: "Emphasized",
                    press: function () {
                        that._saveEmployee(that._employeeDialog, bEdit, oData);
                    }
                }),
                endButton: new Button({
                    text: "Cancel",
                    press: function () {
                        that._employeeDialog.close();
                    }
                }),
                afterClose: function () {
                    that._employeeDialog.destroy();
                    that._employeeDialog = null;
                }
            });
            
            this.getView().addDependent(this._employeeDialog);
            this._employeeDialog.open();
        },

        _saveEmployee: function (oDialog, bEdit, oOriginalData) {
            var oNameInput = oDialog.getContent()[0].getItems()[0].getItems()[1];
            var oRoleInput = oDialog.getContent()[0].getItems()[1].getItems()[1];
            var oScoreInput = oDialog.getContent()[0].getItems()[2].getItems()[1];
            
            var sName = oNameInput.getValue().trim();
            var sRole = oRoleInput.getValue().trim();
            var sScoreValue = oScoreInput.getValue().trim();
            var iScore = parseInt(sScoreValue);
            
            if (!sName || !sRole || !sScoreValue || isNaN(iScore)) {
                MessageToast.show("Please fill all fields correctly");
                return;
            }
            
            var oModel = this.getView().getModel();
            var that = this;
            var sServiceUrl = oModel.getServiceUrl();
            
            var oData = {
                name: sName,
                role: sRole,
                performanceScore: iScore
            };
            
            if (bEdit && oOriginalData) {
                var sFullUrl = sServiceUrl + "Employee(" + oOriginalData.ID + ")";
                
                fetch(sFullUrl, {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify(oData)
                }).then(function(response) {
                    if (response.ok) {
                        MessageToast.show("Employee updated successfully");
                        oDialog.close();
                        oModel.refresh();
                        that._loadEmployees();
                    } else {
                        throw new Error('Update failed');
                    }
                }).catch(function(oError) {
                    console.error("Update error:", oError);
                    MessageToast.show("Failed to update employee");
                });
            } else {
                var sFullUrl = sServiceUrl + "Employee";
                
                fetch(sFullUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify(oData)
                }).then(function(response) {
                    if (response.ok) {
                        MessageToast.show("Employee created successfully!");
                        oDialog.close();
                        oModel.refresh();
                        that._loadEmployees();
                    } else {
                        throw new Error('Create failed');
                    }
                }).catch(function(oError) {
                    console.error("Create error:", oError);
                    MessageToast.show("Failed to create employee: " + oError.message);
                });
            }
        },

        // Skill CRUD Operations
        onAddSkill: function () {
            this._openSkillDialog();
        },

        onEditSkill: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext();
            var oData = oContext.getObject();
            this._openSkillDialog(oData);
        },

        onDeleteSkill: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext();
            var oData = oContext.getObject();
            var that = this;
            
            MessageBox.confirm("Are you sure you want to delete skill '" + oData.name + "'?", {
                onClose: function (sAction) {
                    if (sAction === MessageBox.Action.OK) {
                        that._deleteEntity("/Skill(" + oData.ID + ")", "Skill deleted successfully");
                    }
                }
            });
        },

        _openSkillDialog: function (oData) {
            var that = this;
            var bEdit = !!oData;
            
            var oDialog = new Dialog({
                title: bEdit ? "Edit Skill" : "Add Skill",
                contentWidth: "400px",
                content: [
                    new VBox({
                        items: [
                            new HBox({
                                items: [
                                    new Label({ text: "Skill Name:", width: "120px" }),
                                    new Input("skillNameInput", { 
                                        value: bEdit ? oData.name : "",
                                        width: "230px"
                                    })
                                ]
                            }).addStyleClass("sapUiSmallMargin"),
                            new HBox({
                                items: [
                                    new Label({ text: "Level (1-5):", width: "120px" }),
                                    new Input("skillLevelInput", { 
                                        value: bEdit ? oData.level : "",
                                        type: "Number",
                                        width: "230px"
                                    })
                                ]
                            }).addStyleClass("sapUiSmallMargin"),
                            new HBox({
                                items: [
                                    new Label({ text: "Category:", width: "120px" }),
                                    new ComboBox("skillCategoryCombo", {
                                        width: "230px",
                                        selectedKey: bEdit ? oData.category : "",
                                        items: [
                                            new Item({ key: "Technical", text: "Technical" }),
                                            new Item({ key: "Soft Skills", text: "Soft Skills" }),
                                            new Item({ key: "Domain Knowledge", text: "Domain Knowledge" })
                                        ]
                                    })
                                ]
                            }).addStyleClass("sapUiSmallMargin"),
                            new HBox({
                                items: [
                                    new Label({ text: "Employee:", width: "120px" }),
                                    new ComboBox("skillEmployeeCombo", {
                                        width: "230px",
                                        selectedKey: bEdit ? oData.employee_ID : "",
                                        items: {
                                            path: "/Employee",
                                            template: new Item({
                                                key: "{ID}",
                                                text: "{name} (ID: {ID})"
                                            })
                                        }
                                    })
                                ]
                            }).addStyleClass("sapUiSmallMargin")
                        ]
                    })
                ],
                beginButton: new Button({
                    text: bEdit ? "Update" : "Create",
                    type: "Emphasized",
                    press: function () {
                        that._saveSkill(oDialog, bEdit, oData);
                    }
                }),
                endButton: new Button({
                    text: "Cancel",
                    press: function () {
                        oDialog.close();
                    }
                }),
                afterClose: function () {
                    oDialog.destroy();
                }
            });
            
            this.getView().addDependent(oDialog);
            oDialog.open();
        },

        _saveSkill: function (oDialog, bEdit, oOriginalData) {
            var sName = sap.ui.getCore().byId("skillNameInput").getValue();
            var iLevel = parseInt(sap.ui.getCore().byId("skillLevelInput").getValue());
            var sCategory = sap.ui.getCore().byId("skillCategoryCombo").getSelectedKey();
            var iEmployeeId = parseInt(sap.ui.getCore().byId("skillEmployeeCombo").getSelectedKey());
            
            if (!sName || isNaN(iLevel) || iLevel < 1 || iLevel > 5 || !sCategory || isNaN(iEmployeeId)) {
                MessageToast.show("Please fill all fields correctly (Level: 1-5)");
                return;
            }
            
            var oModel = this.getView().getModel();
            var that = this;
            var sServiceUrl = oModel.getServiceUrl();
            
            var oData = {
                name: sName,
                level: iLevel,
                category: sCategory,
                employee_ID: iEmployeeId
            };
            
            if (bEdit && oOriginalData) {
                var sFullUrl = sServiceUrl + "Skill(" + oOriginalData.ID + ")";
                
                fetch(sFullUrl, {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify(oData)
                }).then(function(response) {
                    if (response.ok) {
                        MessageToast.show("Skill updated successfully");
                        oDialog.close();
                        oModel.refresh();
                        that._loadSkills();
                    } else {
                        throw new Error('Update failed');
                    }
                }).catch(function(oError) {
                    MessageToast.show("Failed to update skill");
                    console.error("Update error:", oError);
                });
            } else {
                var sFullUrl = sServiceUrl + "Skill";
                
                fetch(sFullUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify(oData)
                }).then(function(response) {
                    if (response.ok) {
                        MessageToast.show("Skill created successfully");
                        oDialog.close();
                        oModel.refresh();
                        that._loadSkills();
                    } else {
                        throw new Error('Create failed');
                    }
                }).catch(function(oError) {
                    MessageToast.show("Failed to create skill");
                    console.error("Create error:", oError);
                });
            }
        },

        // Training Recommendation CRUD Operations
        onAddTraining: function () {
            this._openTrainingDialog();
        },

        onEditTraining: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext();
            var oData = oContext.getObject();
            this._openTrainingDialog(oData);
        },

        onDeleteTraining: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext();
            var oData = oContext.getObject();
            var that = this;
            
            MessageBox.confirm("Are you sure you want to delete training '" + oData.courseName + "'?", {
                onClose: function (sAction) {
                    if (sAction === MessageBox.Action.OK) {
                        that._deleteEntity("/TrainingRecommendation(" + oData.ID + ")", "Training deleted successfully");
                    }
                }
            });
        },

        _openTrainingDialog: function (oData) {
            var that = this;
            var bEdit = !!oData;
            
            var oDialog = new Dialog({
                title: bEdit ? "Edit Training" : "Add Training",
                contentWidth: "400px",
                content: [
                    new VBox({
                        items: [
                            new HBox({
                                items: [
                                    new Label({ text: "Course Name:", width: "120px" }),
                                    new Input("trainingCourseInput", { 
                                        value: bEdit ? oData.courseName : "",
                                        width: "230px"
                                    })
                                ]
                            }).addStyleClass("sapUiSmallMargin"),
                            new HBox({
                                items: [
                                    new Label({ text: "Platform:", width: "120px" }),
                                    new Input("trainingPlatformInput", { 
                                        value: bEdit ? oData.platform : "",
                                        width: "230px"
                                    })
                                ]
                            }).addStyleClass("sapUiSmallMargin"),
                            new HBox({
                                items: [
                                    new Label({ text: "Link:", width: "120px" }),
                                    new Input("trainingLinkInput", { 
                                        value: bEdit ? oData.link : "",
                                        width: "230px"
                                    })
                                ]
                            }).addStyleClass("sapUiSmallMargin"),
                            new HBox({
                                items: [
                                    new Label({ text: "Skill Name:", width: "120px" }),
                                    new Input("trainingSkillInput", { 
                                        value: bEdit ? oData.skillName : "",
                                        width: "230px"
                                    })
                                ]
                            }).addStyleClass("sapUiSmallMargin")
                        ]
                    })
                ],
                beginButton: new Button({
                    text: bEdit ? "Update" : "Create",
                    type: "Emphasized",
                    press: function () {
                        that._saveTraining(oDialog, bEdit, oData);
                    }
                }),
                endButton: new Button({
                    text: "Cancel",
                    press: function () {
                        oDialog.close();
                    }
                }),
                afterClose: function () {
                    oDialog.destroy();
                }
            });
            
            this.getView().addDependent(oDialog);
            oDialog.open();
        },

        _saveTraining: function (oDialog, bEdit, oOriginalData) {
            var sCourseName = sap.ui.getCore().byId("trainingCourseInput").getValue();
            var sPlatform = sap.ui.getCore().byId("trainingPlatformInput").getValue();
            var sLink = sap.ui.getCore().byId("trainingLinkInput").getValue();
            var sSkillName = sap.ui.getCore().byId("trainingSkillInput").getValue();
            
            if (!sCourseName || !sPlatform || !sLink || !sSkillName) {
                MessageToast.show("Please fill all fields");
                return;
            }
            
            var oModel = this.getView().getModel();
            var that = this;
            var sServiceUrl = oModel.getServiceUrl();
            
            var oData = {
                courseName: sCourseName,
                platform: sPlatform,
                link: sLink,
                skillName: sSkillName
            };
            
            if (bEdit && oOriginalData) {
                var sFullUrl = sServiceUrl + "TrainingRecommendation(" + oOriginalData.ID + ")";
                
                fetch(sFullUrl, {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify(oData)
                }).then(function(response) {
                    if (response.ok) {
                        MessageToast.show("Training updated successfully");
                        oDialog.close();
                        oModel.refresh();
                        that._loadTrainingRecommendations();
                    } else {
                        throw new Error('Update failed');
                    }
                }).catch(function(oError) {
                    MessageToast.show("Failed to update training");
                    console.error("Update error:", oError);
                });
            } else {
                var sFullUrl = sServiceUrl + "TrainingRecommendation";
                
                fetch(sFullUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify(oData)
                }).then(function(response) {
                    if (response.ok) {
                        MessageToast.show("Training created successfully");
                        oDialog.close();
                        oModel.refresh();
                        that._loadTrainingRecommendations();
                    } else {
                        throw new Error('Create failed');
                    }
                }).catch(function(oError) {
                    MessageToast.show("Failed to create training");
                    console.error("Create error:", oError);
                });
            }
        },

        // Suggested Course CRUD Operations
        onAddSuggestedCourse: function () {
            this._openSuggestedCourseDialog();
        },

        onEditSuggestedCourse: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext();
            var oData = oContext.getObject();
            this._openSuggestedCourseDialog(oData);
        },

        onDeleteSuggestedCourse: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext();
            var oData = oContext.getObject();
            var that = this;
            
            MessageBox.confirm("Are you sure you want to delete this suggested course?", {
                onClose: function (sAction) {
                    if (sAction === MessageBox.Action.OK) {
                        that._deleteEntity("/SuggestedCourse(" + oData.ID + ")", "Suggested course deleted successfully");
                    }
                }
            });
        },

        _openSuggestedCourseDialog: function (oData) {
            var that = this;
            var bEdit = !!oData;
            
            this._suggestedCourseDialog = new Dialog({
                title: bEdit ? "Edit Suggested Course" : "Add Suggested Course",
                contentWidth: "400px",
                content: [
                    new VBox({
                        items: [
                            new HBox({
                                items: [
                                    new Label({ text: "Course ID:", width: "120px" }),
                                    new Input("suggestedCourseIdInput", { 
                                        value: bEdit ? oData.course_ID : "",
                                        type: "Number",
                                        width: "230px"
                                    })
                                ]
                            }).addStyleClass("sapUiSmallMargin"),
                            new HBox({
                                items: [
                                    new Label({ text: "Employee:", width: "120px" }),
                                    new ComboBox("suggestedCourseEmployeeCombo", {
                                        width: "230px",
                                        selectedKey: bEdit ? oData.employee_ID : "",
                                        items: {
                                            path: "/Employee",
                                            template: new Item({
                                                key: "{ID}",
                                                text: "{name} (ID: {ID})"
                                            })
                                        }
                                    })
                                ]
                            }).addStyleClass("sapUiSmallMargin")
                        ]
                    })
                ],
                beginButton: new Button({
                    text: bEdit ? "Update" : "Create",
                    type: "Emphasized",
                    press: function () {
                        that._saveSuggestedCourse(that._suggestedCourseDialog, bEdit, oData);
                    }
                }),
                endButton: new Button({
                    text: "Cancel",
                    press: function () {
                        that._suggestedCourseDialog.close();
                    }
                }),
                afterClose: function () {
                    that._suggestedCourseDialog.destroy();
                    that._suggestedCourseDialog = null;
                }
            });
            
            this.getView().addDependent(this._suggestedCourseDialog);
            this._suggestedCourseDialog.open();
        },

        _saveSuggestedCourse: function (oDialog, bEdit, oOriginalData) {
            var iCourseId = parseInt(sap.ui.getCore().byId("suggestedCourseIdInput").getValue());
            var iEmployeeId = parseInt(sap.ui.getCore().byId("suggestedCourseEmployeeCombo").getSelectedKey());
            
            if (isNaN(iCourseId) || isNaN(iEmployeeId)) {
                MessageToast.show("Please fill all fields correctly");
                return;
            }
            
            var oModel = this.getView().getModel();
            var that = this;
            var sServiceUrl = oModel.getServiceUrl();
            
            var oData = {
                course_ID: iCourseId,
                employee_ID: iEmployeeId
            };
            
            if (bEdit && oOriginalData) {
                var sFullUrl = sServiceUrl + "SuggestedCourse(" + oOriginalData.ID + ")";
                
                fetch(sFullUrl, {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify(oData)
                }).then(function(response) {
                    if (response.ok) {
                        MessageToast.show("Suggested course updated successfully");
                        oDialog.close();
                        oModel.refresh();
                        that._loadSuggestedCourses();
                    } else {
                        throw new Error('Update failed');
                    }
                }).catch(function(oError) {
                    MessageToast.show("Failed to update suggested course");
                    console.error("Update error:", oError);
                });
            } else {
                var sFullUrl = sServiceUrl + "SuggestedCourse";
                
                fetch(sFullUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify(oData)
                }).then(function(response) {
                    if (response.ok) {
                        MessageToast.show("Suggested course created successfully");
                        oDialog.close();
                        oModel.refresh();
                        that._loadSuggestedCourses();
                    } else {
                        throw new Error('Create failed');
                    }
                }).catch(function(oError) {
                    MessageToast.show("Failed to create suggested course");
                    console.error("Create error:", oError);
                });
            }
        },

        _deleteEntity: function (sPath, sSuccessMessage) {
            var oModel = this.getView().getModel();
            var that = this;
            
            var sServiceUrl = oModel.getServiceUrl();
            var sFullUrl = sServiceUrl + sPath.substring(1);
            
            fetch(sFullUrl, {
                method: 'DELETE',
                headers: {
                    'Accept': 'application/json'
                }
            }).then(function(response) {
                if (response.ok || response.status === 204) {
                    MessageToast.show(sSuccessMessage);
                    oModel.refresh();
                    that._loadAllData();
                } else {
                    throw new Error('Delete failed with status: ' + response.status);
                }
            }).catch(function(oError) {
                MessageToast.show("Failed to delete record");
                console.error("Delete error:", oError);
            });
        },

        // Refresh functions
        onRefreshEmployees: function () {
            this._loadEmployees();
            MessageToast.show("Employees refreshed");
        },

        onRefreshSkills: function () {
            this._loadSkills();
            MessageToast.show("Skills refreshed");
        },

        onRefreshTrainings: function () {
            this._loadTrainingRecommendations();
            MessageToast.show("Training recommendations refreshed");
        },

        onRefreshSuggestedCourses: function () {
            this._loadSuggestedCourses();
            this.getView().getModel().refresh();
            MessageToast.show("Suggested courses refreshed");
        },

        // Course Completion Functions
        onToggleCompletion: function(oEvent) {
            var oContext = oEvent.getSource().getBindingContext();
            var oData = oContext.getObject();
            var that = this;

            console.log("onToggleCompletion - Course data:", oData);
            console.log("isCompleted value:", oData.isCompleted, "type:", typeof oData.isCompleted);

            var isCurrentlyCompleted = (oData.isCompleted === true || oData.isCompleted === "true" || oData.isCompleted === 1 || oData.isCompleted === "1");

            if (isCurrentlyCompleted) {
                // Mark as incomplete
                MessageBox.confirm(
                    "Mark this course as incomplete? This will reset the completion status.",
                    {
                        title: "Confirm Mark as Incomplete",
                        onClose: function(oAction) {
                            if (oAction === MessageBox.Action.OK) {
                                that._markCourseIncomplete(oData.ID);
                            }
                        }
                    }
                );
            } else {
                // Mark as complete
                MessageBox.confirm(
                    "Mark this course as completed? This will update the employee's performance score.",
                    {
                        title: "Confirm Course Completion",
                        onClose: function(oAction) {
                            if (oAction === MessageBox.Action.OK) {
                                that._markCourseCompleted(oData.ID);
                            }
                        }
                    }
                );
            }
        },

        // Keep the old function for backward compatibility
        onMarkCourseCompleted: function(oEvent) {
            this.onToggleCompletion(oEvent);
        },

        _markCourseCompleted: function(suggestedCourseID) {
            var oModel = this.getView().getModel();
            var sServiceUrl = oModel.getServiceUrl();
            var that = this;

            console.log("Marking course as completed:", suggestedCourseID);

            var requestData = {
                suggestedCourseID: suggestedCourseID
            };

            fetch(sServiceUrl + "markCourseCompleted", {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify(requestData)
            }).then(function(response) {
                if (response.ok) {
                    // Try to parse as JSON, but handle string responses too
                    return response.text().then(function(text) {
                        try {
                            return JSON.parse(text);
                        } catch (e) {
                            // If not JSON, return the text as is
                            return { message: text };
                        }
                    });
                } else {
                    throw new Error('Failed to mark course as completed: ' + response.status);
                }
            }).then(function(data) {
                var message = data.message || data.value || "Course marked as completed! Performance score updated.";
                MessageToast.show(message);

                // Force complete refresh of the model and data
                oModel.refresh();

                // Refresh the table binding specifically
                var oTable = that.byId("suggestedCourseTable");
                if (oTable && oTable.getBinding("items")) {
                    oTable.getBinding("items").refresh();
                }

                // Simple refresh approach
                setTimeout(function() {
                    console.log("Refreshing data after course completion...");
                    that._forceDataRefresh();
                }, 1000);
            }).catch(function(error) {
                console.error("Error marking course as completed:", error);
                MessageToast.show("Failed to mark course as completed: " + error.message);
            });
        },

        _markCourseIncomplete: function(suggestedCourseID) {
            var oModel = this.getView().getModel();
            var sServiceUrl = oModel.getServiceUrl();
            var that = this;

            console.log("Marking course as incomplete:", suggestedCourseID);

            // Use PATCH request to update the course
            var requestData = {
                isCompleted: false,
                completedAt: null,
                completionScore: 0
            };

            fetch(sServiceUrl + "SuggestedCourse(" + suggestedCourseID + ")", {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify(requestData)
            }).then(function(response) {
                if (response.ok) {
                    MessageToast.show("Course marked as incomplete!");

                    // Simple refresh approach
                    setTimeout(function() {
                        console.log("Refreshing data after marking incomplete...");
                        that._forceDataRefresh();
                    }, 1000);
                } else {
                    throw new Error('Failed to mark course as incomplete: ' + response.status);
                }
            }).catch(function(error) {
                console.error("Error marking course as incomplete:", error);
                MessageToast.show("Failed to mark course as incomplete: " + error.message);
            });
        },

        // Formatters for the new completion fields
        formatCompletionStatus: function(isCompleted) {
            console.log("formatCompletionStatus called with:", isCompleted, "type:", typeof isCompleted);
            // Handle various possible values - be more explicit about checking
            if (isCompleted === true || isCompleted === "true" || isCompleted === 1 || isCompleted === "1") {
                return "Completed";
            }
            if (isCompleted === false || isCompleted === "false" || isCompleted === 0 || isCompleted === "0" || isCompleted === null || isCompleted === undefined) {
                return "Pending";
            }
            // Default to pending for any other value
            return "Pending";
        },

        // Simplified formatters for the separate action columns
        formatCompletionIcon: function(isCompleted) {
            console.log("formatCompletionIcon called with:", isCompleted, "type:", typeof isCompleted);
            if (isCompleted === true) {
                return "sap-icon://decline"; // X icon for completed (to mark as incomplete)
            }
            return "sap-icon://accept"; // Tick icon for pending (to mark as complete)
        },

        formatCompletionButtonType: function(isCompleted) {
            console.log("formatCompletionButtonType called with:", isCompleted, "type:", typeof isCompleted);
            if (isCompleted === true) {
                return "Reject"; // Red button for completed courses
            }
            return "Accept"; // Green button for pending courses
        },

        formatCompletionTooltip: function(isCompleted) {
            console.log("formatCompletionTooltip called with:", isCompleted, "type:", typeof isCompleted);
            if (isCompleted === true) {
                return "Mark as Incomplete";
            }
            return "Mark as Completed";
        },

        formatCompletionState: function(isCompleted) {
            console.log("formatCompletionState called with:", isCompleted, "type:", typeof isCompleted);
            // Handle various possible values
            if (isCompleted === true || isCompleted === "true" || isCompleted === 1 || isCompleted === "1") {
                return "Success";
            }
            return "Warning";
        },

        formatDateTime: function(dateTime) {
            if (!dateTime) return "-";
            var oDate = new Date(dateTime);
            return oDate.toLocaleDateString() + " " + oDate.toLocaleTimeString();
        },

        formatCompletionScore: function(score) {
            return score ? "+" + score + " pts" : "-";
        },

        formatMarkCompletedVisible: function(isCompleted) {
            console.log("formatMarkCompletedVisible called with:", isCompleted, "type:", typeof isCompleted);
            // Show button only if not completed
            if (isCompleted === true || isCompleted === "true" || isCompleted === 1 || isCompleted === "1") {
                return false; // Hide button for completed courses
            }
            return true; // Show button for pending courses
        },

        // Simple formatter for completion status
        formatCompletionStatusSimple: function(isCompleted) {
            console.log("formatCompletionStatusSimple called with:", isCompleted, "type:", typeof isCompleted);

            // Very simple boolean check
            if (isCompleted === true) {
                console.log("Returning: Completed");
                return "Completed";
            } else {
                console.log("Returning: Pending");
                return "Pending";
            }
        },

        // Helper function for simple but effective data refresh
        _forceDataRefresh: function() {
            var oModel = this.getView().getModel();
            var that = this;

            console.log("Force data refresh initiated...");

            // Simple refresh approach
            oModel.refresh();

            // Refresh table binding
            var oTable = this.byId("suggestedCourseTable");
            if (oTable) {
                var oBinding = oTable.getBinding("items");
                if (oBinding) {
                    oBinding.refresh();
                }
            }

            // Reload data with delay to ensure backend changes are reflected
            setTimeout(function() {
                console.log("Secondary data reload...");
                that._loadSuggestedCourses();
            }, 1000);
        },

        // Navigation
        onNavBack: function () {
            var oRouter = this.getOwnerComponent().getRouter();
            oRouter.navTo("Home");
        }
    });
});
