const express = require('express');
const router = express.Router();
const SessionManager = require('../core/SessionManager');
const { app } = require('../server');

// Get session manager instance
let sessionManager;
app.on('sessionManagerReady', (manager) => {
    sessionManager = manager;
});

// Send message
router.post('/send', async (req, res) => {
    try {
        const { sessionId, to, type, text, url, caption, fileName } = req.body;

        // Validation
        if (!sessionId || !to || !type) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: sessionId, to, type'
            });
        }

        // Validate phone number
        const phoneRegex = /^[0-9]{10,15}$/;
        if (!phoneRegex.test(to.replace(/\D/g, ''))) {
            return res.status(400).json({
                success: false,
                error: 'Invalid phone number format'
            });
        }

        // Create message object
        const message = { type };
        
        switch (type) {
            case 'text':
                if (!text) {
                    return res.status(400).json({
                        success: false,
                        error: 'Text message requires "text" field'
                    });
                }
                message.text = text;
                break;
                
            case 'image':
                if (!url) {
                    return res.status(400).json({
                        success: false,
                        error: 'Image message requires "url" field'
                    });
                }
                message.url = url;
                message.caption = caption || '';
                break;
                
            case 'pdf':
                if (!url) {
                    return res.status(400).json({
                        success: false,
                        error: 'PDF message requires "url" field'
                    });
                }
                message.url = url;
                message.fileName = fileName || 'document.pdf';
                break;
                
            default:
                return res.status(400).json({
                    success: false,
                    error: `Unsupported message type: ${type}`
                });
        }

        // Get session manager (fallback)
        if (!sessionManager) {
            const { io } = require('../server');
            sessionManager = new SessionManager(io);
            sessionManager.startRegistering();
        }

        // Send message
        const result = await sessionManager.sendMessage(sessionId, to, message);
        
        res.json({
            success: true,
            message: 'Message sent successfully',
            data: result
        });

    } catch (error) {
        console.error('Error sending message:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'Failed to send message'
        });
    }
});

// Get message status (placeholder for future)
router.get('/status/:messageId', async (req, res) => {
    res.json({
        success: true,
        status: 'delivered',
        messageId: req.params.messageId
    });
});

module.exports = router;