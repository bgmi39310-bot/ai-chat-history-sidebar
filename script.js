// Global Application State in memory (No localStorage, no alert, no form submit)
const state = {
    chats: [
        {
            id: 'chat-1',
            title: 'Getting Started with AI',
            messages: [
                { role: 'user', content: 'Hello! How can you help me?' },
                { role: 'assistant', content: 'Hello! I am your AI assistant. Feel free to ask me anything or select another chat from the sidebar.' }
            ]
        },
        {
            id: 'chat-2',
            title: 'Web Development Tips',
            messages: [
                { role: 'user', content: 'What is semantic HTML?' },
                { role: 'assistant', content: 'Semantic HTML introduces meaning to the web page rather than just presentation. Examples include <header>, <article>, and <footer>.' }
            ]
        }
    ],
    currentChatId: 'chat-1',
    searchQuery: '',
    isGenerating: false
};

// DOM Elements
const sidebar = document.getElementById('sidebar');
const sidebarToggle = document.getElementById('sidebarToggle');
const sidebarBackdrop = document.getElementById('sidebarBackdrop');
const chatHistoryList = document.getElementById('chatHistoryList');
const searchInput = document.getElementById('searchInput');
const newChatBtn = document.getElementById('newChatBtn');
const currentChatTitle = document.getElementById('currentChatTitle');
const chatMessages = document.getElementById('chatMessages');
const chatForm = document.getElementById('chatForm');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const inputError = document.getElementById('inputError');
const toastContainer = document.getElementById('toastContainer');

// --- Helper Functions ---

// Sanitize user text to prevent XSS (Using textContent)
function sanitizeText(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Generate unique ID safely
function generateId() {
    return 'chat_' + Date.now() + '_' + Math.random().toString(36.substring(2, 9));
}

// --- Render Functions ---

function renderChatHistory() {
    chatHistoryList.innerHTML = '';
    
    const query = state.searchQuery.trim().toLowerCase();
    const filteredChats = state.chats.filter(chat => 
        chat.title.toLowerCase().includes(query)
    );

    if (filteredChats.length === 0) {
        const emptyDiv = document.createElement('div');
        emptyDiv.className = 'chat-history-item';
        emptyDiv.style.justifyContent = 'center';
        emptyDiv.style.color = 'var(--text-secondary)';
        emptyDiv.textContent = 'No chats found';
        chatHistoryList.appendChild(emptyDiv);
        return;
    }

    filteredChats.forEach(chat => {
        const item = document.createElement('div');
        item.className = `chat-history-item ${chat.id === state.currentChatId ? 'active' : ''}`;
        item.setAttribute('role', 'button');
        item.setAttribute('tabindex', '0');
        item.setAttribute('aria-label', `Chat: ${chat.title}`);

        const titleSpan = document.createElement('span');
        titleSpan.className = 'chat-title-text';
        titleSpan.textContent = chat.title;

        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'chat-delete-btn';
        deleteBtn.setAttribute('aria-label', `Delete chat ${chat.title}`);
        deleteBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';

        // Switch chat handler
        item.addEventListener('click', (e) => {
            if (e.target.closest('.chat-delete-btn')) return;
            switchChat(chat.id);
            closeMobileSidebar();
        });

        // Keyboard accessibility for chat item
        item.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                switchChat(chat.id);
                closeMobileSidebar();
            }
        });

        // Delete chat handler with inline Undo (no confirm(), no alert())
        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            deleteChatWithUndo(chat.id);
        });

        item.appendChild(titleSpan);
        item.appendChild(deleteBtn);
        chatHistoryList.appendChild(item);
    });
}

