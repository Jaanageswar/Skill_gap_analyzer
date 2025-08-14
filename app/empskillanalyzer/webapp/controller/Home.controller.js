sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast"
], function (Controller, MessageToast) {
    "use strict";

    return Controller.extend("skill.analyzer.empskillanalyzer.controller.Home", {

        onInit: function () {
            console.log("Home page initialized");
        },

        onNavigateToSkillAnalyzer: function () {
            MessageToast.show("Launching AI Skill Analyzer...");
            
            var oRouter = this.getOwnerComponent().getRouter();
            oRouter.navTo("SkillAnalyzer");
        },

        onNavigateToDataManagement: function () {
            console.log("Navigating to Data Management...");
            MessageToast.show("Opening Data Management...");
            
            var oRouter = this.getOwnerComponent().getRouter();
            console.log("Router available:", !!oRouter);
            
            try {
                oRouter.navTo("DataManagement");
                console.log("Navigation to DataManagement initiated");
            } catch (error) {
                console.error("Navigation error:", error);
                MessageToast.show("Navigation failed: " + error.message);
            }
        }
    });
});
