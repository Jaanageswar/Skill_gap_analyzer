
sap.ui.define([
  "sap/ui/core/mvc/Controller"
], (BaseController) => {
  "use strict";

  return BaseController.extend("skill.analyzer.empskillanalyzer.controller.App", {
      onInit() {
          console.log("App controller initialized");
          // Note: Global floating chatbox is now initialized in index.html
      }
  });
});
