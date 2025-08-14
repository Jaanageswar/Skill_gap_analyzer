// Global Floating ChatBox - Pure JavaScript Implementation
// This ensures the chatbox appears on ALL pages without UI5 component dependencies

class GlobalChatBox {
    constructor() {
        // Use backend service instead of direct API calls (protects API key)
        this.serviceUrl = "/odata/v4/employee/";
        this.conversationHistory = [];
        this.isOpen = false;
        this.isInitialized = false;

        this.init();
    }

    init() {
        if (this.isInitialized) return;
        
        // Wait for DOM to be ready
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.createChatBox());
        } else {
            this.createChatBox();
        }
        
        this.isInitialized = true;
    }

    createChatBox() {
        // Create chat button
        this.createChatButton();
        
        // Create chat dialog
        this.createChatDialog();
        
        console.log("Global ChatBox initialized successfully");
    }

    createChatButton() {
        this.chatButton = document.createElement('button');
        this.chatButton.id = 'global-chat-button';
        this.chatButton.innerHTML = '💬';
        this.chatButton.title = 'Open AI Chat Assistant';
        this.chatButton.className = 'global-chat-button';
        
        // Add styles directly to ensure they work
        Object.assign(this.chatButton.style, {
            position: 'fixed',
            bottom: '20px',
            right: '20px',
            width: '60px',
            height: '60px',
            borderRadius: '50%',
            backgroundColor: '#0070f3',
            color: 'white',
            border: 'none',
            fontSize: '24px',
            cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
            zIndex: '9999',
            transition: 'all 0.3s ease'
        });

        this.chatButton.addEventListener('click', () => this.toggleChat());
        this.chatButton.addEventListener('mouseenter', () => {
            this.chatButton.style.transform = 'scale(1.1)';
        });
        this.chatButton.addEventListener('mouseleave', () => {
            this.chatButton.style.transform = 'scale(1)';
        });

        document.body.appendChild(this.chatButton);
    }

    createChatDialog() {
        // Create dialog container
        this.chatDialog = document.createElement('div');
        this.chatDialog.id = 'global-chat-dialog';
        this.chatDialog.className = 'global-chat-dialog';
        this.chatDialog.style.display = 'none';
        
        Object.assign(this.chatDialog.style, {
            position: 'fixed',
            bottom: '100px',
            right: '20px',
            width: '400px',
            height: '500px',
            backgroundColor: 'white',
            borderRadius: '12px',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)',
            zIndex: '9998',
            display: 'none',
            flexDirection: 'column',
            overflow: 'hidden'
        });

        // Create dialog content
        this.chatDialog.innerHTML = `
            <div style="background: #0070f3; color: white; padding: 16px; font-weight: 600; display: flex; justify-content: space-between; align-items: center;">
                <span>🤖 AI Chat Assistant (RAG Enabled)</span>
                <button id="close-chat" style="background: none; border: none; color: white; font-size: 20px; cursor: pointer;">×</button>
            </div>
            <div id="chat-messages" style="flex: 1; padding: 16px; overflow-y: auto; background: #fafafa;">
                <div class="ai-message">👋 Hi! I'm your AI assistant with access to REAL employee data!<br><br>🎯 I can help you with:<br>• Specific employee information and skills<br>• Performance scores and training progress<br>• Real course recommendations<br>• Data analysis from your database<br><br>Ask me about any employee by name or skill!</div>
            </div>
            <div style="padding: 16px; border-top: 1px solid #e0e0e0; display: flex; gap: 8px;">
                <input type="text" id="chat-input" placeholder="Type your message..." style="flex: 1; padding: 12px; border: 1px solid #ddd; border-radius: 6px; outline: none;">
                <button id="send-message" style="padding: 12px 20px; background: #0070f3; color: white; border: none; border-radius: 6px; cursor: pointer;">Send</button>
            </div>
        `;

        document.body.appendChild(this.chatDialog);

        // Add event listeners
        document.getElementById('close-chat').addEventListener('click', () => this.closeChat());
        document.getElementById('send-message').addEventListener('click', () => this.sendMessage());
        document.getElementById('chat-input').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.sendMessage();
        });

        // Add message styles
        this.addMessageStyles();
    }

    addMessageStyles() {
        const style = document.createElement('style');
        style.textContent = `
            .ai-message, .user-message {
                margin-bottom: 12px;
                padding: 12px 16px;
                border-radius: 12px;
                max-width: 85%;
                word-wrap: break-word;
                line-height: 1.4;
            }
            .ai-message {
                background: #e3f2fd;
                color: #1565c0;
                border: 1px solid #bbdefb;
                margin-right: auto;
                border-bottom-left-radius: 4px;
            }
            .user-message {
                background: #0070f3;
                color: white;
                margin-left: auto;
                border-bottom-right-radius: 4px;
            }
            .typing-indicator {
                font-style: italic;
                opacity: 0.7;
                animation: pulse 1.5s infinite;
            }
            @keyframes pulse {
                0% { opacity: 0.7; }
                50% { opacity: 1; }
                100% { opacity: 0.7; }
            }
            @media (max-width: 768px) {
                #global-chat-dialog {
                    right: 10px !important;
                    left: 10px !important;
                    width: auto !important;
                    bottom: 80px !important;
                }
                #global-chat-button {
                    width: 50px !important;
                    height: 50px !important;
                    font-size: 20px !important;
                }
            }
        `;
        document.head.appendChild(style);
    }

    toggleChat() {
        if (this.isOpen) {
            this.closeChat();
        } else {
            this.openChat();
        }
    }

    openChat() {
        this.chatDialog.style.display = 'flex';
        this.isOpen = true;
        this.chatButton.innerHTML = '×';
        this.chatButton.title = 'Close AI Chat Assistant';
        document.getElementById('chat-input').focus();
    }

    closeChat() {
        this.chatDialog.style.display = 'none';
        this.isOpen = false;
        this.chatButton.innerHTML = '💬';
        this.chatButton.title = 'Open AI Chat Assistant';
    }

    async sendMessage() {
        const input = document.getElementById('chat-input');
        const message = input.value.trim();
        
        if (!message) return;

        // Clear input
        input.value = '';

        // Add user message
        this.addMessage(message, 'user');

        // Show typing indicator
        const typingDiv = this.addMessage('AI is typing...', 'ai', true);

        try {
            const response = await this.callBackendRAGService(message);

            // Remove typing indicator
            typingDiv.remove();

            // Add AI response
            this.addMessage(response, 'ai');

        } catch (error) {
            console.error('Chat error:', error);
            typingDiv.remove();
            this.addMessage('Sorry, I encountered an error. Please try again.', 'ai');
        }

        this.scrollToBottom();
    }

    addMessage(text, sender, isTyping = false) {
        const messagesContainer = document.getElementById('chat-messages');
        const messageDiv = document.createElement('div');
        
        messageDiv.className = sender === 'user' ? 'user-message' : 'ai-message';
        if (isTyping) messageDiv.className += ' typing-indicator';
        
        messageDiv.textContent = text;
        messagesContainer.appendChild(messageDiv);
        
        return messageDiv;
    }

    scrollToBottom() {
        const messagesContainer = document.getElementById('chat-messages');
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    async callBackendRAGService(userMessage) {
        // Add to conversation history
        this.conversationHistory.push({ role: 'user', content: userMessage });

        // Keep history manageable
        if (this.conversationHistory.length > 10) {
            this.conversationHistory = this.conversationHistory.slice(-10);
        }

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
            const aiResponse = data.value || "I received your message but couldn't generate a proper response.";

            // Add to conversation history
            this.conversationHistory.push({ role: 'assistant', content: aiResponse });

            return aiResponse;

        } catch (error) {
            console.error("Backend RAG service error:", error);
            throw error;
        }
    }
}

// Initialize global chatbox when script loads
window.globalChatBox = new GlobalChatBox();
