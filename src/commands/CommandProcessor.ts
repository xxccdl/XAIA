// ============================================
// Command Processor - Parse and route commands
// ============================================

import { ParsedCommand } from '../types';
import { parseKeyValue } from '../utils/helpers';

export class CommandProcessor {
  private slashCommands: Map<string, CommandHandler> = new Map();

  constructor() {
    this.registerDefaultCommands();
  }

  private registerDefaultCommands(): void {
    // Commands will be registered by the CoreEngine
  }

  registerCommand(name: string, handler: CommandHandler): void {
    this.slashCommands.set(name, handler);
  }

  parse(input: string): ParsedCommand {
    const trimmed = input.trim();

    if (trimmed.startsWith('/')) {
      return this.parseSlashCommand(trimmed);
    }

    return this.parseNaturalLanguage(trimmed);
  }

  private parseSlashCommand(input: string): ParsedCommand {
    // Remove leading /
    const withoutSlash = input.substring(1);
    
    // Split by space to get command and rest
    const parts = withoutSlash.split(/\s+/);
    const command = parts[0];
    const rest = parts.slice(1).join(' ');

    // Parse options in format --key:value
    const options = parseKeyValue(rest);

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

  private parseNaturalLanguage(input: string): ParsedCommand {
    // For natural language, we just pass everything to the AI
    return {
      type: 'natural',
      command: input,
      args: [],
      options: {},
    };
  }

  async execute(parsed: ParsedCommand): Promise<CommandExecutionResult> {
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

  getCommands(): string[] {
    return Array.from(this.slashCommands.keys());
  }
}

export interface CommandExecutionResult {
  success: boolean;
  output: string;
  requiresAI?: boolean;
}

export type CommandHandler = (args: string[], options: Record<string, string>) => Promise<CommandExecutionResult>;

export const commandProcessor = new CommandProcessor();
