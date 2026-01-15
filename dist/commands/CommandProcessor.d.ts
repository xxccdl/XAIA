import { ParsedCommand } from '../types';
export declare class CommandProcessor {
    private slashCommands;
    constructor();
    private registerDefaultCommands;
    registerCommand(name: string, handler: CommandHandler): void;
    parse(input: string): ParsedCommand;
    private parseSlashCommand;
    private parseNaturalLanguage;
    execute(parsed: ParsedCommand): Promise<CommandExecutionResult>;
    getCommands(): string[];
}
export interface CommandExecutionResult {
    success: boolean;
    output: string;
    requiresAI?: boolean;
}
export type CommandHandler = (args: string[], options: Record<string, string>) => Promise<CommandExecutionResult>;
export declare const commandProcessor: CommandProcessor;
//# sourceMappingURL=CommandProcessor.d.ts.map