"use strict";
// ============================================
// Core Engine - Main orchestrator with optimizations
// ============================================
Object.defineProperty(exports, "__esModule", { value: true });
exports.coreEngine = exports.CoreEngine = void 0;
const events_1 = require("events");
const ConfigManager_1 = require("../config/ConfigManager");
const ai_1 = require("../ai");
const TerminalUI_1 = require("../ui/TerminalUI");
const SetupWizard_1 = require("../ui/SetupWizard");
const CommandProcessor_1 = require("../commands/CommandProcessor");
const WorkflowTracker_1 = require("./WorkflowTracker");
const ContextManager_1 = require("./ContextManager");
const plugins_1 = require("../plugins");
const modules_1 = require("../modules");
const logger_1 = require("../utils/logger");
class CoreEngine extends events_1.EventEmitter {
    aiAgent;
    isRunning = false;
    currentWorkingDir;
    maxIterations = 1000; // Maximum tool call rounds
    currentIterationDepth = 0; // Track current recursion depth
    actionResults = [];
    useParallelExecution = true; // Enable parallel execution by default
    trustMode = false; // Trust mode for dangerous commands
    retryAttempts = 3; // Enhanced: Retry failed operations up to 3 times
    retryDelay = 1000; // Enhanced: Wait 1s between retries
    constructor() {
        super();
        this.aiAgent = new ai_1.AIAgent();
        this.currentWorkingDir = process.cwd();
    }
    async initialize() {
        logger_1.logger.info('Initializing XAIA Core Engine...');
        // Initialize config
        await ConfigManager_1.configManager.initialize();
        // Check if first run
        if (ConfigManager_1.configManager.isFirstRun()) {
            try {
                const modelConfig = await SetupWizard_1.setupWizard.run();
                ConfigManager_1.configManager.setAIModel(modelConfig);
                await ConfigManager_1.configManager.save();
            }
            catch (error) {
                logger_1.logger.error('Setup cancelled');
                process.exit(0);
            }
        }
        // Initialize AI Agent
        const aiConfig = ConfigManager_1.configManager.getAIModel();
        await this.aiAgent.initialize(aiConfig);
        // Initialize plugins
        await plugins_1.pluginManager.initialize();
        // Initialize modules
        modules_1.codeModule.setWorkingDir(this.currentWorkingDir);
        modules_1.shellModule.setWorkingDir(this.currentWorkingDir);
        modules_1.toolModule.setWorkingDir(this.currentWorkingDir);
        await modules_1.webModule.initialize();
        // Initialize context manager
        ContextManager_1.contextManager.setWorkingDir(this.currentWorkingDir);
        await ContextManager_1.contextManager.initialize();
        // Register slash commands
        this.registerCommands();
        // Setup workflow tracker listeners
        this.setupWorkflowListeners();
        logger_1.logger.info('XAIA Core Engine initialized');
    }
    registerCommands() {
        // Help command
        CommandProcessor_1.commandProcessor.registerCommand('help', async () => {
            const helpText = `
Available Commands:
  /help              - Show this help message
  /setup             - Run setup wizard again
  /clear             - Clear the output
  /quit, /exit       - Exit XAIA
  /cd <path>         - Change working directory
  /ls [path]         - List files in directory
  /plugin            - Plugin management
    --create plugin --name:<name> --api-key:<key>
    --list           - List installed plugins
    --remove <name>  - Remove a plugin
  /model             - Show current AI model
  /history           - Show command history
  /todos             - Show current todo list
  /run <command>     - Execute a shell command
  /ps                - List background processes
  /kill <id|all>     - Kill background process(es)
  /trust <on|off|status> - Manage trust mode for dangerous commands
  
Or just type naturally to interact with the AI!
`;
            return { success: true, output: helpText };
        });
        // Setup command
        CommandProcessor_1.commandProcessor.registerCommand('setup', async () => {
            try {
                const modelConfig = await SetupWizard_1.setupWizard.run();
                ConfigManager_1.configManager.setAIModel(modelConfig);
                await ConfigManager_1.configManager.save();
                await this.aiAgent.initialize(modelConfig);
                return { success: true, output: 'Setup completed successfully!' };
            }
            catch (error) {
                return { success: false, output: 'Setup cancelled' };
            }
        });
        // Clear command
        CommandProcessor_1.commandProcessor.registerCommand('clear', async () => {
            TerminalUI_1.terminalUI.clearOutput();
            return { success: true, output: '' };
        });
        // Quit commands
        CommandProcessor_1.commandProcessor.registerCommand('quit', async () => {
            this.shutdown();
            return { success: true, output: 'Goodbye!' };
        });
        CommandProcessor_1.commandProcessor.registerCommand('exit', async () => {
            this.shutdown();
            return { success: true, output: 'Goodbye!' };
        });
        // Change directory
        CommandProcessor_1.commandProcessor.registerCommand('cd', async (args) => {
            const path = args[0] || process.env.HOME || '.';
            this.currentWorkingDir = path;
            modules_1.codeModule.setWorkingDir(path);
            modules_1.shellModule.setWorkingDir(path);
            modules_1.toolModule.setWorkingDir(path);
            return { success: true, output: `Changed directory to: ${path}` };
        });
        // List files
        CommandProcessor_1.commandProcessor.registerCommand('ls', async (args) => {
            const path = args[0] || '.';
            const result = await modules_1.codeModule.listFiles(path);
            return { success: result.success, output: result.output || result.error || '' };
        });
        // Plugin command
        CommandProcessor_1.commandProcessor.registerCommand('plugin', async (args, options) => {
            if (options.create && options.name) {
                const pluginConfig = {};
                if (options['api-key'])
                    pluginConfig.apiKey = options['api-key'];
                if (options.jwt)
                    pluginConfig.jwt = options.jwt;
                if (options.url)
                    pluginConfig.url = options.url;
                await plugins_1.pluginManager.createPlugin(options.name, pluginConfig);
                return { success: true, output: `Plugin '${options.name}' created successfully!` };
            }
            if (args.includes('--list')) {
                const plugins = plugins_1.pluginManager.getAllPlugins();
                if (plugins.size === 0) {
                    return { success: true, output: 'No plugins installed.' };
                }
                const list = Array.from(plugins.keys()).join('\n');
                return { success: true, output: `Installed plugins:\n${list}` };
            }
            if (args.includes('--remove') && args.length > 1) {
                const name = args[args.indexOf('--remove') + 1];
                await plugins_1.pluginManager.removePlugin(name);
                return { success: true, output: `Plugin '${name}' removed.` };
            }
            return { success: false, output: 'Usage: /plugin --create plugin --name:<name> --api-key:<key>' };
        });
        // Model command
        CommandProcessor_1.commandProcessor.registerCommand('model', async () => {
            const model = ConfigManager_1.configManager.getAIModel();
            return {
                success: true,
                output: `Current AI Model:\n  Name: ${model.name}\n  Model: ${model.model}\n  Base URL: ${model.baseUrl}`
            };
        });
        // History command
        CommandProcessor_1.commandProcessor.registerCommand('history', async () => {
            const history = WorkflowTracker_1.workflowTracker.getHistory();
            if (history.length === 0) {
                return { success: true, output: 'No history yet.' };
            }
            const formatted = history.map(h => `[${h.timestamp.toLocaleTimeString()}] ${h.type}: ${h.content}`).join('\n');
            return { success: true, output: formatted };
        });
        // Todos command
        CommandProcessor_1.commandProcessor.registerCommand('todos', async () => {
            const todos = WorkflowTracker_1.workflowTracker.getTodos();
            if (todos.length === 0) {
                return { success: true, output: 'No todos.' };
            }
            const formatted = todos.map((t, i) => {
                const status = t.status === 'done' ? '✓' : t.status === 'working' ? '●' : '○';
                return `${status} ${i + 1}. ${t.content}`;
            }).join('\n');
            return { success: true, output: formatted };
        });
        // Run command
        CommandProcessor_1.commandProcessor.registerCommand('run', async (args) => {
            const command = args.join(' ');
            if (!command) {
                return { success: false, output: 'Usage: /run <command>' };
            }
            if (modules_1.shellModule.isDangerousCommand(command)) {
                return { success: false, output: 'Warning: This command appears to be dangerous. Please confirm manually.' };
            }
            const result = await modules_1.shellModule.execute({ command });
            return {
                success: result.success,
                output: result.stdout || result.stderr
            };
        });
        // Background processes management
        CommandProcessor_1.commandProcessor.registerCommand('ps', async () => {
            const processes = modules_1.shellModule.getBackgroundProcesses();
            if (processes.length === 0) {
                return { success: true, output: 'No background processes running.' };
            }
            const formatted = processes.map(p => {
                const runtime = Math.round((Date.now() - p.startTime.getTime()) / 1000);
                return `[${p.id}] ${p.command} (running for ${runtime}s)`;
            }).join('\n');
            return { success: true, output: `Background processes:\n${formatted}` };
        });
        // Kill background process
        CommandProcessor_1.commandProcessor.registerCommand('kill', async (args) => {
            const processId = args[0];
            if (!processId) {
                return { success: false, output: 'Usage: /kill <process-id>' };
            }
            if (processId === 'all') {
                modules_1.shellModule.killAll();
                return { success: true, output: 'All background processes killed.' };
            }
            const killed = modules_1.shellModule.killProcess(processId);
            return killed
                ? { success: true, output: `Process ${processId} killed.` }
                : { success: false, output: `Process ${processId} not found.` };
        });
        // Trust mode command
        CommandProcessor_1.commandProcessor.registerCommand('trust', async (args) => {
            const subCommand = args[0]?.toLowerCase();
            if (subCommand === 'on') {
                this.trustMode = true;
                TerminalUI_1.terminalUI.updateStatus({ type: 'trust', message: 'Trust mode enabled' });
                return {
                    success: true,
                    output: '{yellow-fg}Trust mode ENABLED{/yellow-fg}\nDangerous commands will now execute automatically.\nUse /trust off to disable.'
                };
            }
            if (subCommand === 'off') {
                this.trustMode = false;
                TerminalUI_1.terminalUI.updateStatus({ type: 'idle' });
                return {
                    success: true,
                    output: '{green-fg}Trust mode DISABLED{/green-fg}\nDangerous commands will be skipped.'
                };
            }
            if (subCommand === 'status' || !subCommand) {
                const status = this.trustMode ? '{yellow-fg}ENABLED{/yellow-fg}' : '{green-fg}DISABLED{/green-fg}';
                return {
                    success: true,
                    output: `Trust mode: ${status}\n\nWhen enabled, AI can execute potentially dangerous commands like:\n  - rm -rf, rmdir /s, del /f\n  - format, mkfs\n  - chmod -R 777\n  - sudo rm\n\nUsage: /trust <on|off|status>`
                };
            }
            return { success: false, output: 'Usage: /trust <on|off|status>' };
        });
    }
    setupWorkflowListeners() {
        WorkflowTracker_1.workflowTracker.on('status:update', (update) => {
            TerminalUI_1.terminalUI.updateStatus(update);
        });
        WorkflowTracker_1.workflowTracker.on('todo:created', () => {
            TerminalUI_1.terminalUI.updateTodos(WorkflowTracker_1.workflowTracker.getTodos());
        });
        WorkflowTracker_1.workflowTracker.on('todo:updated', () => {
            TerminalUI_1.terminalUI.updateTodos(WorkflowTracker_1.workflowTracker.getTodos());
        });
        WorkflowTracker_1.workflowTracker.on('todos:cleared', () => {
            TerminalUI_1.terminalUI.updateTodos([]);
        });
    }
    async start() {
        this.isRunning = true;
        // Initialize terminal UI
        await TerminalUI_1.terminalUI.initialize();
        // Setup input handler
        TerminalUI_1.terminalUI.on('input', async (input) => {
            await this.handleInput(input);
        });
        TerminalUI_1.terminalUI.on('quit', () => {
            this.shutdown();
        });
        logger_1.logger.info('XAIA started');
    }
    async handleInput(input) {
        const parsed = CommandProcessor_1.commandProcessor.parse(input);
        WorkflowTracker_1.workflowTracker.addHistoryEntry('command', input);
        if (parsed.type === 'slash') {
            const result = await CommandProcessor_1.commandProcessor.execute(parsed);
            if (result.output) {
                TerminalUI_1.terminalUI.appendOutput(result.output);
            }
            WorkflowTracker_1.workflowTracker.addHistoryEntry('response', result.output);
        }
        else {
            // Natural language - send to AI
            await this.processAIRequest(input);
        }
    }
    async processAIRequest(input) {
        WorkflowTracker_1.workflowTracker.setStatus('thinking', input);
        WorkflowTracker_1.workflowTracker.startThinking();
        // Reset iteration depth for new user request
        this.currentIterationDepth = 0;
        try {
            // Add context about current state
            const now = new Date();
            const dateStr = now.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
            const context = `Current working directory: ${this.currentWorkingDir}\nPlatform: ${process.platform}\nToday's Date: ${dateStr}`;
            this.aiAgent.addContext(context);
            // Stream the response with real-time action detection
            TerminalUI_1.terminalUI.appendOutput('\n{cyan-fg}XAIA:{/cyan-fg} ');
            let fullResponse = '';
            let actionBuffer = ''; // Buffer for detecting complete action tags
            let inActionTag = false;
            let currentTagName = '';
            let displayBuffer = '';
            const executedActions = new Set();
            this.actionResults = [];
            const response = await this.aiAgent.streamChat(input, async (chunk) => {
                fullResponse += chunk;
                actionBuffer += chunk;
                // Process character by character for display
                for (const char of chunk) {
                    if (char === '<') {
                        // Check if this might be an action tag
                        const remaining = actionBuffer.slice(actionBuffer.lastIndexOf('<'));
                        if (remaining.match(/^<xaia:/)) {
                            inActionTag = true;
                            currentTagName = '';
                        }
                        displayBuffer += char;
                    }
                    else if (inActionTag) {
                        displayBuffer += char;
                        // Check for self-closing tag
                        if (char === '>' && displayBuffer.endsWith('/>')) {
                            inActionTag = false;
                            // Show tool indicator
                            const toolInfo = this.getToolDisplayInfo(displayBuffer.slice(displayBuffer.lastIndexOf('<')));
                            if (toolInfo) {
                                TerminalUI_1.terminalUI.streamOutput(`\n{magenta-fg}${toolInfo}{/magenta-fg}`);
                            }
                            displayBuffer = '';
                        }
                        else if (char === '>') {
                            // Check if this is a closing tag
                            const tagMatch = displayBuffer.match(/<\/xaia:(\w+)>$/);
                            if (tagMatch) {
                                inActionTag = false;
                                const toolInfo = this.getToolDisplayInfo(`<xaia:${tagMatch[1]}>`);
                                if (toolInfo) {
                                    TerminalUI_1.terminalUI.streamOutput(`\n{magenta-fg}${toolInfo} done{/magenta-fg}`);
                                }
                                displayBuffer = '';
                            }
                        }
                    }
                    else {
                        // Regular text - display immediately
                        if (!this.isPartOfActionTag(displayBuffer + char)) {
                            TerminalUI_1.terminalUI.streamOutput(char);
                            displayBuffer = '';
                        }
                        else {
                            displayBuffer += char;
                        }
                    }
                }
                // Try to parse and execute any complete actions in the buffer
                const actions = this.aiAgent.parseActions(actionBuffer);
                for (const action of actions) {
                    const actionKey = this.getActionKey(action);
                    if (!executedActions.has(actionKey)) {
                        executedActions.add(actionKey);
                        TerminalUI_1.terminalUI.appendOutput('');
                        const result = await this.executeSingleAction(action);
                        this.actionResults.push(result);
                    }
                }
            });
            // Clear any remaining display buffer
            if (displayBuffer && !this.isPartOfActionTag(displayBuffer)) {
                TerminalUI_1.terminalUI.streamOutput(displayBuffer);
            }
            TerminalUI_1.terminalUI.finishStream();
            // Final pass: execute any remaining actions that weren't caught during streaming
            const allActions = this.aiAgent.parseActions(response.content);
            for (const action of allActions) {
                const actionKey = this.getActionKey(action);
                if (!executedActions.has(actionKey)) {
                    executedActions.add(actionKey);
                    const result = await this.executeSingleAction(action);
                    this.actionResults.push(result);
                }
            }
            // Check if task is complete
            const taskComplete = response.content.includes('[TASK_COMPLETE]') ||
                response.content.includes('[DONE]') ||
                response.content.includes('任务完成');
            // If not complete and has results, feed back to AI automatically
            if (!taskComplete && this.actionResults.length > 0) {
                const feedback = this.buildFeedbackMessage();
                await this.processFeedback(feedback, 1);
            }
            WorkflowTracker_1.workflowTracker.setStatus('idle');
            WorkflowTracker_1.workflowTracker.addHistoryEntry('response', response.content);
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'Unknown error';
            TerminalUI_1.terminalUI.showError(message);
            WorkflowTracker_1.workflowTracker.setStatus('error', message);
            WorkflowTracker_1.workflowTracker.addHistoryEntry('error', message);
        }
    }
    isPartOfActionTag(text) {
        // Check if text might be the start of an action tag
        return /<xaia:/.test(text) || /<\/xaia:/.test(text);
    }
    isActionTag(tag) {
        return ai_1.actionParser.isActionTag(tag);
    }
    getToolDisplayInfo(tag) {
        return ai_1.actionParser.getToolDisplayInfo(tag);
    }
    async processFeedback(feedback, depth) {
        if (depth >= this.maxIterations) {
            TerminalUI_1.terminalUI.showWarning(`Reached maximum depth (${this.maxIterations}). Stopping.`);
            return;
        }
        // Update iteration tracking
        this.currentIterationDepth = depth;
        // Check if we've exceeded safe iteration depth (20 rounds is reasonable for most tasks)
        const safeDepth = 20;
        if (depth >= safeDepth) {
            TerminalUI_1.terminalUI.showWarning(`Reached ${safeDepth} tool call rounds. Consider breaking task into smaller steps.`);
            logger_1.logger.warn(`Deep recursion detected: depth=${depth}, consider optimizing task breakdown.`);
        }
        WorkflowTracker_1.workflowTracker.setStatus('thinking', 'Processing results...');
        TerminalUI_1.terminalUI.appendOutput('\n{cyan-fg}XAIA:{/cyan-fg} ');
        let actionBuffer = '';
        let inActionTag = false;
        let displayBuffer = '';
        const executedActions = new Set();
        this.actionResults = [];
        const response = await this.aiAgent.streamChat(feedback, async (chunk) => {
            actionBuffer += chunk;
            // Process for display
            for (const char of chunk) {
                if (char === '<') {
                    const remaining = actionBuffer.slice(actionBuffer.lastIndexOf('<'));
                    if (remaining.match(/^<xaia:/)) {
                        inActionTag = true;
                    }
                    displayBuffer += char;
                }
                else if (inActionTag) {
                    displayBuffer += char;
                    if (char === '>' && displayBuffer.endsWith('/>')) {
                        inActionTag = false;
                        const toolInfo = this.getToolDisplayInfo(displayBuffer.slice(displayBuffer.lastIndexOf('<')));
                        if (toolInfo) {
                            TerminalUI_1.terminalUI.streamOutput(`\n{magenta-fg}${toolInfo}{/magenta-fg}`);
                        }
                        displayBuffer = '';
                    }
                    else if (char === '>') {
                        const tagMatch = displayBuffer.match(/<\/xaia:(\w+)>$/);
                        if (tagMatch) {
                            inActionTag = false;
                            displayBuffer = '';
                        }
                    }
                }
                else {
                    if (!this.isPartOfActionTag(displayBuffer + char)) {
                        TerminalUI_1.terminalUI.streamOutput(char);
                        displayBuffer = '';
                    }
                    else {
                        displayBuffer += char;
                    }
                }
            }
            // Execute detected actions
            const actions = this.aiAgent.parseActions(actionBuffer);
            for (const action of actions) {
                const actionKey = this.getActionKey(action);
                if (!executedActions.has(actionKey)) {
                    executedActions.add(actionKey);
                    TerminalUI_1.terminalUI.appendOutput('');
                    const result = await this.executeSingleAction(action);
                    this.actionResults.push(result);
                }
            }
        });
        if (displayBuffer && !this.isPartOfActionTag(displayBuffer)) {
            TerminalUI_1.terminalUI.streamOutput(displayBuffer);
        }
        TerminalUI_1.terminalUI.finishStream();
        // Final pass for any missed actions
        const allActions = this.aiAgent.parseActions(response.content);
        for (const action of allActions) {
            const actionKey = this.getActionKey(action);
            if (!executedActions.has(actionKey)) {
                executedActions.add(actionKey);
                const result = await this.executeSingleAction(action);
                this.actionResults.push(result);
            }
        }
        const taskComplete = response.content.includes('[TASK_COMPLETE]') ||
            response.content.includes('[DONE]') ||
            response.content.includes('任务完成');
        if (!taskComplete && this.actionResults.length > 0) {
            const newFeedback = this.buildFeedbackMessage();
            await this.processFeedback(newFeedback, depth + 1);
        }
        WorkflowTracker_1.workflowTracker.addHistoryEntry('response', response.content);
    }
    buildFeedbackMessage() {
        if (this.actionResults.length === 0) {
            return 'No actions were executed.';
        }
        let feedback = 'Action results:\n';
        for (const result of this.actionResults) {
            feedback += `\n[${result.action}] ${result.success ? 'SUCCESS' : 'FAILED'}`;
            if (result.output) {
                // Aggressively truncate output to prevent overflow (limit to 200 chars)
                const output = result.output.length > 200
                    ? result.output.substring(0, 200) + '\n... (truncated)'
                    : result.output;
                feedback += `\nOutput:\n${output}`;
            }
            if (result.error) {
                // Also truncate errors
                const error = result.error.length > 200
                    ? result.error.substring(0, 200) + '... (truncated)'
                    : result.error;
                feedback += `\nError: ${error}`;
            }
        }
        feedback += '\n\nContinue with the task based on these results. If all tasks are done, say [TASK_COMPLETE].';
        return feedback;
    }
    getActionKey(action) {
        // Create a unique key for each action to avoid duplicate execution
        return `${action.type}:${action.path || action.command || action.query || action.url || action.content || ''}`;
    }
    // Enhanced: Retry wrapper for failed operations
    async executeWithRetry(operation, actionName, maxRetries = this.retryAttempts) {
        let lastError;
        for (let attempt = 0; attempt <= maxRetries; attempt++) {
            try {
                return await operation();
            }
            catch (error) {
                lastError = error instanceof Error ? error : new Error(String(error));
                if (attempt < maxRetries) {
                    logger_1.logger.info(`Retry ${attempt + 1}/${maxRetries} for ${actionName} after error: ${lastError.message}`);
                    await new Promise(resolve => setTimeout(resolve, this.retryDelay * (attempt + 1)));
                }
            }
        }
        throw lastError || new Error(`Failed after ${maxRetries} retries`);
    }
    async executeSingleAction(action) {
        const result = {
            action: action.type,
            success: false,
        };
        try {
            switch (action.type) {
                case 'todo_create':
                    if (action.content) {
                        WorkflowTracker_1.workflowTracker.createTodo(action.content);
                        TerminalUI_1.terminalUI.showSuccess(`  -> Todo created: ${action.content}`);
                        result.success = true;
                        result.output = `Todo "${action.content}" created`;
                    }
                    break;
                case 'todo_update':
                    if (action.id && action.status) {
                        WorkflowTracker_1.workflowTracker.updateTodoStatus(action.id, action.status);
                        TerminalUI_1.terminalUI.showInfo(`  -> Todo updated: ${action.id} -> ${action.status}`);
                        result.success = true;
                        result.output = `Todo ${action.id} updated to ${action.status}`;
                    }
                    break;
                case 'todo_delete':
                    if (action.id) {
                        const todo = WorkflowTracker_1.workflowTracker.getTodo(action.id);
                        if (todo) {
                            WorkflowTracker_1.workflowTracker.deleteTodo(action.id);
                            TerminalUI_1.terminalUI.showSuccess(`  -> Todo deleted: ${action.id}`);
                            result.success = true;
                            result.output = `Todo deleted: ${todo.content}`;
                        }
                        else {
                            TerminalUI_1.terminalUI.showError(`  -> Todo not found: ${action.id}`);
                            result.error = `Todo with ID ${action.id} not found`;
                        }
                    }
                    break;
                case 'create_folder':
                    if (action.path) {
                        TerminalUI_1.terminalUI.showInfo(`  -> Creating folder: ${action.path}`);
                        const folderResult = await this.executeWithRetry(() => modules_1.codeModule.createFolder(action.path), `create_folder:${action.path}`);
                        if (folderResult.success) {
                            TerminalUI_1.terminalUI.showSuccess(`  -> Folder created: ${action.path}`);
                            result.success = true;
                            result.output = `Folder "${action.path}" created successfully`;
                        }
                        else {
                            TerminalUI_1.terminalUI.showError(`  -> Failed: ${folderResult.error}`);
                            result.error = folderResult.error;
                        }
                    }
                    break;
                case 'create_file':
                    if (action.path && action.content !== undefined) {
                        TerminalUI_1.terminalUI.showInfo(`  -> Creating file: ${action.path}`);
                        const fileResult = await this.executeWithRetry(() => modules_1.codeModule.createFile(action.path, action.content), `create_file:${action.path}`);
                        if (fileResult.success) {
                            TerminalUI_1.terminalUI.showSuccess(`  -> File created: ${action.path}`);
                            result.success = true;
                            result.output = `File "${action.path}" created successfully (${action.content.length} bytes)`;
                            // Limit output to prevent overflow
                            if (result.output.length > 200) {
                                result.output = result.output.substring(0, 200) + '...';
                            }
                        }
                        else {
                            TerminalUI_1.terminalUI.showError(`  -> Failed: ${fileResult.error}`);
                            result.error = fileResult.error;
                        }
                    }
                    break;
                case 'edit_file':
                    if (action.path && action.oldContent !== undefined && action.newContent !== undefined) {
                        TerminalUI_1.terminalUI.showInfo(`  -> Editing file: ${action.path}`);
                        const editResult = await this.executeWithRetry(() => modules_1.codeModule.editFile(action.path, action.oldContent, action.newContent), `edit_file:${action.path}`);
                        if (editResult.success) {
                            TerminalUI_1.terminalUI.showSuccess(`  -> File edited: ${action.path}`);
                            result.success = true;
                            result.output = `File "${action.path}" edited successfully`;
                            // Limit output to prevent overflow
                            if (result.output.length > 200) {
                                result.output = result.output.substring(0, 200) + '...';
                            }
                        }
                        else {
                            TerminalUI_1.terminalUI.showError(`  -> Failed: ${editResult.error}`);
                            result.error = editResult.error;
                        }
                    }
                    break;
                case 'run_command':
                    if (action.command) {
                        result.action = `run_command: ${action.command}`;
                        const isDangerous = modules_1.shellModule.isDangerousCommand(action.command);
                        if (isDangerous && !this.trustMode) {
                            TerminalUI_1.terminalUI.showWarning(`  -> Skipped dangerous command: ${action.command}`);
                            TerminalUI_1.terminalUI.showInfo(`     Use /trust on to enable execution of dangerous commands`);
                            result.error = 'Command skipped: appears dangerous. Use /trust on to enable.';
                        }
                        else {
                            if (isDangerous) {
                                TerminalUI_1.terminalUI.showWarning(`  -> [TRUST MODE] Executing dangerous command: ${action.command}`);
                            }
                            else {
                                TerminalUI_1.terminalUI.showInfo(`  -> Running: ${action.command}`);
                            }
                            const cmdResult = await modules_1.shellModule.execute({ command: action.command });
                            result.success = cmdResult.success;
                            result.output = cmdResult.stdout || '';
                            if (cmdResult.stderr) {
                                result.error = cmdResult.stderr;
                            }
                            if (cmdResult.success) {
                                TerminalUI_1.terminalUI.showSuccess(`  -> Command completed (exit code: ${cmdResult.exitCode})`);
                                if (cmdResult.stdout) {
                                    // Truncate long command outputs to prevent overflow
                                    let output = cmdResult.stdout;
                                    if (output.length > 500) {
                                        output = output.substring(0, 500) + '\n... (output truncated)';
                                    }
                                    TerminalUI_1.terminalUI.appendOutput(`{white-fg}${output}{/white-fg}`);
                                }
                            }
                            else {
                                TerminalUI_1.terminalUI.showError(`  -> Command failed: ${cmdResult.stderr}`);
                            }
                        }
                    }
                    break;
                case 'search_web':
                    if (action.query) {
                        TerminalUI_1.terminalUI.showInfo(`  -> Searching: "${action.query}"`);
                        const searchResults = await modules_1.webModule.searchWeb(action.query);
                        TerminalUI_1.terminalUI.showSuccess(`  -> Found ${searchResults.length} results`);
                        result.success = true;
                        result.output = searchResults.map(r => `- ${r.title}: ${r.url}`).join('\n');
                        searchResults.slice(0, 3).forEach(r => {
                            TerminalUI_1.terminalUI.appendOutput(`     - ${r.title}`);
                        });
                    }
                    break;
                case 'read_web':
                    if (action.url) {
                        TerminalUI_1.terminalUI.showInfo(`  -> Reading: ${action.url}`);
                        const pageContent = await modules_1.webModule.fetchPage(action.url);
                        TerminalUI_1.terminalUI.showSuccess(`  -> Page loaded: ${pageContent.title}`);
                        result.success = true;
                        // Limit web content to prevent overflow
                        const limitedContent = pageContent.content.length > 1000
                            ? pageContent.content.substring(0, 1000) + '\n... (content truncated)'
                            : pageContent.content;
                        result.output = `Title: ${pageContent.title}\n\nContent:\n${limitedContent}`;
                    }
                    break;
                // ============================================
                // New Tool Actions
                // ============================================
                case 'read_file':
                    if (action.path) {
                        TerminalUI_1.terminalUI.showInfo(`  -> Reading file: ${action.path}`);
                        const readResult = await modules_1.toolModule.readFile(action.path, {
                            startLine: action.startLine,
                            endLine: action.endLine,
                        });
                        if (readResult.success) {
                            TerminalUI_1.terminalUI.showSuccess(`  -> File read: ${action.path}`);
                            result.success = true;
                            // Limit output
                            let content = readResult.output || '';
                            if (content.length > 2000) {
                                content = content.substring(0, 2000) + '\n... (content truncated)';
                            }
                            result.output = content;
                        }
                        else {
                            TerminalUI_1.terminalUI.showError(`  -> Failed: ${readResult.error}`);
                            result.error = readResult.error;
                        }
                    }
                    break;
                case 'find_files':
                    if (action.pattern) {
                        TerminalUI_1.terminalUI.showInfo(`  -> Finding files: ${action.pattern}`);
                        const findResult = await modules_1.toolModule.searchFiles(action.pattern);
                        if (findResult.success) {
                            const data = findResult.data;
                            TerminalUI_1.terminalUI.showSuccess(`  -> Found ${data?.count || 0} files`);
                            result.success = true;
                            result.output = findResult.output || 'No files found';
                        }
                        else {
                            TerminalUI_1.terminalUI.showError(`  -> Failed: ${findResult.error}`);
                            result.error = findResult.error;
                        }
                    }
                    break;
                case 'grep_files':
                    if (action.pattern) {
                        TerminalUI_1.terminalUI.showInfo(`  -> Searching content: ${action.pattern}`);
                        const grepResult = await modules_1.toolModule.grepFiles(action.pattern, action.path ? `${action.path}/**/*` : undefined);
                        if (grepResult.success) {
                            const data = grepResult.data;
                            TerminalUI_1.terminalUI.showSuccess(`  -> Found ${data?.count || 0} matches`);
                            result.success = true;
                            let output = grepResult.output || 'No matches found';
                            if (output.length > 2000) {
                                output = output.substring(0, 2000) + '\n... (results truncated)';
                            }
                            result.output = output;
                        }
                        else {
                            TerminalUI_1.terminalUI.showError(`  -> Failed: ${grepResult.error}`);
                            result.error = grepResult.error;
                        }
                    }
                    break;
                case 'git_action':
                    if (action.gitAction) {
                        TerminalUI_1.terminalUI.showInfo(`  -> Git ${action.gitAction}...`);
                        let gitResult;
                        switch (action.gitAction) {
                            case 'status':
                                gitResult = await modules_1.toolModule.gitStatus();
                                break;
                            case 'log':
                                gitResult = await modules_1.toolModule.gitLog({ maxCount: action.gitLimit });
                                break;
                            case 'diff':
                                gitResult = await modules_1.toolModule.gitDiff({
                                    staged: action.staged,
                                    file: action.path
                                });
                                break;
                            case 'branches':
                                gitResult = await modules_1.toolModule.gitBranches();
                                break;
                            default:
                                gitResult = { success: false, error: `Unknown git action: ${action.gitAction}` };
                        }
                        if (gitResult.success) {
                            TerminalUI_1.terminalUI.showSuccess(`  -> Git ${action.gitAction} completed`);
                            result.success = true;
                            let output = gitResult.output || '';
                            if (output.length > 2000) {
                                output = output.substring(0, 2000) + '\n... (output truncated)';
                            }
                            result.output = output;
                        }
                        else {
                            TerminalUI_1.terminalUI.showError(`  -> Git failed: ${gitResult.error}`);
                            result.error = gitResult.error;
                        }
                    }
                    break;
                case 'sys_info':
                    if (action.sysInfoType) {
                        TerminalUI_1.terminalUI.showInfo(`  -> Getting ${action.sysInfoType} info...`);
                        let sysResult;
                        switch (action.sysInfoType) {
                            case 'system':
                                sysResult = modules_1.toolModule.getSystemInfo();
                                break;
                            case 'env':
                                sysResult = modules_1.toolModule.getEnvVars(action.envKey);
                                break;
                            case 'tree':
                                sysResult = await modules_1.toolModule.getTree(action.path, { maxDepth: action.depth });
                                break;
                            case 'disk':
                                sysResult = await modules_1.toolModule.getDiskUsage(action.path);
                                break;
                            default:
                                sysResult = { success: false, error: `Unknown sysinfo type: ${action.sysInfoType}` };
                        }
                        if (sysResult.success) {
                            TerminalUI_1.terminalUI.showSuccess(`  -> System info retrieved`);
                            result.success = true;
                            result.output = sysResult.output || '';
                        }
                        else {
                            TerminalUI_1.terminalUI.showError(`  -> Failed: ${sysResult.error}`);
                            result.error = sysResult.error;
                        }
                    }
                    break;
                // ============================================
                // Batch Operation Actions
                // ============================================
                case 'batch_create':
                    if (action.files && action.files.length > 0) {
                        TerminalUI_1.terminalUI.showInfo(`  -> Batch creating ${action.files.length} files...`);
                        const batchCreateFiles = action.files
                            .filter(f => f.path && f.content !== undefined)
                            .map(f => ({ path: f.path, content: f.content }));
                        const batchCreateResult = await this.executeWithRetry(() => modules_1.codeModule.batchCreate(batchCreateFiles), `batch_create:${batchCreateFiles.length}_files`);
                        if (batchCreateResult.success) {
                            TerminalUI_1.terminalUI.showSuccess(`  -> ${batchCreateResult.output}`);
                            result.success = true;
                            result.output = batchCreateResult.output;
                        }
                        else {
                            TerminalUI_1.terminalUI.showError(`  -> Batch create failed: ${batchCreateResult.error}`);
                            result.error = batchCreateResult.error;
                        }
                    }
                    break;
                case 'batch_edit':
                    if (action.files && action.files.length > 0) {
                        TerminalUI_1.terminalUI.showInfo(`  -> Batch editing ${action.files.length} files...`);
                        const batchEditFiles = action.files
                            .filter(f => f.path && f.oldContent !== undefined && f.newContent !== undefined)
                            .map(f => ({ path: f.path, oldContent: f.oldContent, newContent: f.newContent }));
                        const batchEditResult = await this.executeWithRetry(() => modules_1.codeModule.batchEdit(batchEditFiles), `batch_edit:${batchEditFiles.length}_files`);
                        if (batchEditResult.success) {
                            TerminalUI_1.terminalUI.showSuccess(`  -> ${batchEditResult.output}`);
                            result.success = true;
                            result.output = batchEditResult.output;
                        }
                        else {
                            TerminalUI_1.terminalUI.showError(`  -> Batch edit failed: ${batchEditResult.error}`);
                            result.error = batchEditResult.error;
                        }
                    }
                    break;
                case 'batch_delete':
                    if (action.files && action.files.length > 0) {
                        TerminalUI_1.terminalUI.showInfo(`  -> Batch deleting ${action.files.length} files...`);
                        const batchDeletePaths = action.files
                            .filter(f => f.path)
                            .map(f => f.path);
                        const batchDeleteResult = await this.executeWithRetry(() => modules_1.codeModule.batchDelete(batchDeletePaths), `batch_delete:${batchDeletePaths.length}_files`);
                        if (batchDeleteResult.success) {
                            TerminalUI_1.terminalUI.showSuccess(`  -> ${batchDeleteResult.output}`);
                            result.success = true;
                            result.output = batchDeleteResult.output;
                        }
                        else {
                            TerminalUI_1.terminalUI.showError(`  -> Batch delete failed: ${batchDeleteResult.error}`);
                            result.error = batchDeleteResult.error;
                        }
                    }
                    break;
            }
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'Unknown error';
            TerminalUI_1.terminalUI.showError(`  -> Action failed: ${message}`);
            result.error = message;
        }
        return result;
    }
    async shutdown() {
        logger_1.logger.info('Shutting down XAIA...');
        this.isRunning = false;
        // Cleanup
        modules_1.shellModule.killAll();
        await plugins_1.pluginManager.destroyAll();
        await modules_1.webModule.destroy();
        TerminalUI_1.terminalUI.destroy();
        process.exit(0);
    }
}
exports.CoreEngine = CoreEngine;
exports.coreEngine = new CoreEngine();
//# sourceMappingURL=CoreEngine.js.map