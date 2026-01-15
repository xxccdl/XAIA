"use strict";
// ============================================
// Terminal UI - Enhanced Blessed-based terminal interface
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
exports.terminalUI = exports.TerminalUI = void 0;
const blessed = __importStar(require("blessed"));
const events_1 = require("events");
// ASCII Art for the welcome screen
const XAIA_LOGO = `
██╗  ██╗ █████╗ ██╗ █████╗ 
╚██╗██╔╝██╔══██╗██║██╔══██╗
 ╚███╔╝ ███████║██║███████║
 ██╔██╗ ██╔══██║██║██╔══██║
██╔╝ ██╗██║  ██║██║██║  ██║
╚═╝  ╚═╝╚═╝  ╚═╝╚═╝╚═╝  ╚═╝
`;
const WELCOME_MESSAGE = 'Welcome to xxccdl-ai-coding-agent!';
// Layout breakpoints
const BREAKPOINTS = {
    SMALL: 60, // < 60 columns
    MEDIUM: 100, // 60-100 columns
    LARGE: 150, // 100-150 columns
    XLARGE: 150, // > 150 columns
};
// Throttle settings - optimized for performance
const RENDER_THROTTLE_MS = 16; // ~60fps for smooth updates
const FAST_OUTPUT_THRESHOLD_MS = 8;
const BATCH_UPDATE_INTERVAL = 32; // Batch updates every 32ms
class TerminalUI extends events_1.EventEmitter {
    screen = null;
    mainBox = null;
    outputBox = null;
    inputBox = null;
    statusBox = null;
    todoBox = null;
    commandHistory = [];
    historyIndex = -1;
    isInitialized = false;
    outputLines = [];
    // Optimized rendering
    renderBuffer = '';
    renderTimer = null;
    lastRenderTime = 0;
    pendingRender = false;
    isPaused = false;
    // Batch update system
    batchUpdateTimer = null;
    pendingUpdates = new Map();
    frameCount = 0;
    lastFrameTime = Date.now();
    // Layout state
    currentLayout = 'large';
    sidebarVisible = true;
    async initialize() {
        // Clear any residuals from previous sessions
        this.clearResiduals();
        // Enable terminal mode in logger to prevent console output
        const { logger } = await Promise.resolve().then(() => __importStar(require('../utils/logger')));
        logger.setTerminalMode(true);
        this.screen = blessed.screen({
            smartCSR: true,
            fastCSR: true, // Enable fast cursor rendering
            title: 'XAIA - AI Coding Agent',
            fullUnicode: true,
            autoPadding: true,
            warnings: false, // Disable warnings for performance
            dockBorders: false,
            ignoreDockContrast: true,
            resizeTimeout: 100, // Faster resize response
            forceUnicode: true,
        });
        // Enable tags for all widgets
        this.screen.enableInput();
        // Handle resize events with responsive layout
        this.screen.on('resize', () => {
            this.handleResize();
        });
        this.createLayout();
        this.setupKeyBindings();
        this.showWelcome();
        this.isInitialized = true;
        // Start batch update loop
        this.startBatchUpdateLoop();
        // Initial layout check
        this.handleResize();
        // Render the initial screen
        this.render();
    }
    /**
     * Start batch update loop for optimized rendering
     */
    startBatchUpdateLoop() {
        const processUpdates = () => {
            if (this.pendingUpdates.size > 0) {
                // Execute all pending updates
                for (const update of this.pendingUpdates.values()) {
                    update();
                }
                this.pendingUpdates.clear();
                // Render once after all updates
                this.immediateRender();
            }
            // Track frame rate
            this.frameCount++;
            const now = Date.now();
            if (now - this.lastFrameTime >= 1000) {
                this.lastFrameTime = now;
                this.frameCount = 0;
            }
            this.batchUpdateTimer = setTimeout(processUpdates, BATCH_UPDATE_INTERVAL);
        };
        this.batchUpdateTimer = setTimeout(processUpdates, BATCH_UPDATE_INTERVAL);
    }
    /**
     * Queue an update for batch processing
     */
    queueUpdate(key, update) {
        this.pendingUpdates.set(key, update);
    }
    /**
     * Immediate render without throttling
     */
    immediateRender() {
        if (this.screen) {
            this.screen.render();
        }
    }
    /**
     * Handle terminal resize with responsive layout
     */
    handleResize() {
        if (!this.screen)
            return;
        const width = this.screen.width;
        let newLayout;
        if (width < BREAKPOINTS.SMALL) {
            newLayout = 'small';
        }
        else if (width < BREAKPOINTS.MEDIUM) {
            newLayout = 'medium';
        }
        else if (width < BREAKPOINTS.LARGE) {
            newLayout = 'large';
        }
        else {
            newLayout = 'xlarge';
        }
        if (newLayout !== this.currentLayout) {
            this.currentLayout = newLayout;
            this.applyLayout();
        }
        this.throttledRender();
    }
    /**
     * Apply layout based on current breakpoint - Optimized
     */
    applyLayout() {
        if (!this.outputBox || !this.todoBox || !this.statusBox || !this.inputBox)
            return;
        // Hide all first to prevent flicker
        this.todoBox.hide();
        this.statusBox.hide();
        switch (this.currentLayout) {
            case 'small':
                // Vertical layout - hide sidebar
                this.outputBox.width = '100%';
                this.outputBox.height = '85%';
                this.sidebarVisible = false;
                break;
            case 'medium':
                // Stacked layout - optimized positioning
                this.outputBox.width = '100%';
                this.outputBox.height = '60%';
                this.todoBox.top = '60%';
                this.todoBox.left = 0;
                this.todoBox.width = '50%';
                this.todoBox.height = '28%';
                this.statusBox.top = '60%';
                this.statusBox.left = '50%';
                this.statusBox.width = '50%';
                this.statusBox.height = '28%';
                this.todoBox.show();
                this.statusBox.show();
                this.sidebarVisible = true;
                break;
            case 'large':
            case 'xlarge':
                // Standard/Wide layout - optimized
                this.outputBox.width = '70%';
                this.outputBox.height = '88%';
                this.todoBox.top = 0;
                this.todoBox.right = 0;
                this.todoBox.left = null;
                this.todoBox.width = '30%';
                this.todoBox.height = '58%';
                this.statusBox.top = '58%';
                this.statusBox.right = 0;
                this.statusBox.left = null;
                this.statusBox.width = '30%';
                this.statusBox.height = '30%';
                this.todoBox.show();
                this.statusBox.show();
                this.sidebarVisible = true;
                break;
        }
        // Force immediate reflow
        this.immediateRender();
    }
    createLayout() {
        if (!this.screen)
            return;
        // Main container
        this.mainBox = blessed.box({
            parent: this.screen,
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            tags: true,
            style: {
                bg: '#0a0e14',
            },
        });
        // Output area (main content area)
        this.outputBox = blessed.box({
            parent: this.mainBox,
            top: 0,
            left: 0,
            width: '70%',
            height: '88%',
            scrollable: true,
            alwaysScroll: true,
            scrollbar: {
                ch: '█',
                style: {
                    bg: '#1e88e5',
                    fg: '#1e88e5',
                },
                track: {
                    bg: '#37474f',
                },
            },
            border: {
                type: 'line',
            },
            style: {
                border: {
                    fg: '#1e88e5',
                },
                fg: '#ffffff',
                bg: '#0a0e14',
            },
            label: ' {bold}{cyan-fg}XAIA Output{/cyan-fg}{/bold} ',
            tags: true,
            mouse: true,
            padding: {
                left: 1,
                right: 1,
            },
        });
        // Todo list sidebar
        this.todoBox = blessed.box({
            parent: this.mainBox,
            top: 0,
            right: 0,
            width: '30%',
            height: '58%',
            scrollable: true,
            border: {
                type: 'line',
            },
            style: {
                border: {
                    fg: '#4caf50',
                },
                fg: '#ffffff',
                bg: '#0a0e14',
            },
            label: ' {bold}{green-fg}Task List{/green-fg}{/bold} ',
            tags: true,
            padding: {
                left: 1,
                right: 1,
            },
        });
        // Status box
        this.statusBox = blessed.box({
            parent: this.mainBox,
            top: '58%',
            right: 0,
            width: '30%',
            height: '30%',
            border: {
                type: 'line',
            },
            style: {
                border: {
                    fg: '#ff9800',
                },
                fg: '#ffffff',
                bg: '#0a0e14',
            },
            label: ' {bold}{yellow-fg}Status{/yellow-fg}{/bold} ',
            tags: true,
            padding: {
                left: 1,
                right: 1,
            },
        });
        // Input box
        this.inputBox = blessed.textbox({
            parent: this.mainBox,
            bottom: 0,
            left: 0,
            width: '100%',
            height: 3,
            border: {
                type: 'line',
            },
            style: {
                border: {
                    fg: '#00e676',
                },
                fg: '#ffffff',
                bg: '#0f1419',
                focus: {
                    border: {
                        fg: '#00e676',
                    },
                    bg: '#0f1419',
                },
            },
            label: ' Input ',
            tags: true,
            inputOnFocus: true,
        });
        // Focus on input
        this.inputBox.focus();
    }
    setupKeyBindings() {
        if (!this.screen || !this.inputBox)
            return;
        // Quit on Escape or Ctrl-C
        this.screen.key(['escape', 'C-c'], () => this.emit('quit'));
        // Handle input submission
        this.inputBox.on('submit', (value) => {
            if (value.trim()) {
                this.commandHistory.push(value);
                this.historyIndex = this.commandHistory.length;
                this.emit('input', value);
            }
            this.inputBox?.clearValue();
            this.inputBox?.focus();
            this.throttledRender();
        });
        // History navigation
        this.inputBox.key(['up'], () => {
            if (this.historyIndex > 0) {
                this.historyIndex--;
                this.inputBox?.setValue(this.commandHistory[this.historyIndex]);
                this.throttledRender();
            }
        });
        this.inputBox.key(['down'], () => {
            this.historyIndex = this.historyIndex < this.commandHistory.length - 1
                ? ++this.historyIndex
                : this.commandHistory.length;
            if (this.historyIndex === this.commandHistory.length) {
                this.inputBox?.clearValue();
            }
            else {
                this.inputBox?.setValue(this.commandHistory[this.historyIndex]);
            }
            this.throttledRender();
        });
        // Scroll output - PageUp/PageDown
        this.screen.key(['pageup'], () => {
            const scrollAmount = Math.max(5, Math.floor((this.screen?.height || 20) * 0.3));
            this.outputBox?.scroll(-scrollAmount);
            this.throttledRender();
        });
        this.screen.key(['pagedown'], () => {
            const scrollAmount = Math.max(5, Math.floor((this.screen?.height || 20) * 0.3));
            this.outputBox?.scroll(scrollAmount);
            this.throttledRender();
        });
        // Vim-style scrolling - j/k (when not in input)
        this.screen.key(['j'], () => {
            this.outputBox?.scroll(3);
            this.throttledRender();
        });
        this.screen.key(['k'], () => {
            this.outputBox?.scroll(-3);
            this.throttledRender();
        });
        // Clear output - Ctrl+L
        this.screen.key(['C-l'], () => {
            this.clearOutput();
            this.showInfo('Output cleared');
        });
        // Clear input - Ctrl+U
        this.inputBox.key(['C-u'], () => {
            this.inputBox?.clearValue();
            this.throttledRender();
        });
        // Toggle sidebar - Ctrl+T
        this.screen.key(['C-t'], () => {
            this.toggleSidebar();
        });
        // Pause/Resume streaming - Ctrl+P
        this.screen.key(['C-p'], () => {
            this.isPaused = !this.isPaused;
            if (this.isPaused) {
                this.showInfo('Output paused. Press Ctrl+P to resume.');
            }
            else {
                this.showInfo('Output resumed.');
                this.flushRenderQueue();
            }
        });
        // Go to top - Home or g
        this.screen.key(['home', 'g'], () => {
            this.outputBox?.setScroll(0);
            this.throttledRender();
        });
        // Go to bottom - End or G
        this.screen.key(['end', 'S-g'], () => {
            this.outputBox?.setScrollPerc(100);
            this.throttledRender();
        });
    }
    /**
     * Toggle sidebar visibility
     */
    toggleSidebar() {
        if (this.currentLayout === 'small') {
            this.showInfo('Sidebar not available in small terminal');
            return;
        }
        this.sidebarVisible = !this.sidebarVisible;
        if (this.sidebarVisible) {
            this.todoBox?.show();
            this.statusBox?.show();
            this.outputBox.width = '70%';
        }
        else {
            this.todoBox?.hide();
            this.statusBox?.hide();
            this.outputBox.width = '100%';
        }
        this.throttledRender();
    }
    showWelcome() {
        this.appendOutput('{bold}{white-fg}' + XAIA_LOGO + '{/white-fg}{/bold}');
        this.appendOutput('{bold}{white-fg}' + WELCOME_MESSAGE + '{/white-fg}{/bold}');
        this.appendOutput('');
        this.appendOutput('{bold}{white-fg}Quick Start:{/white-fg}{/bold}');
        this.appendOutput('{white-fg}  Enter your request directly, AI will complete the task{/white-fg}');
        this.appendOutput('{white-fg}  /help - available commands | Ctrl+C - exit{/white-fg}');
        this.appendOutput('');
        this.appendOutput('{bold}{white-fg}Shortcuts:{/white-fg}{/bold}');
        this.appendOutput('{white-fg}  Ctrl+L: clear | Ctrl+T: toggle sidebar | Ctrl+P: pause{/white-fg}');
        this.appendOutput('{white-fg}  j/k: scroll | Home/End: top/bottom | PgUp/PgDn: page{/white-fg}');
        this.appendOutput('');
        this.appendOutput('{white-fg}' + '━'.repeat(60) + '{/white-fg}');
        this.appendOutput('');
        this.throttledRender();
    }
    /**
     * Throttled render to prevent excessive updates
     */
    throttledRender() {
        if (this.isPaused) {
            this.pendingRender = true;
            return;
        }
        const now = Date.now();
        const timeSinceLastRender = now - this.lastRenderTime;
        if (timeSinceLastRender >= RENDER_THROTTLE_MS) {
            // Render immediately if enough time has passed
            this.doRender();
        }
        else {
            // Schedule a render
            if (!this.renderTimer) {
                this.renderTimer = setTimeout(() => {
                    this.doRender();
                    this.renderTimer = null;
                }, RENDER_THROTTLE_MS - timeSinceLastRender);
            }
        }
    }
    /**
     * Actual render operation
     */
    doRender() {
        this.lastRenderTime = Date.now();
        this.pendingRender = false;
        if (this.screen) {
            this.screen.render();
        }
    }
    /**
     * Queue chunk for rendering (used in streaming)
     */
    queueChunk(chunk) {
        this.renderBuffer += chunk;
        if (!this.isPaused) {
            this.flushRenderQueue();
        }
    }
    /**
     * Flush render queue
     */
    flushRenderQueue() {
        if (this.renderBuffer && !this.isPaused) {
            if (this.outputLines.length === 0) {
                this.outputLines.push('');
            }
            this.outputLines[this.outputLines.length - 1] += this.renderBuffer;
            this.renderBuffer = '';
            this.updateOutputDisplay();
            this.throttledRender();
        }
    }
    /**
     * Update output box display
     */
    updateOutputDisplay() {
        if (!this.outputBox)
            return;
        // Keep only last 300 lines (reduced from 500 for better performance)
        if (this.outputLines.length > 300) {
            this.outputLines = this.outputLines.slice(-300);
        }
        const content = this.outputLines.join('\n');
        this.outputBox.setContent(content);
        this.outputBox.setScrollPerc(100);
    }
    appendOutput(text) {
        if (!this.outputBox || !this.screen)
            return;
        try {
            // Ensure tags are properly closed and sanitized
            const processedText = this.ensureProperTags(text);
            // Validate processed text before adding
            if (!processedText || typeof processedText !== 'string') {
                return;
            }
            this.outputLines.push(processedText);
            // Keep only last 300 lines (reduced from 500 for better performance)
            if (this.outputLines.length > 300) {
                this.outputLines = this.outputLines.slice(-300);
            }
            const content = this.outputLines.join('\n');
            this.outputBox.setContent(content);
            this.outputBox.setScrollPerc(100);
            this.throttledRender();
        }
        catch (error) {
            // Silently handle blessed parsing errors to prevent crashes
            console.error('Output rendering error:', error);
        }
    }
    clearOutput() {
        this.outputLines = [];
        if (this.outputBox) {
            this.outputBox.setContent('');
            this.outputBox.setScroll(0);
        }
        this.throttledRender();
    }
    clearResiduals() {
        if (this.outputBox) {
            this.outputBox.setContent('');
            this.outputBox.setScroll(0);
        }
        if (this.statusBox) {
            this.statusBox.setContent('');
        }
        if (this.todoBox) {
            this.todoBox.setContent('{center}{white-fg}No tasks{/white-fg}{/center}');
        }
        this.outputLines = [];
        this.renderBuffer = '';
        this.throttledRender();
    }
    updateStatus(update) {
        if (!this.statusBox)
            return;
        const spinner = this.getSpinner();
        const statusMap = {
            'thinking': `{bold}{yellow-fg}${spinner} Thinking...{/yellow-fg}{/bold}\n{white-fg}Analyzing request{/white-fg}`,
            'creating_todos': `{bold}{cyan-fg}${spinner} Planning...{/cyan-fg}{/bold}\n{white-fg}Generating plan{/white-fg}`,
            'creating_folder': `{bold}{blue-fg}${spinner} Creating folder{/blue-fg}{/bold}\n{white-fg}${update.message || ''}{/white-fg}`,
            'creating_file': `{bold}{blue-fg}${spinner} Creating file{/blue-fg}{/bold}\n{white-fg}${update.message || ''}{/white-fg}`,
            'editing_file': `{bold}{blue-fg}${spinner} Editing file{/blue-fg}{/bold}\n{white-fg}${update.message || ''}{/white-fg}`,
            'searching_web': `{bold}{magenta-fg}${spinner} Searching...{/magenta-fg}{/bold}\n{white-fg}${update.message || ''}{/white-fg}`,
            'reading_web': `{bold}{magenta-fg}${spinner} Fetching...{/magenta-fg}{/bold}\n{white-fg}${update.message || ''}{/white-fg}`,
            'executing_command': `{bold}{yellow-fg}${spinner} Running...{/yellow-fg}{/bold}\n{white-fg}${update.message || ''}{/white-fg}`,
            'done': `{bold}{green-fg}✓ Done{/green-fg}{/bold}\n{white-fg}${update.message || ''}{/white-fg}`,
            'error': `{bold}{red-fg}✗ Error{/red-fg}{/bold}\n{white-fg}${update.message || ''}{/white-fg}`,
            'idle': `{white-fg}Ready{/white-fg}`,
            'trust': `{bold}{yellow-fg}⚠ TRUST MODE{/yellow-fg}{/bold}\n{white-fg}${update.message || 'Dangerous commands enabled'}{/white-fg}`,
            'reading_file': `{bold}{cyan-fg}${spinner} Reading file{/cyan-fg}{/bold}\n{white-fg}${update.message || ''}{/white-fg}`,
            'finding_files': `{bold}{cyan-fg}${spinner} Searching files{/cyan-fg}{/bold}\n{white-fg}${update.message || ''}{/white-fg}`,
            'grep_content': `{bold}{cyan-fg}${spinner} Grep content{/cyan-fg}{/bold}\n{white-fg}${update.message || ''}{/white-fg}`,
            'git_operation': `{bold}{magenta-fg}${spinner} Git operation{/magenta-fg}{/bold}\n{white-fg}${update.message || ''}{/white-fg}`,
            'system_info': `{bold}{blue-fg}${spinner} System info{/blue-fg}{/bold}\n{white-fg}${update.message || ''}{/white-fg}`,
        };
        let statusText = statusMap[update.type] || `{white-fg}${update.message || ''}{/white-fg}`;
        if ((update.type === 'searching_web' || update.type === 'reading_web') && update.progress !== undefined) {
            statusText += `\n\n${this.getProgressBar(update.progress)}`;
        }
        this.statusBox.setContent(statusText);
        this.throttledRender();
    }
    updateTodos(todos) {
        if (!this.todoBox)
            return;
        if (todos.length === 0) {
            this.todoBox.setContent('{center}{white-fg}No tasks{/white-fg}{/center}');
            this.throttledRender();
            return;
        }
        const lines = [];
        // Calculate progress
        const completed = todos.filter(t => t.status === 'done').length;
        const total = todos.length;
        const progress = Math.round((completed / total) * 100);
        // Progress header
        lines.push(`{bold}Progress: {green-fg}${completed}{/green-fg}/{white-fg}${total}{/white-fg} ({cyan-fg}${progress}%{/cyan-fg}){/bold}`);
        lines.push('{white-fg}' + '━'.repeat(22) + '{/white-fg}');
        lines.push('');
        // Status mapping
        const statusMap = {
            'done': { icon: '✓', color: 'green', dim: true },
            'working': { icon: '●', color: 'yellow', dim: false },
            'waiting': { icon: '○', color: 'white', dim: true },
        };
        // Task list
        todos.forEach(todo => {
            const { icon, color, dim } = statusMap[todo.status] || { icon: '○', color: 'white', dim: true };
            // Truncate based on available width
            const maxLen = this.currentLayout === 'medium' ? 20 : 35;
            const content = todo.content.length > maxLen
                ? todo.content.substring(0, maxLen - 3) + '...'
                : todo.content;
            const dimStart = dim ? '{white-fg}' : '{bold}';
            const dimEnd = dim ? '{/white-fg}' : '{/bold}';
            lines.push(`{${color}-fg}${dimStart}${icon} ${content}${dimEnd}{/${color}-fg}`);
        });
        this.todoBox.setContent(lines.join('\n'));
        this.throttledRender();
    }
    spinnerIndex = 0;
    spinnerFrames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
    getSpinner() {
        this.spinnerIndex = (this.spinnerIndex + 1) % this.spinnerFrames.length;
        return this.spinnerFrames[this.spinnerIndex];
    }
    getProgressBar(percent) {
        const width = this.currentLayout === 'small' ? 15 : 20;
        const filled = Math.round((percent / 100) * width);
        const empty = width - filled;
        const bar = '█'.repeat(filled) + '░'.repeat(empty);
        return `{bold}[{green-fg}${bar}{/green-fg}]{/bold} {cyan-fg}${percent}%{/cyan-fg}`;
    }
    render() {
        this.doRender();
    }
    safeAppendOutput(text) {
        const processedText = this.ensureProperTags(text);
        this.appendOutput(processedText);
    }
    ensureProperTags(text) {
        // Validate input
        if (!text || typeof text !== 'string') {
            return '';
        }
        // 完全移除AI工具调用标签，确保用户看到干净的输出
        let processedText = text;
        try {
            // 1. 移除所有 xaia 工具标签（自闭合和成对标签）
            processedText = processedText.replace(/<xaia:\w+[^>]*\/>/g, '');
            processedText = processedText.replace(/<xaia:\w+[^>]*>[\s\S]*?<\/xaia:\w+>/g, '');
            processedText = processedText.replace(/<\/xaia:\w+>/g, '');
            // 2. 移除常见的工具调用内容模式
            processedText = processedText.replace(/<old>[\s\S]*?<\/old>/g, '');
            processedText = processedText.replace(/<new>[\s\S]*?<\/new>/g, '');
            processedText = processedText.replace(/<file[^>]*>[\s\S]*?<\/file>/g, '');
            // 3. 移除孤立的标签碎片
            processedText = processedText.replace(/\{(old|new|file|\/\w+)>/g, '');
            processedText = processedText.replace(/<\/(old|new|file)>/g, '');
            // 4. 清理工具调用相关的代码块标记
            processedText = processedText.replace(/```(?:typescript|javascript|bash|python|json)?\n[\s\S]*?```/g, '');
            // 5. 移除可能导致blessed崩溃的特殊字符组合
            processedText = processedText.replace(/\{-/g, '');
            processedText = processedText.replace(/\{\s*\}/g, '');
            // 6. 清理多余的空行（连续3个以上换行压缩为2个）
            processedText = processedText.replace(/\n{3,}/g, '\n\n');
            // 7. 清理行首行尾的空白
            processedText = processedText.split('\n').map(line => line.trim()).join('\n');
            // 8. 原有的Blessed标签闭合逻辑
            const stack = [];
            let i = 0;
            while (i < processedText.length) {
                const openIdx = processedText.indexOf('{', i);
                if (openIdx === -1)
                    break;
                const closeIdx = processedText.indexOf('}', openIdx);
                if (closeIdx === -1)
                    break;
                const tagContent = processedText.substring(openIdx + 1, closeIdx);
                i = closeIdx + 1;
                if (tagContent.startsWith('/')) {
                    if (stack.length > 0) {
                        const closingTag = tagContent.substring(1);
                        const idx = stack.lastIndexOf(closingTag);
                        if (idx !== -1) {
                            stack.splice(idx, 1);
                        }
                    }
                }
                else {
                    // 只处理合法的Blessed标签
                    if (this.isValidBlessedTag(tagContent)) {
                        stack.push(tagContent);
                    }
                }
            }
            // Close remaining tags
            for (let j = stack.length - 1; j >= 0; j--) {
                processedText += `{/${stack[j]}}`;
            }
            return processedText;
        }
        catch (error) {
            // If tag processing fails, return plain text without tags
            console.error('Tag processing error:', error);
            return text.replace(/\{[^}]*\}/g, '');
        }
    }
    isValidBlessedTag(tag) {
        // Blessed有效标签列表
        const validTags = [
            'bold', 'underline', 'blink', 'inverse', 'invisible',
            'black-fg', 'red-fg', 'green-fg', 'yellow-fg', 'blue-fg', 'magenta-fg', 'cyan-fg', 'white-fg', 'gray-fg',
            'black-bg', 'red-bg', 'green-bg', 'yellow-bg', 'blue-bg', 'magenta-bg', 'cyan-bg', 'white-bg',
            'center', 'left', 'right'
        ];
        return validTags.includes(tag);
    }
    destroy() {
        // Cancel batch update timer
        if (this.batchUpdateTimer) {
            clearTimeout(this.batchUpdateTimer);
            this.batchUpdateTimer = null;
        }
        // Clear pending updates
        this.pendingUpdates.clear();
        // Clear timer
        if (this.renderTimer) {
            clearTimeout(this.renderTimer);
            this.renderTimer = null;
        }
        this.clearResiduals();
        if (this.screen) {
            this.screen.destroy();
        }
    }
    showError(message) {
        if (!this.outputBox || !this.screen)
            return;
        try {
            // Sanitize error message to prevent blessed parsing issues
            const sanitized = String(message || 'Unknown error')
                .replace(/[{}]/g, '') // Remove curly braces that might confuse blessed
                .substring(0, 500); // Limit length
            this.appendOutput(`{bold}{red-fg}✗ Error:{/red-fg}{/bold} ${sanitized}`);
        }
        catch (error) {
            console.error('Error display failed:', error);
        }
    }
    /**
     * Show boxed error with suggestions
     */
    showBoxedError(title, message, suggestions) {
        const width = 50;
        const topBorder = '╔' + '═'.repeat(width - 2) + '╗';
        const bottomBorder = '╚' + '═'.repeat(width - 2) + '╝';
        const sideBorder = '║';
        this.appendOutput(`{red-fg}${topBorder}{/red-fg}`);
        this.appendOutput(`{red-fg}${sideBorder}{/red-fg} {bold}{red-fg}${title.padEnd(width - 4)}{/red-fg}{/bold} {red-fg}${sideBorder}{/red-fg}`);
        this.appendOutput(`{red-fg}${sideBorder}{/red-fg} {white-fg}${message.substring(0, width - 4).padEnd(width - 4)}{/white-fg} {red-fg}${sideBorder}{/red-fg}`);
        if (suggestions && suggestions.length > 0) {
            this.appendOutput(`{red-fg}${sideBorder}{/red-fg}${' '.repeat(width - 2)}{red-fg}${sideBorder}{/red-fg}`);
            this.appendOutput(`{red-fg}${sideBorder}{/red-fg} {white-fg}Suggestions:{/white-fg}${' '.repeat(width - 15)}{red-fg}${sideBorder}{/red-fg}`);
            for (const suggestion of suggestions.slice(0, 3)) {
                const text = `  • ${suggestion}`.substring(0, width - 4);
                this.appendOutput(`{red-fg}${sideBorder}{/red-fg} {white-fg}${text.padEnd(width - 4)}{/white-fg} {red-fg}${sideBorder}{/red-fg}`);
            }
        }
        this.appendOutput(`{red-fg}${bottomBorder}{/red-fg}`);
    }
    showSuccess(message) {
        this.appendOutput(`{bold}{green-fg}✓{/green-fg}{/bold} {white-fg}${message}{/white-fg}`);
    }
    showInfo(message) {
        this.appendOutput(`{bold}{blue-fg}ℹ{/blue-fg}{/bold} {white-fg}${message}{/white-fg}`);
    }
    showWarning(message) {
        this.appendOutput(`{bold}{yellow-fg}⚠{/yellow-fg}{/bold} {white-fg}${message}{/white-fg}`);
    }
    /**
     * Show tool execution card
     */
    showToolCard(toolName, target, status) {
        const icons = {
            'read': '📖',
            'find': '🔍',
            'grep': '🔎',
            'git': '📚',
            'sysinfo': '💻',
            'mkdir': '📁',
            'write': '📝',
            'edit': '✏️',
            'exec': '⚡',
            'search': '🌐',
            'fetch': '🌍',
        };
        const statusIcons = {
            'running': '{yellow-fg}●{/yellow-fg}',
            'success': '{green-fg}✓{/green-fg}',
            'error': '{red-fg}✗{/red-fg}',
        };
        const icon = icons[toolName] || '🔧';
        const statusIcon = statusIcons[status];
        // Truncate target if too long
        const maxLen = 40;
        const displayTarget = target.length > maxLen ? '...' + target.substring(target.length - maxLen + 3) : target;
        this.appendOutput(`  ${statusIcon} {bold}${icon} ${toolName}{/bold} {white-fg}${displayTarget}{/white-fg}`);
    }
    /**
     * Get file icon based on extension
     */
    getFileIcon(filePath) {
        const ext = filePath.split('.').pop()?.toLowerCase() || '';
        const iconMap = {
            'ts': '📘',
            'tsx': '📘',
            'js': '📗',
            'jsx': '📗',
            'json': '📋',
            'md': '📄',
            'css': '🎨',
            'scss': '🎨',
            'html': '🌐',
            'py': '🐍',
            'go': '🔵',
            'rs': '🦀',
            'java': '☕',
            'yml': '⚙️',
            'yaml': '⚙️',
            'toml': '⚙️',
            'sh': '📜',
            'bash': '📜',
            'sql': '🗃️',
            'graphql': '◇',
            'vue': '💚',
            'svelte': '🔥',
        };
        return iconMap[ext] || '📄';
    }
    /**
     * Show file operation with icon
     */
    showFileOperation(operation, filePath) {
        const icon = this.getFileIcon(filePath);
        const opIcons = {
            'read': '👁️',
            'write': '✍️',
            'edit': '✏️',
            'delete': '🗑️',
        };
        this.appendOutput(`  ${opIcons[operation]} ${icon} {white-fg}${filePath}{/white-fg}`);
    }
    // Streaming with throttled rendering
    streamOutput(chunk) {
        if (this.isPaused) {
            this.queueChunk(chunk);
            return;
        }
        if (this.outputLines.length === 0) {
            this.outputLines.push('');
        }
        this.outputLines[this.outputLines.length - 1] += chunk;
        // Ensure tags are properly closed
        this.outputLines[this.outputLines.length - 1] = this.ensureProperTags(this.outputLines[this.outputLines.length - 1]);
        this.updateOutputDisplay();
        this.throttledRender();
    }
    finishStream() {
        // Flush any remaining buffer
        this.flushRenderQueue();
        this.outputLines.push('');
        // Keep only last 300 lines (reduced from 500 for better performance)
        if (this.outputLines.length > 300) {
            this.outputLines = this.outputLines.slice(-300);
        }
        this.throttledRender();
    }
    /**
     * Get current layout mode
     */
    getLayoutMode() {
        return this.currentLayout;
    }
    /**
     * Check if sidebar is visible
     */
    isSidebarVisible() {
        return this.sidebarVisible;
    }
}
exports.TerminalUI = TerminalUI;
exports.terminalUI = new TerminalUI();
//# sourceMappingURL=TerminalUI.js.map