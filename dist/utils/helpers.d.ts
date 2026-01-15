export declare function generateId(): string;
export declare function sleep(ms: number): Promise<void>;
export declare function truncateString(str: string, maxLength: number): string;
export declare function formatBytes(bytes: number): string;
export declare function formatDuration(ms: number): string;
export declare function isValidPath(path: string): boolean;
export declare function sanitizeFilename(filename: string): string;
export declare function parseKeyValue(str: string): Record<string, string>;
export declare function extractCodeBlocks(text: string): {
    language: string;
    code: string;
}[];
export declare function debounce<T extends (...args: unknown[]) => void>(func: T, wait: number): (...args: Parameters<T>) => void;
export declare function getOSShell(): 'bash' | 'powershell' | 'cmd';
//# sourceMappingURL=helpers.d.ts.map