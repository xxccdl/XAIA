export interface ToolResult {
    success: boolean;
    data?: unknown;
    output?: string;
    error?: string;
}
export interface FileSearchResult {
    path: string;
    name: string;
    size: number;
    modified: Date;
    isDirectory: boolean;
}
export interface GrepResult {
    file: string;
    line: number;
    content: string;
    matchStart: number;
    matchEnd: number;
}
export interface GitStatus {
    branch: string;
    ahead: number;
    behind: number;
    staged: string[];
    modified: string[];
    deleted: string[];
    untracked: string[];
    conflicted: string[];
}
export interface GitLogEntry {
    hash: string;
    date: string;
    message: string;
    author: string;
}
export interface SystemInfo {
    platform: string;
    arch: string;
    nodeVersion: string;
    cpuCount: number;
    totalMemory: string;
    freeMemory: string;
    uptime: string;
    hostname: string;
    username: string;
    homeDir: string;
    cwd: string;
    shell: string;
}
export declare class ToolModule {
    private workingDir;
    private git;
    constructor();
    setWorkingDir(dir: string): void;
    /**
     * Read file content with optional line range
     */
    readFile(filePath: string, options?: {
        startLine?: number;
        endLine?: number;
        encoding?: BufferEncoding;
    }): Promise<ToolResult>;
    private readLargeFile;
    /**
     * Search for files using glob patterns
     */
    searchFiles(pattern: string, options?: {
        maxResults?: number;
        ignore?: string[];
    }): Promise<ToolResult>;
    /**
     * Search for content within files (grep-like)
     */
    grepFiles(searchPattern: string, filePattern?: string, options?: {
        caseSensitive?: boolean;
        maxResults?: number;
        contextLines?: number;
    }): Promise<ToolResult>;
    /**
     * Get file/directory tree structure
     */
    getTree(dirPath?: string, options?: {
        maxDepth?: number;
        maxFiles?: number;
    }): Promise<ToolResult>;
    /**
     * Get git repository status
     */
    gitStatus(): Promise<ToolResult>;
    /**
     * Get git log
     */
    gitLog(options?: {
        maxCount?: number;
    }): Promise<ToolResult>;
    /**
     * Get git diff
     */
    gitDiff(options?: {
        staged?: boolean;
        file?: string;
    }): Promise<ToolResult>;
    /**
     * Get git branches
     */
    gitBranches(): Promise<ToolResult>;
    /**
     * Get system information
     */
    getSystemInfo(): ToolResult;
    /**
     * Get environment variables (filtered for safety)
     */
    getEnvVars(filter?: string): ToolResult;
    /**
     * Get disk usage information
     */
    getDiskUsage(targetPath?: string): Promise<ToolResult>;
    private resolvePath;
    private formatSize;
    private formatUptime;
    private formatKey;
    private isSensitiveKey;
}
export declare const toolModule: ToolModule;
//# sourceMappingURL=ToolModule.d.ts.map