sap.ui.define([
    "sap/ui/base/Object"
], function (BaseObject) {
    "use strict";

    return BaseObject.extend("skill.analyzer.empskillanalyzer.service.ChatService", {

        constructor: function() {
            // Chat configuration
            this.conversationHistory = [];
            this.serviceUrl = "/odata/v4/employee/";
        },

        sendMessage: async function(userMessage) {
            try {
                // Add user message to conversation history
                this.conversationHistory.push({
                    role: "user",
                    content: userMessage
                });

                // Keep conversation history manageable (last 10 messages)
                if (this.conversationHistory.length > 10) {
                    this.conversationHistory = this.conversationHistory.slice(-10);
                }

                // Use backend RAG service instead of direct API calls
                const response = await this._callBackendRAGService(userMessage);

                // Add AI response to conversation history
                this.conversationHistory.push({
                    role: "assistant",
                    content: response
                });

                return response;
            } catch (error) {
                console.error("Chat error:", error);
                return "I'm sorry, I'm having trouble responding right now. Please try again later.";
            }
        },

        // Call backend RAG service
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
                return data.value || "I received your message but couldn't generate a proper response.";

            } catch (error) {
                console.error("Backend RAG service error:", error);
                throw error;
            }
        },

        // Simple refresh method for UI feedback
        refreshData: async function() {
            try {
                // Test backend connection with a simple query
                const testResponse = await this._callBackendRAGService("Hello, are you working?");
                return "✅ Backend RAG service is working! Employee data is fresh and ready.";
            } catch (error) {
                console.error("Refresh test failed:", error);
                return "❌ Failed to connect to backend service. Please check your connection.";
            }
        },

        clearHistory: function() {
            this.conversationHistory = [];
        },

        getConversationHistory: function() {
            return this.conversationHistory.slice(); // Return copy
        }
    });
});
