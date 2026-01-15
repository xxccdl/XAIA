import { TodoItem } from '../types';
export interface ParsedAction {
    type: 'todo_create' | 'todo_update' | 'todo_delete' | 'create_folder' | 'create_file' | 'edit_file' | 'run_command' | 'search_web' | 'read_web' | 'read_file' | 'find_files' | 'grep_files' | 'git_action' | 'sys_info' | 'batch_create' | 'batch_edit' | 'batch_delete';
    content?: string;
    id?: string;
    status?: TodoItem['status'];
    path?: string;
    oldContent?: string;
    newContent?: string;
    command?: string;
    query?: string;
    url?: string;
    confidence?: number;
    pattern?: string;
    startLine?: number;
    endLine?: number;
    gitAction?: 'status' | 'log' | 'diff' | 'branches' | 'commit';
    gitMessage?: string;
    gitLimit?: number;
    staged?: boolean;
    sysInfoType?: 'env' | 'system' | 'tree' | 'disk';
    envKey?: string;
    depth?: number;
    files?: Array<{
        path: string;
        content?: string;
        oldContent?: string;
        newContent?: string;
    }>;
}
export declare class ActionParser {
    /**
     * Parse actions using strict mode first, then loose mode as fallback
     */
    parse(response: string): ParsedAction[];
    /**
     * Strict parsing - exact format matching
     */
    parseStrict(response: string): ParsedAction[];
    /**
     * Loose parsing - handles format variations
     */
    parseLoose(response: string): ParsedAction[];
    /**
     * Parse legacy action formats for backwards compatibility
     */
    private parseLegacyFormats;
    /**
     * Remove duplicate actions based on content
     */
    private deduplicateActions;
    /**
     * Generate unique key for action deduplication
     */
    private getActionKey;
    /**
     * Check if a tag is an action tag
     */
    isActionTag(tag: string): boolean;
    /**
     * Extract display info from action tag for UI
     */
    getToolDisplayInfo(tag: string): string | null;
    /**
     * Validate action before execution
     */
    validateAction(action: ParsedAction): {
        valid: boolean;
        error?: string;
    };
}
export declare const actionParser: ActionParser;
//# sourceMappingURL=ActionParser.d.ts.map