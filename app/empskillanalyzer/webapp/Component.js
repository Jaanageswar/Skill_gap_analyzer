sap.ui.define([
    "sap/ui/core/UIComponent",
    "skill/analyzer/empskillanalyzer/model/models"
], (UIComponent, models) => {
    "use strict";

    return UIComponent.extend("skill.analyzer.empskillanalyzer.Component", {
        metadata: {
            manifest: "json",
            interfaces: [
                "sap.ui.core.IAsyncContentCreation"
            ]
        },

        init() {
            // call the base component's init function
            UIComponent.prototype.init.apply(this, arguments);

            // set the device model
            this.setModel(models.createDeviceModel(), "device");

            // Force CSS reload with timestamp
            const link = document.createElement("link");
            link.rel = "stylesheet";
            link.href = "./css/style.css?v=" + Date.now();
            document.head.appendChild(link);

            // enable routing
            this.getRouter().initialize();
        }
    });
});
