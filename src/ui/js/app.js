// Global Socket.IO connection
const socket = io();

// Toast notification system
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container') || createToastContainer();
    const toast = document.createElement('div');
    toast.className = `toast alert-${type}`;
    toast.innerHTML = `
        <i class="fas fa-${getToastIcon(type)}"></i>
        <span>${message}</span>
    `;
    
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        setTimeout(() => toast.remove(), 300);
    }, 5000);
}

function getToastIcon(type) {
    const icons = {
        success: 'check-circle',
        error: 'exclamation-circle',
        warning: 'exclamation-triangle',
        info: 'info-circle'
    };
    return icons[type] || 'info-circle';
}

function createToastContainer() {
    const container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
    return container;
}

// Loading overlay
function showLoading(message = 'Processing...') {
    let overlay = document.getElementById('loading-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'loading-overlay';
        overlay.className = 'loading-overlay';
        overlay.innerHTML = `
            <div class="loading-spinner"></div>
            <p>${message}</p>
        `;
        document.body.appendChild(overlay);
    }
    overlay.classList.add('show');
}

function hideLoading() {
    const overlay = document.getElementById('loading-overlay');
    if (overlay) {
        overlay.classList.remove('show');
    }
}

// API helper functions
async function apiRequest(endpoint, options = {}) {
    const defaultOptions = {
        headers: {
            'Content-Type': 'application/json'
        }
    };
    
    const mergedOptions = { ...defaultOptions, ...options };
    
    try {
        const response = await fetch(endpoint, mergedOptions);
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || 'API request failed');
        }
        
        return data;
    } catch (error) {
        console.error('API Error:', error);
        showToast(error.message, 'error');
        throw error;
    }
}

// Session management functions
async function createSession(method, name = '', mobile = '') {
    try {
        showLoading('Creating session...');
        
        const response = await apiRequest('/api/sessions', {
            method: 'POST',
            body: JSON.stringify({ method, name, mobile })
        });
        
        showToast(`Session created: ${response.session.sessionId}`, 'success');
        return response.session;
        
    } catch (error) {
        showToast('Failed to create session', 'error');
        throw error;
    } finally {
        hideLoading();
    }
}

async function deleteSession(sessionId) {
    if (!confirm('Are you sure you want to delete this session?')) {
        return;
    }
    
    try {
        showLoading('Deleting session...');
        
        await apiRequest(`/api/sessions/${sessionId}`, {
            method: 'DELETE'
        });
        
        showToast('Session deleted successfully', 'success');
        
        // Refresh session list
        if (typeof refreshSessions === 'function') {
            refreshSessions();
        }
        
    } catch (error) {
        showToast('Failed to delete session', 'error');
    } finally {
        hideLoading();
    }
}

async function sendTestMessage(sessionId) {
    const to = prompt('Enter phone number for test message (without +):');
    if (!to) return;
    
    try {
        showLoading('Sending test message...');
        
        const response = await apiRequest('/api/messages/send', {
            method: 'POST',
            body: JSON.stringify({
                sessionId,
                to,
                type: 'text',
                text: '🚀 Test message from WhatsApp Session Manager\n\nThis is a test message sent via the automation system.'
            })
        });
        
        showToast('Test message sent successfully!', 'success');
        
    } catch (error) {
        showToast('Failed to send test message', 'error');
    } finally {
        hideLoading();
    }
}

// QR Code handling
function setupQRListener(sessionId) {
    socket.on(`qr:${sessionId}`, (qrCode) => {
        const qrImg = document.getElementById('qr-code');
        if (qrImg) {
            qrImg.src = qrCode;
        }
        showToast('QR Code generated. Scan with WhatsApp.', 'info');
    });
    
    socket.on(`connection:${sessionId}`, (update) => {
        if (update.connection === 'open') {
            showToast('✅ WhatsApp connected successfully!', 'success');
            setTimeout(() => {
                window.location.href = '/dashboard';
            }, 2000);
        }
    });
}

