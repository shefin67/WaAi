const express = require('express');
const router = express.Router();
const sessionStore = require('../core/sessionStore');
const { v4: uuidv4 } = require('uuid');

// Get all sessions
router.get('/', async (req, res) => {
    try {
        const sessions = await sessionStore.getAllSessions();
        res.json({ success: true, sessions });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Create new session
router.post('/', async (req, res) => {
    try {
        const { name, method, mobile } = req.body;
        
        if (!method || !['qr', 'phone'].includes(method)) {
            return res.status(400).json({ 
                success: false, 
                error: 'Invalid method. Use "qr" or "phone"' 
            });
        }

        const sessionId = `${method}_${uuidv4().split('-')[0]}`;
        
        const session = {
            sessionId,
            name: name || `${method.toUpperCase()} Session`,
            mobile: mobile || '',
            method,
            status: 'REGISTERING',
            createdAt: new Date().toISOString()
        };

        await sessionStore.addSession(session);
        
        res.json({ 
            success: true, 
            session,
            message: `Session created. Please complete ${method} login.`
        });

    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get specific session
router.get('/:id', async (req, res) => {
    try {
        const session = await sessionStore.getSession(req.params.id);
        if (!session) {
            return res.status(404).json({ success: false, error: 'Session not found' });
        }
        res.json({ success: true, session });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Update session
router.put('/:id', async (req, res) => {
    try {
        const updates = req.body;
        const session = await sessionStore.updateSession(req.params.id, updates);
        
        if (!session) {
            return res.status(404).json({ success: false, error: 'Session not found' });
        }
        
        res.json({ success: true, session });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Delete session
router.delete('/:id', async (req, res) => {
    try {
        const success = await sessionStore.deleteSession(req.params.id);
        res.json({ success, message: 'Session deleted' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Request re-login
router.post('/:id/relogin', async (req, res) => {
    try {
        await sessionStore.updateSession(req.params.id, { status: 'REGISTERING' });
        res.json({ success: true, message: 'Session marked for re-login' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;