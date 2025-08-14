sap.ui.define([
    "sap/ui/core/Control",
    "sap/m/Dialog",
    "sap/m/VBox",
    "sap/m/HBox",
    "sap/m/Button",
    "sap/m/Input",
    "sap/m/Text",
    "sap/m/ScrollContainer",
    "sap/m/MessageToast",
    "skill/analyzer/empskillanalyzer/service/ChatService"
], function (Control, Dialog, VBox, HBox, Button, Input, Text, ScrollContainer, MessageToast, ChatService) {
    "use strict";

    return Control.extend("skill.analyzer.empskillanalyzer.component.FloatingChatBox", {
        
        metadata: {
            properties: {},
            events: {}
        },

        init: function() {
            this.chatService = new ChatService();
            this.isOpen = false;
            this._createChatButton();
        },

        _createChatButton: function() {
            // Create floating chat button
            this.chatButton = new Button({
                icon: "sap-icon://discussion-2",
                type: "Emphasized",
                tooltip: "Open AI Chat Assistant",
                press: this._toggleChat.bind(this)
            });

            // Add custom CSS class for floating position
            this.chatButton.addStyleClass("floating-chat-button");
        },

        _toggleChat: function() {
            if (this.isOpen) {
                this._closeChat();
            } else {
                this._openChat();
            }
        },

        _openChat: function() {
            if (!this.chatDialog) {
                this._createChatDialog();
            }
            
            this.chatDialog.open();
            this.isOpen = true;
            this.chatButton.setIcon("sap-icon://decline");
            this.chatButton.setTooltip("Close AI Chat Assistant");
        },

        _closeChat: function() {
            if (this.chatDialog) {
                this.chatDialog.close();
            }
            this.isOpen = false;
            this.chatButton.setIcon("sap-icon://discussion-2");
            this.chatButton.setTooltip("Open AI Chat Assistant");
        },

        _createChatDialog: function() {
            // Create chat messages container
            this.messagesContainer = new VBox({
                items: [
                    new Text({
                        text: "👋 Hi! I'm your AI assistant with access to REAL employee data!\n\n🎯 I can help you with:\n• Specific employee information and skills\n• Performance scores and training progress\n• Real course recommendations\n• Data analysis from your database\n\nAsk me about any employee by name or skill!",
                        wrapping: true
                    }).addStyleClass("chat-message ai-message")
                ]
            }).addStyleClass("chat-messages-container");

            // Create scroll container for messages
            this.scrollContainer = new ScrollContainer({
                height: "300px",
                vertical: true,
                content: [this.messagesContainer]
            }).addStyleClass("chat-scroll-container");

            // Create input field
            this.messageInput = new Input({
                placeholder: "Type your message here...",
                submit: this._sendMessage.bind(this),
                width: "100%"
            });

            // Create send button
            this.sendButton = new Button({
                text: "Send",
                type: "Emphasized",
                press: this._sendMessage.bind(this)
            });

            // Create input container
            const inputContainer = new HBox({
                items: [this.messageInput, this.sendButton],
                alignItems: "Center"
            }).addStyleClass("chat-input-container");

            // Create main chat container
            const chatContainer = new VBox({
                items: [
                    this.scrollContainer,
                    inputContainer
                ]
            }).addStyleClass("chat-container");

            // Create dialog
            this.chatDialog = new Dialog({
                title: "🤖 AI Chat Assistant",
                contentWidth: "400px",
                contentHeight: "450px",
                resizable: true,
                draggable: true,
                content: [chatContainer],
                beginButton: new Button({
                    text: "Refresh Data",
                    icon: "sap-icon://refresh",
                    tooltip: "Refresh employee data for accurate responses",
                    press: this._refreshData.bind(this)
                }),
                customHeader: new HBox({
                    items: [
                        new Text({
                            text: "🤖 AI Chat Assistant (RAG Enabled)"
                        }).addStyleClass("sapMDialogTitle"),
                        new Button({
                            icon: "sap-icon://delete",
                            tooltip: "Clear Chat History",
                            type: "Transparent",
                            press: this._clearChat.bind(this)
                        }).addStyleClass("chat-clear-button")
                    ],
                    justifyContent: "SpaceBetween",
                    alignItems: "Center",
                    width: "100%"
                }).addStyleClass("chat-custom-header"),
                endButton: new Button({
                    text: "Close",
                    press: this._closeChat.bind(this)
                }),
                afterClose: function() {
                    this.isOpen = false;
                    this.chatButton.setIcon("sap-icon://discussion-2");
                    this.chatButton.setTooltip("Open AI Chat Assistant");
                }.bind(this)
            });

            this.chatDialog.addStyleClass("floating-chat-dialog");
        },

        _sendMessage: async function() {
            const message = this.messageInput.getValue().trim();
            if (!message) {
                return;
            }

            // Clear input
            this.messageInput.setValue("");

            // Add user message to chat
            this._addMessage(message, "user");

            // Show typing indicator
            const typingIndicator = this._addMessage("AI is typing...", "ai", true);

            try {
                // Send message to AI service
                const response = await this.chatService.sendMessage(message);
                
                // Remove typing indicator
                this.messagesContainer.removeItem(typingIndicator);
                
                // Add AI response
                this._addMessage(response, "ai");
                
            } catch (error) {
                console.error("Chat error:", error);
                
                // Remove typing indicator
                this.messagesContainer.removeItem(typingIndicator);
                
                // Add error message
                this._addMessage("Sorry, I encountered an error. Please try again.", "ai");
            }

            // Scroll to bottom
            setTimeout(() => {
                this._scrollToBottom();
            }, 100);
        },

        _addMessage: function(text, sender, isTyping = false) {
            const messageText = new Text({
                text: text,
                wrapping: true
            });

            const messageClass = sender === "user" ? "user-message" : "ai-message";
            if (isTyping) {
                messageText.addStyleClass("typing-indicator");
            }
            
            messageText.addStyleClass("chat-message " + messageClass);
            
            this.messagesContainer.addItem(messageText);
            
            return messageText;
        },

        _scrollToBottom: function() {
            if (this.scrollContainer) {
                const scrollDelegate = this.scrollContainer.getScrollDelegate();
                if (scrollDelegate) {
                    scrollDelegate.scrollTo(0, scrollDelegate.getMaxScrollTop());
                }
            }
        },

        _clearChat: function() {
            // Clear chat service history
            this.chatService.clearHistory();

            // Clear UI messages
            this.messagesContainer.removeAllItems();

            // Add updated welcome message
            this._addMessage("👋 Hi! I'm your AI assistant with access to REAL employee data!\n\n🎯 I can help you with:\n• Specific employee information and skills\n• Performance scores and training progress\n• Real course recommendations\n• Data analysis from your database\n\nAsk me about any employee by name or skill!", "ai");

            MessageToast.show("Chat history cleared");
        },

        _refreshData: async function() {
            try {
                // Show loading message
                const loadingMessage = this._addMessage("🔄 Refreshing employee data...", "ai", true);

                // Refresh data through chat service
                const result = await this.chatService.refreshData();

                // Remove loading message
                this.messagesContainer.removeItem(loadingMessage);

                // Add success message
                this._addMessage("✅ Employee data refreshed! I now have the latest information about employees, skills, and training recommendations.", "ai");

                MessageToast.show("Employee data refreshed successfully!");

            } catch (error) {
                console.error("Failed to refresh data:", error);

                // Add error message
                this._addMessage("❌ Failed to refresh data. Please try again later.", "ai");

                MessageToast.show("Failed to refresh data");
            }

            // Scroll to bottom
            setTimeout(() => {
                this._scrollToBottom();
            }, 100);
        },

        renderer: function(oRM, oControl) {
            oRM.write("<div");
            oRM.writeControlData(oControl);
            oRM.addClass("floating-chat-wrapper");
            oRM.writeClasses();
            oRM.write(">");

            // Render the chat button
            oRM.renderControl(oControl.chatButton);

            oRM.write("</div>");
        }
    });
});
