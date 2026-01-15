"use strict";
// ============================================
// Web Server - HTTP + WebSocket for Web UI
// ============================================
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.webServer = exports.WebServer = void 0;
const http = __importStar(require("http"));
const events_1 = require("events");
const ai_1 = require("../ai");
const config_1 = require("../config");
const modules_1 = require("../modules");
const ActionParser_1 = require("../ai/ActionParser");
const logger_1 = require("../utils/logger");
class WebServer extends events_1.EventEmitter {
    server = null;
    clients = new Map();
    aiAgent = null;
    port = 3000;
    trustMode = false;
    async start(port = 3000) {
        this.port = port;
        // Initialize config and AI
        await config_1.configManager.initialize();
        if (config_1.configManager.isFirstRun()) {
            throw new Error('Please run "xaia setup" first to configure the AI model.');
        }
        this.aiAgent = new ai_1.AIAgent();
        await this.aiAgent.initialize(config_1.configManager.getAIModel());
        // Initialize modules
        modules_1.codeModule.setWorkingDir(process.cwd());
        modules_1.shellModule.setWorkingDir(process.cwd());
        modules_1.toolModule.setWorkingDir(process.cwd());
        // Create HTTP server
        this.server = http.createServer((req, res) => this.handleRequest(req, res));
        // Simple WebSocket implementation
        this.server.on('upgrade', (req, socket, head) => {
            this.handleUpgrade(req, socket, head);
        });
        return new Promise((resolve, reject) => {
            this.server.listen(port, () => {
                logger_1.logger.info(`XAIA Web Server started on http://localhost:${port}`);
                resolve();
            });
            this.server.on('error', reject);
        });
    }
    handleRequest(req, res) {
        const url = req.url || '/';
        // CORS headers
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        if (req.method === 'OPTIONS') {
            res.writeHead(200);
            res.end();
            return;
        }
        // API endpoints
        if (url.startsWith('/api/')) {
            this.handleAPI(req, res);
            return;
        }
        // Serve static files
        if (url === '/' || url === '/index.html') {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(this.getIndexHTML());
            return;
        }
        // 404
        res.writeHead(404);
        res.end('Not Found');
    }
    async handleAPI(req, res) {
        const url = req.url || '';
        // POST /api/chat - Single chat message
        if (url === '/api/chat' && req.method === 'POST') {
            let body = '';
            req.on('data', chunk => body += chunk);
            req.on('end', async () => {
                try {
                    const { message } = JSON.parse(body);
                    const response = await this.processMessage(message);
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify(response));
                }
                catch (error) {
                    res.writeHead(500, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: String(error) }));
                }
            });
            return;
        }
        // GET /api/status
        if (url === '/api/status' && req.method === 'GET') {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                status: 'running',
                trustMode: this.trustMode,
                cwd: process.cwd(),
            }));
            return;
        }
        // POST /api/trust
        if (url === '/api/trust' && req.method === 'POST') {
            let body = '';
            req.on('data', chunk => body += chunk);
            req.on('end', () => {
                const { enabled } = JSON.parse(body);
                this.trustMode = enabled;
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ trustMode: this.trustMode }));
            });
            return;
        }
        res.writeHead(404);
        res.end('API Not Found');
    }
    handleUpgrade(req, socket, head) {
        // Simple WebSocket handshake
        const key = req.headers['sec-websocket-key'];
        if (!key) {
            socket.destroy();
            return;
        }
        const crypto = require('crypto');
        const acceptKey = crypto
            .createHash('sha1')
            .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
            .digest('base64');
        const headers = [
            'HTTP/1.1 101 Switching Protocols',
            'Upgrade: websocket',
            'Connection: Upgrade',
            `Sec-WebSocket-Accept: ${acceptKey}`,
            '',
            '',
        ].join('\r\n');
        socket.write(headers);
        const clientId = `ws-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const client = { id: clientId, socket, isAlive: true };
        this.clients.set(clientId, client);
        socket.on('data', (data) => this.handleWSData(client, data));
        socket.on('close', () => this.clients.delete(clientId));
        socket.on('error', () => this.clients.delete(clientId));
        // Send welcome message
        this.sendToClient(client, { type: 'status', content: 'Connected to XAIA Web' });
    }
    handleWSData(client, data) {
        try {
            // Decode WebSocket frame
            const decoded = this.decodeWSFrame(data);
            if (!decoded)
                return;
            const message = JSON.parse(decoded);
            if (message.type === 'chat' && message.content) {
                this.handleWSChat(client, message.content);
            }
        }
        catch (error) {
            logger_1.logger.error('WebSocket message error:', error);
        }
    }
    async handleWSChat(client, content, retryCount = 0) {
        if (!this.aiAgent)
            return;
        const MAX_RETRIES = 3;
        try {
            // Send thinking status
            this.sendToClient(client, { type: 'status', content: 'thinking' });
            // Stream response with tag filtering and reasoning support
            let fullResponse = '';
            let displayBuffer = '';
            const response = await this.aiAgent.streamChat(content, (chunk) => {
                fullResponse += chunk;
                displayBuffer += chunk;
                // Filter out system tags for display
                const cleaned = this.stripSystemTags(displayBuffer);
                if (cleaned !== displayBuffer) {
                    displayBuffer = '';
                    if (cleaned.length > 0) {
                        this.sendToClient(client, { type: 'stream', content: cleaned });
                    }
                }
                else if (displayBuffer.length > 100) {
                    // Send buffered content if no incomplete tags
                    this.sendToClient(client, { type: 'stream', content: displayBuffer });
                    displayBuffer = '';
                }
            }, 
            // DeepSeek R1 reasoning callback
            async (reasoning) => {
                this.sendToClient(client, { type: 'reasoning', content: reasoning });
            });
            // Send any remaining buffered content
            if (displayBuffer.length > 0) {
                const cleaned = this.stripSystemTags(displayBuffer, true);
                if (cleaned.length > 0) {
                    this.sendToClient(client, { type: 'stream', content: cleaned });
                }
            }
            // Parse and execute actions
            const actions = ActionParser_1.actionParser.parse(response.content);
            if (actions.length > 0) {
                this.sendToClient(client, { type: 'status', content: 'executing' });
                let hasFailures = false;
                const results = [];
                for (const action of actions) {
                    // Send start notification
                    this.sendToClient(client, {
                        type: 'tool_op',
                        operation: {
                            id: `${Date.now()}-${action.type}`,
                            timestamp: new Date(),
                            module: this.getModuleType(action.type),
                            type: action.type,
                            target: action.path || action.command || action.query || '',
                            status: 'running'
                        }
                    });
                    const result = await this.executeAction(action);
                    results.push({ action, result });
                    if (!result.success) {
                        hasFailures = true;
                    }
                    // Send completion
                    this.sendToClient(client, {
                        type: 'tool_op',
                        operation: {
                            id: `${Date.now()}-${action.type}`,
                            timestamp: new Date(),
                            module: this.getModuleType(action.type),
                            type: action.type,
                            target: action.path || action.command || action.query || '',
                            status: result.success ? 'success' : 'failed',
                            output: result.output?.substring(0, 200),
                            error: result.error
                        }
                    });
                    this.sendToClient(client, {
                        type: 'result',
                        data: { action: action.type, ...result }
                    });
                }
                // Auto-retry mechanism: if there are failures and we haven't exceeded max retries
                if (hasFailures && retryCount < MAX_RETRIES) {
                    const errorSummary = results
                        .filter(r => !r.result.success)
                        .map(r => `${r.action.type}: ${r.result.error}`)
                        .join('; ');
                    this.sendToClient(client, {
                        type: 'stream',
                        content: `\n\n[Auto-retry ${retryCount + 1}/${MAX_RETRIES}] Errors detected: ${errorSummary}\n`
                    });
                    // Ask AI to retry with error context
                    const retryPrompt = `The previous actions failed with these errors:\n${errorSummary}\n\nPlease analyze the errors and retry with corrections.`;
                    await this.handleWSChat(client, retryPrompt, retryCount + 1);
                    return;
                }
            }
            // Send complete
            this.sendToClient(client, { type: 'status', content: 'complete' });
        }
        catch (error) {
            // Network/API errors also trigger retry
            if (retryCount < MAX_RETRIES) {
                this.sendToClient(client, {
                    type: 'stream',
                    content: `\n\n[Auto-retry ${retryCount + 1}/${MAX_RETRIES}] Connection error, retrying...\n`
                });
                await new Promise(resolve => setTimeout(resolve, 1000 * (retryCount + 1))); // Exponential backoff
                await this.handleWSChat(client, content, retryCount + 1);
            }
            else {
                this.sendToClient(client, {
                    type: 'error',
                    content: error instanceof Error ? error.message : 'Unknown error'
                });
            }
        }
    }
    /**
     * Strip system tags from AI output for display
     * @param content Content to clean
     * @param force Force cleaning even if tag might be incomplete
     */
    stripSystemTags(content, force = false) {
        // Remove complete xaia tags and their content
        let cleaned = content.replace(/<xaia:[^>]+\/>/g, '');
        cleaned = cleaned.replace(/<xaia:[^>]+>[\s\S]*?<\/xaia:[^>]+>/g, '');
        // If not forcing, keep incomplete tags for next chunk
        if (!force && cleaned.includes('<xaia:')) {
            const lastTagStart = cleaned.lastIndexOf('<xaia:');
            if (lastTagStart !== -1 && !cleaned.substring(lastTagStart).includes('>')) {
                return cleaned.substring(0, lastTagStart);
            }
        }
        // Also strip legacy format tags
        cleaned = cleaned.replace(/\[ACTION:[^\]]+\]/g, '');
        cleaned = cleaned.replace(/\[TODO:[^\]]+\]/g, '');
        return cleaned;
    }
    async processMessage(message) {
        if (!this.aiAgent) {
            return { error: 'AI not initialized' };
        }
        const response = await this.aiAgent.chat(message);
        const actions = ActionParser_1.actionParser.parse(response.content);
        const results = [];
        for (const action of actions) {
            const result = await this.executeAction(action);
            results.push({ action: action.type, ...result });
        }
        return {
            response: response.content,
            actions: results,
        };
    }
    async executeAction(action) {
        try {
            switch (action.type) {
                case 'create_folder':
                    if (action.path) {
                        const result = await modules_1.codeModule.createFolder(action.path);
                        return { success: result.success, output: result.output, error: result.error };
                    }
                    break;
                case 'create_file':
                    if (action.path && action.content !== undefined) {
                        const result = await modules_1.codeModule.createFile(action.path, action.content);
                        return { success: result.success, output: result.output, error: result.error };
                    }
                    break;
                case 'edit_file':
                    if (action.path && action.oldContent && action.newContent !== undefined) {
                        const result = await modules_1.codeModule.editFile(action.path, action.oldContent, action.newContent);
                        return { success: result.success, output: result.output, error: result.error };
                    }
                    break;
                case 'run_command':
                    if (action.command) {
                        if (modules_1.shellModule.isDangerousCommand(action.command) && !this.trustMode) {
                            return { success: false, error: 'Dangerous command blocked. Enable trust mode.' };
                        }
                        const result = await modules_1.shellModule.execute({ command: action.command });
                        return { success: result.success, output: result.stdout, error: result.stderr };
                    }
                    break;
                case 'read_file':
                    if (action.path) {
                        const result = await modules_1.toolModule.readFile(action.path, {
                            startLine: action.startLine,
                            endLine: action.endLine,
                        });
                        return { success: result.success, output: result.output, error: result.error };
                    }
                    break;
                case 'find_files':
                    if (action.pattern) {
                        const result = await modules_1.toolModule.searchFiles(action.pattern);
                        return { success: result.success, output: result.output, error: result.error };
                    }
                    break;
                case 'grep_files':
                    if (action.pattern) {
                        const result = await modules_1.toolModule.grepFiles(action.pattern, action.path);
                        return { success: result.success, output: result.output, error: result.error };
                    }
                    break;
                case 'search_web':
                    if (action.query) {
                        const searchResults = await modules_1.webModule.searchWeb(action.query);
                        return {
                            success: true,
                            output: searchResults.map(r => `- ${r.title}: ${r.url}`).join('\n')
                        };
                    }
                    break;
                case 'read_web':
                    if (action.url) {
                        const pageContent = await modules_1.webModule.fetchPage(action.url);
                        const limitedContent = pageContent.content.length > 1000
                            ? pageContent.content.substring(0, 1000) + '\n... (content truncated)'
                            : pageContent.content;
                        return {
                            success: true,
                            output: `Title: ${pageContent.title}\n\nContent:\n${limitedContent}`
                        };
                    }
                    break;
                case 'git_action':
                    if (action.gitAction) {
                        let result;
                        switch (action.gitAction) {
                            case 'status':
                                result = await modules_1.toolModule.gitStatus();
                                break;
                            case 'log':
                                result = await modules_1.toolModule.gitLog({ maxCount: action.gitLimit });
                                break;
                            case 'diff':
                                result = await modules_1.toolModule.gitDiff({ staged: action.staged, file: action.path });
                                break;
                            case 'branches':
                                result = await modules_1.toolModule.gitBranches();
                                break;
                            default: result = { success: false, error: 'Unknown git action' };
                        }
                        return { success: result.success, output: result.output, error: result.error };
                    }
                    break;
                case 'sys_info':
                    if (action.sysInfoType) {
                        let result;
                        switch (action.sysInfoType) {
                            case 'system':
                                result = modules_1.toolModule.getSystemInfo();
                                break;
                            case 'env':
                                result = modules_1.toolModule.getEnvVars(action.envKey);
                                break;
                            case 'tree':
                                result = await modules_1.toolModule.getTree(action.path, { maxDepth: action.depth });
                                break;
                            case 'disk':
                                result = await modules_1.toolModule.getDiskUsage(action.path);
                                break;
                            default: result = { success: false, error: 'Unknown sysinfo type' };
                        }
                        return { success: result.success, output: result.output, error: result.error };
                    }
                    break;
            }
            return { success: false, error: 'Invalid action parameters' };
        }
        catch (error) {
            return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
        }
    }
    getModuleType(actionType) {
        if (['create_file', 'edit_file', 'create_folder'].includes(actionType))
            return 'code';
        if (['run_command'].includes(actionType))
            return 'shell';
        if (['search_web', 'read_web'].includes(actionType))
            return 'web';
        return 'tool';
    }
    sendToClient(client, message) {
        try {
            const data = JSON.stringify(message);
            const frame = this.encodeWSFrame(data);
            client.socket.write(frame);
        }
        catch (error) {
            logger_1.logger.error('Failed to send message:', error);
        }
    }
    decodeWSFrame(buffer) {
        if (buffer.length < 2)
            return null;
        const secondByte = buffer[1];
        const isMasked = (secondByte & 0x80) !== 0;
        let payloadLength = secondByte & 0x7F;
        let offset = 2;
        if (payloadLength === 126) {
            payloadLength = buffer.readUInt16BE(2);
            offset = 4;
        }
        else if (payloadLength === 127) {
            payloadLength = Number(buffer.readBigUInt64BE(2));
            offset = 10;
        }
        let maskKey = null;
        if (isMasked) {
            maskKey = buffer.slice(offset, offset + 4);
            offset += 4;
        }
        const payload = buffer.slice(offset, offset + payloadLength);
        if (isMasked && maskKey) {
            for (let i = 0; i < payload.length; i++) {
                payload[i] ^= maskKey[i % 4];
            }
        }
        return payload.toString('utf-8');
    }
    encodeWSFrame(data) {
        const payload = Buffer.from(data, 'utf-8');
        const length = payload.length;
        let frame;
        if (length < 126) {
            frame = Buffer.alloc(2 + length);
            frame[0] = 0x81; // Text frame
            frame[1] = length;
            payload.copy(frame, 2);
        }
        else if (length < 65536) {
            frame = Buffer.alloc(4 + length);
            frame[0] = 0x81;
            frame[1] = 126;
            frame.writeUInt16BE(length, 2);
            payload.copy(frame, 4);
        }
        else {
            frame = Buffer.alloc(10 + length);
            frame[0] = 0x81;
            frame[1] = 127;
            frame.writeBigUInt64BE(BigInt(length), 2);
            payload.copy(frame, 10);
        }
        return frame;
    }
    getIndexHTML() {
        return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>XAIA - AI Coding Agent</title>
  <!-- Markdown parser with GFM support -->
  <script src="https://cdn.jsdelivr.net/npm/marked@11.1.1/marked.min.js"></script>
  <!-- Syntax highlighting -->
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github-dark.min.css">
  <script src="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js"></script>
  <style>
    * { 
      margin: 0; 
      padding: 0; 
      box-sizing: border-box; 
    }
    body {
      font-family: 'Segoe UI', system-ui, sans-serif;
      background: linear-gradient(135deg, #0a0e14 0%, #1a1f2e 100%);
      color: #e0e0e0;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      /* GPU加速基础配置 */
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
      transform: translateZ(0);
      backface-visibility: hidden;
      perspective: 1000px;
    }
    header {
      background: rgba(30, 136, 229, 0.1);
      border-bottom: 1px solid rgba(30, 136, 229, 0.3);
      padding: 1rem 2rem;
      display: flex;
      align-items: center;
      gap: 1rem;
      /* GPU层提升 */
      will-change: transform;
      transform: translate3d(0, 0, 0);
    }
    .logo {
      font-size: 1.5rem;
      font-weight: bold;
      color: #1e88e5;
      font-family: monospace;
    }
    .status {
      margin-left: auto;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .status-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #4caf50;
    }
    .status-dot.thinking { 
      background: #ff9800; 
      animation: pulse 1s infinite; 
      /* 动画GPU加速 */
      will-change: opacity;
      transform: translate3d(0, 0, 0);
    }
    .status-dot.error { background: #f44336; }
    @keyframes pulse { 
      0%, 100% { opacity: 1; transform: translate3d(0, 0, 0); } 
      50% { opacity: 0.5; transform: translate3d(0, 0, 0); } 
    }
    main {
      flex: 1;
      display: flex;
      flex-direction: column;
      max-width: 1200px;
      width: 100%;
      margin: 0 auto;
      padding: 1rem;
      /* GPU加速容器 */
      will-change: contents;
      transform: translate3d(0, 0, 0);
    }
    #chat {
      flex: 1;
      overflow-y: auto;
      padding: 1rem;
      display: flex;
      flex-direction: column;
      gap: 1rem;
      /* 滚动性能优化 - GPU加速 */
      -webkit-overflow-scrolling: touch;
      will-change: scroll-position;
      transform: translate3d(0, 0, 0);
      contain: layout style paint;
    }
    .message {
      max-width: 80%;
      padding: 1rem;
      border-radius: 12px;
      line-height: 1.5;
      /* 消息卡片GPU加速 */
      will-change: transform, opacity;
      transform: translate3d(0, 0, 0);
      backface-visibility: hidden;
    }
    .message.user {
      align-self: flex-end;
      background: #1e88e5;
      color: white;
    }
    .message.ai {
      align-self: flex-start;
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.1);
    }
    .message pre {
      background: rgba(0, 0, 0, 0.3);
      padding: 0.75rem;
      border-radius: 6px;
      overflow-x: auto;
      margin: 0.5rem 0;
      font-family: 'Consolas', monospace;
      font-size: 0.9em;
    }
    .message code {
      background: rgba(0, 0, 0, 0.2);
      padding: 0.2em 0.4em;
      border-radius: 3px;
      font-family: 'Consolas', monospace;
    }
    .action-result {
      background: rgba(76, 175, 80, 0.1);
      border-left: 3px solid #4caf50;
      padding: 0.75rem;
      margin: 0.5rem 0;
      border-radius: 0 6px 6px 0;
      font-size: 0.9em;
    }
    .action-result.error {
      background: rgba(244, 67, 54, 0.1);
      border-left-color: #f44336;
    }
    
    /* Markdown rendering styles */
    .message.ai h1, .message.ai h2, .message.ai h3 {
      margin: 0.5em 0 0.3em;
      color: #4fc3f7;
    }
    .message.ai h1 { font-size: 1.5em; border-bottom: 1px solid rgba(79, 195, 247, 0.3); padding-bottom: 0.3em; }
    .message.ai h2 { font-size: 1.3em; }
    .message.ai h3 { font-size: 1.1em; }

    .message.ai ul, .message.ai ol {
      margin: 0.5em 0;
      padding-left: 1.5em;
    }
    .message.ai li { margin: 0.2em 0; }

    /* Task list styles */
    .message.ai .task-list-item {
      list-style: none;
      margin-left: -1.5em;
    }
    .message.ai .task-list-item input[type="checkbox"] {
      margin-right: 0.5em;
      cursor: not-allowed;
    }

    .message.ai blockquote {
      border-left: 3px solid #1e88e5;
      padding-left: 1em;
      margin: 0.5em 0;
      color: #b0b0b0;
      font-style: italic;
    }

    /* Table styles */
    .message.ai table {
      border-collapse: collapse;
      margin: 0.5em 0;
      width: 100%;
      font-size: 0.9em;
    }
    .message.ai th, .message.ai td {
      border: 1px solid rgba(255,255,255,0.2);
      padding: 0.5em;
      text-align: left;
    }
    .message.ai th {
      background: rgba(30, 136, 229, 0.2);
      font-weight: bold;
    }
    .message.ai tr:hover {
      background: rgba(255, 255, 255, 0.05);
    }

    /* Enhanced code block with syntax highlighting */
    .message.ai pre {
      background: rgba(0, 0, 0, 0.4);
      padding: 0.75rem;
      border-radius: 6px;
      overflow-x: auto;
      margin: 0.5rem 0;
      font-family: 'Consolas', 'Monaco', monospace;
      font-size: 0.9em;
      will-change: scroll-position;
      transform: translate3d(0, 0, 0);
    }
    .message.ai pre code {
      background: none;
      padding: 0;
    }

    .message.ai code {
      background: rgba(0, 0, 0, 0.2);
      padding: 0.2em 0.4em;
      border-radius: 3px;
      font-family: 'Consolas', 'Monaco', monospace;
    }
    
    #input-area {
      display: flex;
      gap: 0.75rem;
      padding: 1rem;
      background: rgba(255, 255, 255, 0.05);
      border-radius: 12px;
      margin-top: auto;
    }
    #input {
      flex: 1;
      padding: 0.75rem 1rem;
      border: 1px solid rgba(255, 255, 255, 0.2);
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.05);
      color: #e0e0e0;
      font-size: 1rem;
      resize: none;
      min-height: 50px;
      max-height: 200px;
      /* 输入框性能优化 */
      will-change: height, border-color;
      transform: translate3d(0, 0, 0);
      transition: border-color 0.2s ease;
    }
    #input:focus {
      outline: none;
      border-color: #1e88e5;
    }
    button {
      padding: 0.75rem 1.5rem;
      border: none;
      border-radius: 8px;
      background: #1e88e5;
      color: white;
      font-size: 1rem;
      cursor: pointer;
      transition: background 0.2s, transform 0.1s;
      /* 按钮交互GPU加速 */
      will-change: background, transform;
      transform: translate3d(0, 0, 0);
    }
    button:hover { 
      background: #1565c0; 
      transform: translate3d(0, -1px, 0);
    }
    button:active {
      transform: translate3d(0, 0, 0);
    }
    button:disabled { 
      background: #666; 
      cursor: not-allowed;
      transform: translate3d(0, 0, 0);
    }
    .trust-toggle {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.85rem;
      color: #999;
    }
    .trust-toggle input { cursor: pointer; }
    .trust-toggle.active { color: #ff9800; }
    
    /* Sidebar styles */
    .sidebar {
      position: fixed;
      right: 0;
      top: 60px;
      width: 350px;
      height: calc(100vh - 60px);
      background: rgba(20, 25, 35, 0.95);
      border-left: 1px solid rgba(30, 136, 229, 0.3);
      transition: transform 0.3s ease;
      transform: translate3d(0, 0, 0);
      z-index: 100;
      overflow-y: auto;
    }
    .sidebar.collapsed {
      transform: translate3d(350px, 0, 0);
    }
    .sidebar-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem;
      border-bottom: 1px solid rgba(255,255,255,0.1);
    }
    .sidebar-header h3 {
      margin: 0;
      font-size: 1rem;
    }
    #sidebarToggle {
      background: none;
      border: none;
      color: #1e88e5;
      cursor: pointer;
      font-size: 1.2rem;
      padding: 0.5rem;
    }
    .op-section {
      padding: 1rem;
    }
    .op-section h4 {
      margin: 0 0 0.5rem 0;
      font-size: 0.9rem;
      color: #999;
    }
    .tool-op-item {
      background: rgba(255,255,255,0.05);
      padding: 0.75rem;
      margin: 0.5rem 0;
      border-radius: 6px;
      border-left: 3px solid #1e88e5;
    }
    .tool-op-item.running { border-left-color: #ff9800; }
    .tool-op-item.success { border-left-color: #4caf50; }
    .tool-op-item.failed { border-left-color: #f44336; }
    .tool-op-item .op-type {
      font-size: 0.85rem;
      color: #1e88e5;
      margin-bottom: 0.25rem;
    }
    .tool-op-item .op-target {
      font-size: 0.8rem;
      color: #999;
      font-family: monospace;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  </style>
</head>
<body>
  <header>
    <div class="logo">XAIA</div>
    <span style="color: #888;">AI Coding Agent</span>
    <div class="status">
      <div class="status-dot" id="statusDot"></div>
      <span id="statusText">Ready</span>
    </div>
    <label class="trust-toggle" id="trustToggle">
      <input type="checkbox" id="trustMode">
      Trust Mode
    </label>
  </header>
  <main>
    <div id="chat"></div>
    <div id="input-area">
      <textarea id="input" placeholder="Type your request... (Enter to send, Shift+Enter for new line)" rows="1"></textarea>
      <button id="send">Send</button>
    </div>
  </main>
  <div id="sidebar" class="sidebar collapsed">
    <div class="sidebar-header">
      <h3>Tool Operations</h3>
      <button id="sidebarToggle">◀</button>
    </div>
    <div class="sidebar-content">
      <div class="op-section">
        <h4>🔄 Running</h4>
        <div id="activeOps"></div>
      </div>
      <div class="op-section">
        <h4>✅ Recent</h4>
        <div id="recentOps"></div>
      </div>
    </div>
  </div>
  <script>
    const chat = document.getElementById('chat');
    const input = document.getElementById('input');
    const sendBtn = document.getElementById('send');
    const statusDot = document.getElementById('statusDot');
    const statusText = document.getElementById('statusText');
    const trustMode = document.getElementById('trustMode');
    const trustToggle = document.getElementById('trustToggle');

    let ws = null;
    let currentAIMessage = null;
    
    // 流式渲染优化：使用requestAnimationFrame批处理更新
    let pendingStreamUpdate = null;
    let streamBuffer = '';
    
    // Markdown cache
    const markdownCache = new Map();
    const MAX_CACHE_SIZE = 50;
    
    // Track operations
    const activeOperations = new Map();
    const recentOperations = [];
    const MAX_RECENT = 10;

    function connect() {
      ws = new WebSocket('ws://' + location.host);
      
      ws.onopen = () => {
        setStatus('connected', 'Connected');
      };

      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        handleMessage(msg);
      };

      ws.onclose = () => {
        setStatus('error', 'Disconnected');
        setTimeout(connect, 3000);
      };

      ws.onerror = () => {
        setStatus('error', 'Connection error');
      };
    }

    function handleMessage(msg) {
      switch (msg.type) {
        case 'stream':
          if (!currentAIMessage) {
            currentAIMessage = addMessage('', 'ai');
          }
          streamBuffer += msg.content;
          
          // 批量更新：使用RAF避免频繁DOM操作（GPU加速）
          if (!pendingStreamUpdate) {
            pendingStreamUpdate = requestAnimationFrame(() => {
              const tempDiv = document.createElement('div');
              tempDiv.innerHTML = formatContent(currentAIMessage.textContent + streamBuffer);
              
              currentAIMessage.innerHTML = '';
              while (tempDiv.firstChild) {
                currentAIMessage.appendChild(tempDiv.firstChild);
              }
              
              streamBuffer = '';
              pendingStreamUpdate = null;
              
              chat.style.willChange = 'scroll-position';
              chat.scrollTo({ top: chat.scrollHeight, behavior: 'smooth' });
              setTimeout(() => { chat.style.willChange = 'auto'; }, 300);
            });
          }
          break;

        case 'status':
          if (msg.content === 'thinking') {
            setStatus('thinking', 'Thinking...');
          } else if (msg.content === 'executing') {
            setStatus('thinking', 'Executing...');
          } else if (msg.content === 'complete') {
            setStatus('connected', 'Ready');
            currentAIMessage = null;
          }
          break;

        case 'result':
          if (currentAIMessage) {
            const resultDiv = document.createElement('div');
            resultDiv.className = 'action-result' + (msg.data.success ? '' : ' error');
            resultDiv.innerHTML = '<strong>' + msg.data.action + '</strong>: ' + 
              (msg.data.success ? 'Success' : 'Failed') +
              (msg.data.output ? '<pre>' + escapeHtml(msg.data.output.substring(0, 500)) + '</pre>' : '') +
              (msg.data.error ? '<pre style="color:#f44336">' + escapeHtml(msg.data.error) + '</pre>' : '');
            currentAIMessage.appendChild(resultDiv);
            chat.scrollTop = chat.scrollHeight;
          }
          break;

        case 'error':
          setStatus('error', 'Error');
          addMessage('Error: ' + msg.content, 'ai');
          currentAIMessage = null;
          break;
        
        case 'tool_op':
          if (msg.operation.status === 'running') {
            activeOperations.set(msg.operation.id, msg.operation);
          } else {
            activeOperations.delete(msg.operation.id);
            recentOperations.unshift(msg.operation);
            if (recentOperations.length > MAX_RECENT) recentOperations.pop();
          }
          updateSidebar();
          break;
      }
    }

    function setStatus(type, text) {
      statusDot.className = 'status-dot ' + (type === 'thinking' ? 'thinking' : type === 'error' ? 'error' : '');
      statusText.textContent = text;
    }

    function addMessage(content, type) {
      const div = document.createElement('div');
      div.className = 'message ' + type;
      div.innerHTML = formatContent(content);
      
      // GPU加速动画：淡入效果
      div.style.opacity = '0';
      div.style.transform = 'translate3d(0, 10px, 0)';
      chat.appendChild(div);
      
      // 使用RAF触发动画
      requestAnimationFrame(() => {
        div.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
        div.style.opacity = '1';
        div.style.transform = 'translate3d(0, 0, 0)';
      });
      
      chat.scrollTo({ top: chat.scrollHeight, behavior: 'smooth' });
      return div;
    }

    function formatContent(text) {
      if (typeof marked === 'undefined') {
        text = text.replace(/\`\`\`(\\w*)\\n([\\s\\S]*?)\`\`\`/g, '<pre><code>$2</code></pre>');
        text = text.replace(/\`([^\`]+)\`/g, '<code>$1</code>');
        text = text.replace(/\\n/g, '<br>');
        return text;
      }
      
      if (markdownCache.has(text)) {
        return markdownCache.get(text);
      }
      
      marked.setOptions({
        breaks: true,
        gfm: true,
        tables: true,
        pedantic: false,
        highlight: function(code, lang) {
          if (typeof hljs !== 'undefined' && lang && hljs.getLanguage(lang)) {
            try {
              return hljs.highlight(code, { language: lang }).value;
            } catch (e) {}
          }
          return typeof hljs !== 'undefined' ? hljs.highlightAuto(code).value : code;
        }
      });
      
      const renderer = new marked.Renderer();
      renderer.listitem = (text) => {
        if (/^\[[ x]\] /.test(text)) {
          const checked = /^\[x\] /.test(text);
          const label = text.replace(/^\[[ x]\] /, '');
          return '<li class="task-list-item"><input type="checkbox" ' + (checked ? 'checked' : '') + ' disabled> ' + label + '</li>';
        }
        return '<li>' + text + '</li>';
      };
      
      marked.use({ renderer });
      const result = marked.parse(text);
      
      if (markdownCache.size >= MAX_CACHE_SIZE) {
        const firstKey = markdownCache.keys().next().value;
        markdownCache.delete(firstKey);
      }
      markdownCache.set(text, result);
      
      return result;
    }

    function escapeHtml(text) {
      const div = document.createElement('div');
      div.textContent = text;
      return div.innerHTML;
    }
    
    function updateSidebar() {
      const activeDiv = document.getElementById('activeOps');
      const recentDiv = document.getElementById('recentOps');
      
      activeDiv.innerHTML = Array.from(activeOperations.values())
        .map(op => '<div class="tool-op-item running"><div class="op-type">' + op.type + '</div><div class="op-target">' + op.target + '</div></div>')
        .join('') || '<div style="color:#666">No active operations</div>';
      
      recentDiv.innerHTML = recentOperations
        .map(op => '<div class="tool-op-item ' + op.status + '"><div class="op-type">' + op.type + '</div><div class="op-target">' + op.target + '</div></div>')
        .join('') || '<div style="color:#666">No recent operations</div>';
    }

    function send() {
      const text = input.value.trim();
      if (!text || !ws || ws.readyState !== WebSocket.OPEN) return;

      addMessage(text, 'user');
      ws.send(JSON.stringify({ type: 'chat', content: text }));
      input.value = '';
      input.style.height = 'auto';
      sendBtn.disabled = true;
      setTimeout(() => sendBtn.disabled = false, 1000);
    }

    sendBtn.onclick = send;
    
    input.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        send();
      }
    };

    input.oninput = () => {
      input.style.height = 'auto';
      input.style.height = Math.min(input.scrollHeight, 200) + 'px';
    };

    trustMode.onchange = async () => {
      const enabled = trustMode.checked;
      trustToggle.className = 'trust-toggle' + (enabled ? ' active' : '');
      
      await fetch('/api/trust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled })
      });
    };
    
    // Sidebar toggle
    document.getElementById('sidebarToggle').onclick = () => {
      const sidebar = document.getElementById('sidebar');
      sidebar.classList.toggle('collapsed');
      document.getElementById('sidebarToggle').textContent = 
        sidebar.classList.contains('collapsed') ? '◀' : '▶';
    };

    connect();
  </script>
</body>
</html>`;
    }
    stop() {
        if (this.server) {
            this.server.close();
            this.server = null;
        }
        this.clients.clear();
        logger_1.logger.info('XAIA Web Server stopped');
    }
}
exports.WebServer = WebServer;
exports.webServer = new WebServer();
//# sourceMappingURL=WebServer.js.map