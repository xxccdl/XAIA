export interface AIModelConfig {
    name: string;
    apiKey: string;
    baseUrl: string;
    model: string;
    maxTokens?: number;
    temperature?: number;
}
export interface PluginConfig {
    name: string;
    enabled: boolean;
    config: Record<string, unknown>;
}
export interface XAIAConfig {
    aiModel: AIModelConfig;
    plugins: PluginConfig[];
    workingDirectory: string;
    shell: 'bash' | 'powershell' | 'cmd';
    theme: 'dark' | 'light';
}
export interface TodoItem {
    id: string;
    content: string;
    status: 'waiting' | 'working' | 'done';
    createdAt: Date;
    updatedAt: Date;
}
export interface WorkflowState {
    currentTask: string;
    status: 'idle' | 'thinking' | 'executing' | 'waiting' | 'error';
    todos: TodoItem[];
    history: HistoryEntry[];
}
export interface HistoryEntry {
    timestamp: Date;
    type: 'command' | 'response' | 'action' | 'error';
    content: string;
}
export interface CommandResult {
    success: boolean;
    output?: string;
    error?: string;
}
export interface AIMessage {
    role: 'system' | 'user' | 'assistant';
    content: string;
}
export interface AIResponse {
    content: string;
    reasoning?: string;
    usage?: {
        promptTokens: number;
        completionTokens: number;
        totalTokens: number;
    };
}
export interface Plugin {
    name: string;
    version: string;
    description: string;
    initialize(config: Record<string, unknown>): Promise<void>;
    execute(action: string, params: Record<string, unknown>): Promise<unknown>;
    destroy(): Promise<void>;
}
export interface FileOperation {
    type: 'create' | 'read' | 'update' | 'delete';
    path: string;
    content?: string;
}
export interface ShellCommand {
    command: string;
    cwd?: string;
    env?: Record<string, string>;
    timeout?: number;
}
export interface ShellResult {
    stdout: string;
    stderr: string;
    exitCode: number;
    success: boolean;
}
export interface WebSearchResult {
    title: string;
    url: string;
    snippet: string;
}
export interface WebPageContent {
    url: string;
    title: string;
    content: string;
    links: string[];
}
export type StatusDisplayType = 'creating_todos' | 'thinking' | 'creating_folder' | 'creating_file' | 'editing_file' | 'searching_web' | 'reading_web' | 'executing_command' | 'done' | 'error' | 'idle' | 'trust' | 'reading_file' | 'finding_files' | 'grep_content' | 'git_operation' | 'system_info';
export interface StatusUpdate {
    type: StatusDisplayType;
    message?: string;
    progress?: number;
    success?: boolean;
}
export interface ParsedCommand {
    type: 'natural' | 'slash';
    command: string;
    args: string[];
    options: Record<string, string>;
}
//# sourceMappingURL=index.d.ts.map