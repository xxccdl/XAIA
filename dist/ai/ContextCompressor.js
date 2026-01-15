"use strict";
// ============================================
// Context Compressor - Smart context compression system
// ============================================
Object.defineProperty(exports, "__esModule", { value: true });
exports.contextCompressor = exports.ContextCompressor = void 0;
const TokenCounter_1 = require("../utils/TokenCounter");
const logger_1 = require("../utils/logger");
// Compression level thresholds (percentage of max tokens)
const LEVEL_THRESHOLDS = {
    LEVEL_0: 0.66, // < 66% - no compression
    LEVEL_1: 0.83, // 66-83% - light compression
    LEVEL_2: 0.92, // 83-92% - medium compression
    LEVEL_3: 1.0, // > 92% - heavy compression
};
// Message importance scores
const IMPORTANCE_WEIGHTS = {
    system: 100, // System prompts are always kept
    error: 90, // Errors are very important
    tool_result: 70, // Tool execution results
    user_request: 60, // User requests
    assistant_action: 50, // Assistant actions
    confirmation: 20, // Simple confirmations
    other: 30, // Default
};
class ContextCompressor {
    model;
    constructor(model = 'gpt-4') {
        this.model = model;
    }
    setModel(model) {
        this.model = model;
    }
    /**
     * Get the compression level based on current token usage
     */
    getCompressionLevel(currentTokens, maxTokens) {
        const ratio = currentTokens / maxTokens;
        if (ratio < LEVEL_THRESHOLDS.LEVEL_0)
            return 0;
        if (ratio < LEVEL_THRESHOLDS.LEVEL_1)
            return 1;
        if (ratio < LEVEL_THRESHOLDS.LEVEL_2)
            return 2;
        return 3;
    }
    /**
     * Smart compress conversation history
     */
    compress(history, maxTokens) {
        const currentTokens = TokenCounter_1.TokenCounter.countMessages(history, this.model);
        const level = this.getCompressionLevel(currentTokens, maxTokens);
        if (level === 0) {
            return history; // No compression needed
        }
        logger_1.logger.info(`Compressing history at level ${level} (${currentTokens}/${maxTokens} tokens)`);
        switch (level) {
            case 1:
                return this.compressLevel1(history, maxTokens);
            case 2:
                return this.compressLevel2(history, maxTokens);
            case 3:
                return this.compressLevel3(history, maxTokens);
            default:
                return history;
        }
    }
    /**
     * Level 1: Light compression - keep recent 10 exchanges, summarize middle
     */
    compressLevel1(history, maxTokens) {
        const systemPrompt = history[0];
        const recentCount = 20; // Keep last 10 exchanges (20 messages)
        if (history.length <= recentCount + 1) {
            return history;
        }
        const recentMessages = history.slice(-recentCount);
        const middleMessages = history.slice(1, -recentCount);
        if (middleMessages.length < 4) {
            return history;
        }
        // Extract key information from middle messages
        const keyInfo = this.extractKeyInfo(middleMessages);
        const summaryMessage = {
            role: 'system',
            content: `[Conversation Summary - ${middleMessages.length} messages compressed]\n${keyInfo}`
        };
        return [systemPrompt, summaryMessage, ...recentMessages];
    }
    /**
     * Level 2: Medium compression - keep recent 6 exchanges, structured task list
     */
    compressLevel2(history, maxTokens) {
        const systemPrompt = history[0];
        const recentCount = 12; // Keep last 6 exchanges
        if (history.length <= recentCount + 1) {
            return this.compressLevel1(history, maxTokens);
        }
        const recentMessages = history.slice(-recentCount);
        const middleMessages = history.slice(1, -recentCount);
        // Create structured task summary
        const taskSummary = this.createTaskSummary(middleMessages);
        const summaryMessage = {
            role: 'system',
            content: `[Task Progress Summary]\n${taskSummary}`
        };
        return [systemPrompt, summaryMessage, ...recentMessages];
    }
    /**
     * Level 3: Heavy compression - keep recent 3 exchanges, minimal summary
     */
    compressLevel3(history, maxTokens) {
        const systemPrompt = history[0];
        const recentCount = 6; // Keep last 3 exchanges
        if (history.length <= recentCount + 1) {
            return this.compressLevel2(history, maxTokens);
        }
        const recentMessages = history.slice(-recentCount);
        const middleMessages = history.slice(1, -recentCount);
        // Create minimal summary (max 500 tokens)
        const minimalSummary = this.createMinimalSummary(middleMessages);
        const summaryMessage = {
            role: 'system',
            content: `[Session Summary]\n${minimalSummary}`
        };
        return [systemPrompt, summaryMessage, ...recentMessages];
    }
    /**
     * Calculate message importance score
     */
    calculateImportance(message) {
        const content = message.content.toLowerCase();
        // System messages are always important
        if (message.role === 'system') {
            return IMPORTANCE_WEIGHTS.system;
        }
        // Check for error indicators
        if (content.includes('error') || content.includes('failed') ||
            content.includes('exception') || content.includes('错误')) {
            return IMPORTANCE_WEIGHTS.error;
        }
        // Check for tool/action results
        if (content.includes('[action') || content.includes('<xaia:') ||
            content.includes('success') || content.includes('created')) {
            return IMPORTANCE_WEIGHTS.tool_result;
        }
        // User requests
        if (message.role === 'user') {
            return IMPORTANCE_WEIGHTS.user_request;
        }
        // Assistant actions
        if (message.role === 'assistant' &&
            (content.includes('i will') || content.includes('let me') ||
                content.includes('我将') || content.includes('让我'))) {
            return IMPORTANCE_WEIGHTS.assistant_action;
        }
        // Simple confirmations
        if (content.length < 100 &&
            (content.includes('ok') || content.includes('done') ||
                content.includes('完成') || content.includes('好的'))) {
            return IMPORTANCE_WEIGHTS.confirmation;
        }
        return IMPORTANCE_WEIGHTS.other;
    }
    /**
     * Extract key information from messages
     */
    extractKeyInfo(messages) {
        const keyItems = [];
        // Track files created/modified
        const files = new Set();
        const commands = new Set();
        const errors = [];
        const todos = [];
        for (const msg of messages) {
            const content = msg.content;
            // Extract file paths
            const pathMatches = content.match(/(?:path|file|created|edited)[=:\s]["']?([^\s"'<>]+\.[a-z]+)/gi);
            if (pathMatches) {
                pathMatches.forEach(m => {
                    const path = m.replace(/^[^"']*["']?/, '').replace(/["']?$/, '');
                    if (path && !path.includes('{'))
                        files.add(path);
                });
            }
            // Extract commands
            const cmdMatches = content.match(/<xaia:exec>([\s\S]*?)<\/xaia:exec>/g);
            if (cmdMatches) {
                cmdMatches.forEach(m => {
                    const cmd = m.replace(/<\/?xaia:exec>/g, '').trim();
                    if (cmd.length < 100)
                        commands.add(cmd);
                });
            }
            // Extract errors
            if (content.toLowerCase().includes('error') || content.toLowerCase().includes('failed')) {
                const errorLine = content.split('\n').find(l => l.toLowerCase().includes('error') || l.toLowerCase().includes('failed'));
                if (errorLine && errorLine.length < 200) {
                    errors.push(errorLine.trim());
                }
            }
            // Extract todos
            const todoMatches = content.match(/<xaia:todo>([\s\S]*?)<\/xaia:todo>/g);
            if (todoMatches) {
                todoMatches.forEach(m => {
                    const todo = m.replace(/<\/?xaia:todo>/g, '').trim();
                    if (todo)
                        todos.push(todo);
                });
            }
        }
        // Build summary
        if (files.size > 0) {
            keyItems.push(`Files: ${Array.from(files).slice(0, 10).join(', ')}`);
        }
        if (commands.size > 0) {
            keyItems.push(`Commands: ${Array.from(commands).slice(0, 5).join('; ')}`);
        }
        if (errors.length > 0) {
            keyItems.push(`Errors: ${errors.slice(0, 3).join('; ')}`);
        }
        if (todos.length > 0) {
            keyItems.push(`Todos: ${todos.slice(0, 5).join('; ')}`);
        }
        return keyItems.length > 0 ? keyItems.join('\n') : 'No significant actions recorded.';
    }
    /**
     * Create structured task summary
     */
    createTaskSummary(messages) {
        const completed = [];
        const failed = [];
        const pending = [];
        const context = [];
        for (const msg of messages) {
            const content = msg.content;
            // Check for completed actions
            if (content.includes('SUCCESS') || content.includes('created successfully') ||
                content.includes('成功')) {
                const actionMatch = content.match(/(?:created|edited|executed|completed)[:\s]+([^\n]+)/i);
                if (actionMatch) {
                    completed.push(actionMatch[1].substring(0, 80));
                }
            }
            // Check for failed actions
            if (content.includes('FAILED') || content.includes('Error:') ||
                content.includes('失败')) {
                const errorMatch = content.match(/(?:failed|error)[:\s]+([^\n]+)/i);
                if (errorMatch) {
                    failed.push(errorMatch[1].substring(0, 80));
                }
            }
            // Check for pending items
            if (content.includes('TODO') || content.includes('next') ||
                content.includes('待办')) {
                const todoMatch = content.match(/(?:todo|next|pending)[:\s]+([^\n]+)/i);
                if (todoMatch) {
                    pending.push(todoMatch[1].substring(0, 80));
                }
            }
        }
        const summary = [];
        if (completed.length > 0) {
            summary.push(`Completed (${completed.length}):\n- ${completed.slice(0, 5).join('\n- ')}`);
        }
        if (failed.length > 0) {
            summary.push(`Failed (${failed.length}):\n- ${failed.slice(0, 3).join('\n- ')}`);
        }
        if (pending.length > 0) {
            summary.push(`Pending (${pending.length}):\n- ${pending.slice(0, 3).join('\n- ')}`);
        }
        return summary.length > 0 ? summary.join('\n\n') : 'Task history compressed.';
    }
    /**
     * Create minimal summary for heavy compression
     */
    createMinimalSummary(messages) {
        // Count message types
        const userMessages = messages.filter(m => m.role === 'user').length;
        const assistantMessages = messages.filter(m => m.role === 'assistant').length;
        // Get first user request (if exists)
        const firstRequest = messages.find(m => m.role === 'user');
        const requestSummary = firstRequest
            ? firstRequest.content.substring(0, 100) + (firstRequest.content.length > 100 ? '...' : '')
            : 'Unknown task';
        // Extract key actions
        const keyInfo = this.extractKeyInfo(messages);
        return `Original request: ${requestSummary}
Conversation: ${userMessages} user messages, ${assistantMessages} assistant responses
${keyInfo}`;
    }
    /**
     * Truncate a single message to fit token limit
     */
    truncateMessage(message, maxTokens) {
        const currentTokens = TokenCounter_1.TokenCounter.count(message.content, this.model);
        if (currentTokens <= maxTokens) {
            return message;
        }
        const truncatedContent = TokenCounter_1.TokenCounter.truncateToLimit(message.content, maxTokens, this.model);
        return {
            ...message,
            content: truncatedContent
        };
    }
}
exports.ContextCompressor = ContextCompressor;
exports.contextCompressor = new ContextCompressor();
//# sourceMappingURL=ContextCompressor.js.map