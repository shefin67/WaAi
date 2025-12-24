require('dotenv').config();
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: process.env.SOCKET_ORIGIN || "*",
        methods: ["GET", "POST"]
    }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'ui')));

// Import routes
const sessionRoutes = require('./routes/sessions.routes');
const messageRoutes = require('./routes/messages.routes');

// Use routes
app.use('/api/sessions', sessionRoutes);
app.use('/api/messages', messageRoutes);

// Serve UI files
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'ui', 'index.html'));
});

app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, 'ui', 'login.html'));
});

app.get('/login-phone', (req, res) => {
    res.sendFile(path.join(__dirname, 'ui', 'login-phone.html'));
});

app.get('/dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, 'ui', 'dashboard.html'));
});

app.get('/send', (req, res) => {
    res.sendFile(path.join(__dirname, 'ui', 'send.html'));
});

// Import and initialize Session Manager
const SessionManager = require('./core/SessionManager');
const sessionManager = new SessionManager(io);

// Start registering sessions
sessionManager.startRegistering();

// Start server
const PORT = process.env.PORT || 4001;
server.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📱 App: ${process.env.APP_NAME}`);
});

// Socket.IO connection
io.on('connection', (socket) => {
    console.log('🔌 New client connected:', socket.id);
    
    socket.on('disconnect', () => {
        console.log('🔌 Client disconnected:', socket.id);
    });
});

module.exports = { app, server, io };