// Pairing code handling
function setupPairingListener(sessionId) {
    socket.on(`pairing:${sessionId}`, (code) => {
        const codeDisplay = document.getElementById('pairing-code-display');
        const codeElement = document.getElementById('pairing-code');
        
        if (codeDisplay && codeElement) {
            codeElement.textContent = code;
            codeDisplay.classList.add('show');
            showToast(`Pairing code generated: ${code}`, 'info');
        }
    });
    
    socket.on(`connection:${sessionId}`, (update) => {
        if (update.connection === 'open') {
            showToast('✅ WhatsApp connected successfully!', 'success');
            setTimeout(() => {
                window.location.href = '/dashboard';
            }, 2000);
        }
    });
}

// Message type switching
function setupMessageTypeSwitcher() {
    const tabs = document.querySelectorAll('.type-tab');
    const contents = document.querySelectorAll('.message-type-content');
    
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const type = tab.dataset.type;
            
            // Update active tab
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            
            // Show corresponding content
            contents.forEach(content => {
                content.classList.remove('active');
                if (content.dataset.type === type) {
                    content.classList.add('active');
                }
            });
            
            // Update preview
            updateMessagePreview();
        });
    });
}

function updateMessagePreview() {
    const activeTab = document.querySelector('.type-tab.active');
    if (!activeTab) return;
    
    const type = activeTab.dataset.type;
    const preview = document.getElementById('message-preview');
    if (!preview) return;
    
    let previewHTML = '';
    
    switch (type) {
        case 'text':
            const text = document.getElementById('message-text')?.value || 'Your message here...';
            previewHTML = `<div class="whatsapp-message">${text}</div>`;
            break;
            
        case 'image':
            const caption = document.getElementById('image-caption')?.value || 'Image caption...';
            previewHTML = `
                <div class="whatsapp-media">
                    <div class="media-preview">
                        <i class="fas fa-image"></i>
                        <span>Image Preview</span>
                    </div>
                    <div class="media-caption">${caption}</div>
                </div>
            `;
            break;
            
        case 'pdf':
            const fileName = document.getElementById('pdf-filename')?.value || 'document.pdf';
            previewHTML = `
                <div class="whatsapp-document">
                    <i class="fas fa-file-pdf"></i>
                    <div class="document-info">
                        <strong>${fileName}</strong>
                        <span>PDF Document</span>
                    </div>
                </div>
            `;
            break;
    }
    
    preview.innerHTML = previewHTML;
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
    // Initialize message type switcher
    setupMessageTypeSwitcher();
    
    // Setup form inputs
    const inputs = document.querySelectorAll('input, textarea');
    inputs.forEach(input => {
        input.addEventListener('input', updateMessagePreview);
    });
    
    // Handle form submissions
    const forms = document.querySelectorAll('form');
    forms.forEach(form => {
        form.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const submitBtn = this.querySelector('button[type="submit"]');
            const originalText = submitBtn.innerHTML;
            
            try {
                submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processing...';
                submitBtn.disabled = true;
                
                const formData = new FormData(this);
                const data = Object.fromEntries(formData.entries());
                
                // Handle specific form actions
                if (this.id === 'send-message-form') {
                    const response = await apiRequest('/api/messages/send', {
                        method: 'POST',
                        body: JSON.stringify(data)
                    });
                    
                    showToast('Message sent successfully!', 'success');
                    this.reset();
                    updateMessagePreview();
                }
                
            } catch (error) {
                console.error('Form submission error:', error);
            } finally {
                submitBtn.innerHTML = originalText;
                submitBtn.disabled = false;
            }
        });
    });
    
    // Auto-refresh sessions every 30 seconds on dashboard
    if (window.location.pathname === '/' || window.location.pathname === '/dashboard') {
        setInterval(() => {
            if (typeof refreshSessions === 'function') {
                refreshSessions();
            }
        }, 30000);
    }
});

// Export functions for global use
window.apiRequest = apiRequest;
window.showToast = showToast;
window.showLoading = showLoading;
window.hideLoading = hideLoading;
window.createSession = createSession;
window.deleteSession = deleteSession;
window.sendTestMessage = sendTestMessage;
window.setupQRListener = setupQRListener;
window.setupPairingListener = setupPairingListener;