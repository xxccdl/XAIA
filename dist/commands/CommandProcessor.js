"use strict";
// ============================================
// Command Processor - Parse and route commands
// ============================================
Object.defineProperty(exports, "__esModule", { value: true });
exports.commandProcessor = exports.CommandProcessor = void 0;
const helpers_1 = require("../utils/helpers");
class CommandProcessor {
    slashCommands = new Map();
    constructor() {
        this.registerDefaultCommands();
    }
    registerDefaultCommands() {
        // Commands will be registered by the CoreEngine
    }
    registerCommand(name, handler) {
        this.slashCommands.set(name, handler);
    }
    parse(input) {
        const trimmed = input.trim();
        if (trimmed.startsWith('/')) {
            return this.parseSlashCommand(trimmed);
        }
        return this.parseNaturalLanguage(trimmed);
    }
    parseSlashCommand(input) {
        // Remove leading /
        const withoutSlash = input.substring(1);
        // Split by space to get command and rest
        const parts = withoutSlash.split(/\s+/);
        const command = parts[0];
        const rest = parts.slice(1).join(' ');
        // Parse options in format --key:value
        const options = (0, helpers_1.parseKeyValue)(rest);
        // Get remaining args (not in --key:value format)
        const args = rest
            .replace(/--\w+:[^\s]+/g, '')
            .trim()
            .split(/\s+/)
            .filter(a => a.length > 0);
        return {
            type: 'slash',
            command,
            args,
            options,
        };
    }
    parseNaturalLanguage(input) {
        // For natural language, we just pass everything to the AI
        return {
            type: 'natural',
            command: input,
            args: [],
            options: {},
        };
    }
    async execute(parsed) {
        if (parsed.type === 'slash') {
            const handler = this.slashCommands.get(parsed.command);
            if (handler) {
                return handler(parsed.args, parsed.options);
            }
            return {
                success: false,
                output: `Unknown command: /${parsed.command}. Type /help for available commands.`,
            };
        }
        // Natural language commands are handled by the AI
        return {
            success: true,
            output: '',
            requiresAI: true,
        };
    }
    getCommands() {
        return Array.from(this.slashCommands.keys());
    }
}
exports.CommandProcessor = CommandProcessor;
exports.commandProcessor = new CommandProcessor();
//# sourceMappingURL=CommandProcessor.js.map