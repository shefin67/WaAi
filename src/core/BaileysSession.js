const { default: makeWASocket, DisconnectReason, useMultiFileAuthState, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const { Boom } = require('@hapi/boom');
const fs = require('fs').promises;
const path = require('path');
const qrcode = require('qrcode');

class BaileysSession {
    constructor(sessionId, io) {
        this.sessionId = sessionId;
        this.io = io;
        this.sock = null;
        this.status = 'CONNECTING';
        this.listeners = new Map();
    }

    on(event, callback) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, []);
        }
        this.listeners.get(event).push(callback);
    }

    emit(event, data) {
        if (this.listeners.has(event)) {
            this.listeners.get(event).forEach(callback => callback(data));
        }
    }

    async start() {
        try {
            // Create session directory
            const sessionDir = path.join(__dirname, '..', 'sessions', this.sessionId);
            await fs.mkdir(sessionDir, { recursive: true });

            // Load auth state
            const { state, saveCreds } = await useMultiFileAuthState(sessionDir);

            // Fetch latest version
            const { version } = await fetchLatestBaileysVersion();

            // Create socket
            this.sock = makeWASocket({
                version,
                auth: state,
                printQRInTerminal: false,
                defaultQueryTimeoutMs: 60000,
                emitOwnEvents: true,
            });

            // Handle credentials update
            this.sock.ev.on('creds.update', saveCreds);

            // Handle connection update
            this.sock.ev.on('connection.update', async (update) => {
                const { connection, lastDisconnect, qr } = update;

                if (qr) {
                    // Generate QR code
                    const qrImage = await qrcode.toDataURL(qr);
                    this.emit('qr', qrImage);
                    this.status = 'QR_GENERATED';
                    this.emit('status', this.status);
                }

                if (connection === 'open') {
                    console.log(`✅ Session ${this.sessionId} connected`);
                    this.status = 'READY';
                    this.emit('status', this.status);
                    this.emit('connection_update', { connection: 'open' });
                }

                if (connection === 'close') {
                    const shouldReconnect = (lastDisconnect?.error instanceof Boom)?.output?.statusCode !== DisconnectReason.loggedOut;
                    
                    console.log(`❌ Session ${this.sessionId} disconnected:`, lastDisconnect?.error?.message);
                    
                    if (shouldReconnect) {
                        this.status = 'RECONNECTING';
                        this.emit('status', this.status);
                        setTimeout(() => this.start(), 3000);
                    } else {
                        this.status = 'LOGGED_OUT';
                        this.emit('status', this.status);
                    }
                }

                this.emit('connection_update', update);
            });

            // Handle messages
            this.sock.ev.on('messages.upsert', (m) => {
                console.log('New message received:', m);
            });

            console.log(`🔄 Session ${this.sessionId} started`);

        } catch (error) {
            console.error(`Error starting session ${this.sessionId}:`, error);
            this.status = 'FAILED';
            this.emit('status', this.status);
            throw error;
        }
    }

    async sendMessage(to, message) {
        if (!this.sock || this.status !== 'READY') {
            throw new Error('Session not ready');
        }

        try {
            const jid = to.includes('@') ? to : `${to}@s.whatsapp.net`;
            
            let content;
            switch (message.type) {
                case 'text':
                    content = { text: message.text };
                    break;
                case 'image':
                    content = {
                        image: { url: message.url },
                        caption: message.caption
                    };
                    break;
                case 'pdf':
                    content = {
                        document: { url: message.url },
                        mimetype: 'application/pdf',
                        fileName: message.fileName || 'document.pdf'
                    };
                    break;
                default:
                    throw new Error(`Unsupported message type: ${message.type}`);
            }

            const result = await this.sock.sendMessage(jid, content);
            return { success: true, messageId: result.key.id };

        } catch (error) {
            console.error('Error sending message:', error);
            throw error;
        }
    }

    async logout() {
        if (this.sock) {
            await this.sock.logout();
            this.sock = null;
        }
        this.status = 'LOGGED_OUT';
        this.emit('status', this.status);
    }

    async requestPairingCode(phoneNumber) {
        if (!this.sock) {
            throw new Error('Session not initialized');
        }

        try {
            const code = await this.sock.requestPairingCode(phoneNumber);
            this.emit('pairing_code', code);
            return code;
        } catch (error) {
            console.error('Error requesting pairing code:', error);
            throw error;
        }
    }

    getStatus() {
        return this.status;
    }
}

module.exports = BaileysSession;