function renderActiveChat() {
    const currentChat = state.chats.find(c => c.id === state.currentChatId);
    
    if (!currentChat) {
        currentChatTitle.textContent = 'Select or Start a Chat';
        chatMessages.innerHTML = `
            <div class="welcome-screen">
                <i class="fa-solid fa-robot fa-3x"></i>
                <h2>Welcome to AI Chat</h2>
                <p>Select a chat from the sidebar or click "New Chat" to begin.</p>
            </div>
        `;
        return;
    }

    currentChatTitle.textContent = currentChat.title;
    chatMessages.innerHTML = '';

    if (currentChat.messages.length === 0) {
        const welcomeDiv = document.createElement('div');
        welcomeDiv.className = 'welcome-screen';
        welcomeDiv.innerHTML = `
            <i class="fa-solid fa-comments fa-3x"></i>
            <h2>${sanitizeText(currentChat.title)}</h2>
            <p>Send a message to start the conversation.</p>
        `;
        chatMessages.appendChild(welcomeDiv);
        return;
    }

    currentChat.messages.forEach(msg => {
        const msgDiv = document.createElement('div');
        msgDiv.className = `message ${msg.role}`;

        const avatarDiv = document.createElement('div');
        avatarDiv.className = 'message-avatar';
        avatarDiv.innerHTML = msg.role === 'user' ? '<i class="fa-solid fa-user"></i>' : '<i class="fa-solid fa-robot"></i>';

        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        contentDiv.textContent = msg.content; // Safe rendering

        msgDiv.appendChild(avatarDiv);
        msgDiv.appendChild(contentDiv);
        chatMessages.appendChild(msgDiv);
    });

    // Scroll to bottom safely
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// --- Core Actions ---

function switchChat(chatId) {
    if (state.isGenerating) return;
    state.currentChatId = chatId;
    renderChatHistory();
    renderActiveChat();
}

function createNewChat() {
    if (state.isGenerating) return;
    
    const newChat = {
        id: generateId(),
        title: 'New Chat',
        messages: []
    };

    state.chats.unshift(newChat);
    state.currentChatId = newChat.id;
    
    renderChatHistory();
    renderActiveChat();
    closeMobileSidebar();
    messageInput.focus();
}

function deleteChatWithUndo(chatId) {
    const chatIndex = state.chats.findIndex(c => c.id === chatId);
    if (chatIndex === -1) return;

    const deletedChat = state.chats[chatIndex];
    const wasActive = state.currentChatId === chatId;

    // Remove from state temporarily
    state.chats.splice(chatIndex, 1);

    // Handle active chat switching if active chat was deleted
    if (wasActive) {
        state.currentChatId = state.chats.length > 0 ? state.chats[0].id : null;
    }

    renderChatHistory();
    renderActiveChat();

    // Show custom toast with Undo button instead of window.confirm
    showUndoToast(deletedChat, chatIndex, wasActive);
}

function showUndoToast(chatObj, originalIndex, wasActive) {
    const toast = document.createElement('div');
    toast.className = 'toast';

    const textSpan = document.createElement('span');
    textSpan.textContent = `Deleted "${chatObj.title}"`;

    const undoBtn = document.createElement('button');
    undoBtn.textContent = 'Undo';
    undoBtn.setAttribute('aria-label', `Undo deletion of ${chatObj.title}`);

    let isUndone = false;

    const timeoutId = setTimeout(() => {
        if (!isUndone && toast.parentNode) {
            toast.remove();
        }
    }, 5000);

    undoBtn.addEventListener('click', () => {
        isUndone = true;
        clearTimeout(timeoutId);
        
        // Restore chat
        state.chats.splice(originalIndex, 0, chatObj);
        if (wasActive) {
            state.currentChatId = chatObj.id;
        }

        renderChatHistory();
        renderActiveChat();
        toast.remove();
    });

    toast.appendChild(textSpan);
    toast.appendChild(undoBtn);
    toastContainer.appendChild(toast);
}

// --- Mobile Sidebar Controls ---

function toggleMobileSidebar() {
    sidebar.classList.toggle('open');
    sidebarBackdrop.classList.toggle('open');
}

function closeMobileSidebar() {
    sidebar.classList.remove('open');
    sidebarBackdrop.classList.remove('open');
}

// --- Event Listeners & Validations ---

sidebarToggle.addEventListener('click', toggleMobileSidebar);
sidebarBackdrop.addEventListener('click', closeMobileSidebar);
newChatBtn.addEventListener('click', createNewChat);

// Search input handling
searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderChatHistory();
});

// Textarea auto-resize and validation
messageInput.addEventListener('input', () => {
    // Reset height to calculate scrollHeight properly
    messageInput.style.height = 'auto';
    messageInput.style.height = Math.min(messageInput.scrollHeight, 150) + 'px';

    const text = messageInput.value.trim();
    
    // Input validation: Check empty or exceeding limit
    if (text.length === 0) {
        sendBtn.disabled = true;
        inputError.textContent = '';
    } else if (text.length > 2000) {
        sendBtn.disabled = true;
        inputError.textContent = 'Message is too long (max 2000 characters)';
    } else {
        sendBtn.disabled = false;
        inputError.textContent = '';
    }
});

// Handle Shift+Enter for new line, Enter to submit
messageInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (!sendBtn.disabled && !state.isGenerating) {
            chatForm.requestSubmit ? chatForm.requestSubmit() : chatForm.dispatchEvent(new Event('submit', { cancelable: true }));
        }
    }
});

// Chat Form Submission (No standard form submit page reload, using custom logic)
chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (state.isGenerating) return;

    const text = messageInput.value.trim();
    if (text.length === 0 || text.length > 2000) return;

    // Ensure there is an active chat
    let activeChat = state.chats.find(c => c.id === state.currentChatId);
    if (!activeChat) {
        createNewChat();
        activeChat = state.chats[0];
    }

    // Update title if it's the first message in "New Chat"
    if (activeChat.messages.length === 0 && activeChat.title === 'New Chat') {
        activeChat.title = text.length > 30 ? text.substring(0, 30) + '...' : text;
    }

    // Add user message
    activeChat.messages.push({ role: 'user', content: text });

    // Reset input
    messageInput.value = '';
    messageInput.style.height = 'auto';
    sendBtn.disabled = true;
    inputError.textContent = '';

    renderChatHistory();
    renderActiveChat();

    // Simulate AI response stream / reply safely
    state.isGenerating = true;
    
    setTimeout(() => {
        const aiResponses = [
            "That's an interesting point! Can you elaborate more?",
            "I understand. Here is how you can approach that problem...",
            "Got it! Let me know if you need any further assistance with this.",
            "That sounds great. What would you like to explore next?"
        ];
        const randomReply = aiResponses[Math.floor(Math.random() * aiResponses.length)];

        activeChat.messages.push({ role: 'assistant', content: randomReply });
        state.isGenerating = false;
        
        renderActiveChat();
    }, 800);
});

// --- Initial Render ---
renderChatHistory();
renderActiveChat();