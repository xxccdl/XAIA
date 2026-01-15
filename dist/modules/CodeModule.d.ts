import { CommandResult } from '../types';
export declare class CodeModule {
    private workingDir;
    constructor(workingDir?: string);
    setWorkingDir(dir: string): void;
    getWorkingDir(): string;
    resolvePath(filePath: string): string;
    createFolder(folderPath: string): Promise<CommandResult>;
    createFile(filePath: string, content: string): Promise<CommandResult>;
    readFile(filePath: string): Promise<CommandResult>;
    /**
     * Edit file with multi-stage fuzzy matching
     */
    editFile(filePath: string, oldContent: string, newContent: string): Promise<CommandResult>;
    /**
     * Find match with trimmed whitespace
     */
    private findTrimmedMatch;
    /**
     * Enhanced: Batch create multiple files at once
     */
    batchCreate(files: Array<{
        path: string;
        content: string;
    }>): Promise<CommandResult>;
    /**
     * Enhanced: Batch edit multiple files at once
     */
    batchEdit(edits: Array<{
        path: string;
        oldContent: string;
        newContent: string;
    }>): Promise<CommandResult>;
    /**
     * Enhanced: Batch delete multiple files
     */
    batchDelete(paths: string[]): Promise<CommandResult>;
    /**
     * Normalize whitespace for comparison
     */
    private normalizeWhitespace;
    /**
     * Find match with normalized whitespace
     */
    private findNormalizedMatch;
    /**
     * Find fuzzy match using similarity scoring
     */
    private findFuzzyMatch;
    /**
     * Calculate string similarity using Levenshtein distance
     */
    private calculateSimilarity;
    /**
     * Find match based on key lines
     */
    private findLineBasedMatch;
    deleteFile(filePath: string): Promise<CommandResult>;
    listFiles(dirPath?: string): Promise<CommandResult>;
    fileExists(filePath: string): Promise<boolean>;
    getFileInfo(filePath: string): Promise<CommandResult>;
}
export declare const codeModule: CodeModule;
//# sourceMappingURL=CodeModule.d.ts.map