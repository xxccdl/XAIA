import { AIMessage } from '../types';
export declare class ContextCompressor {
    private model;
    constructor(model?: string);
    setModel(model: string): void;
    /**
     * Get the compression level based on current token usage
     */
    getCompressionLevel(currentTokens: number, maxTokens: number): number;
    /**
     * Smart compress conversation history
     */
    compress(history: AIMessage[], maxTokens: number): AIMessage[];
    /**
     * Level 1: Light compression - keep recent 10 exchanges, summarize middle
     */
    private compressLevel1;
    /**
     * Level 2: Medium compression - keep recent 6 exchanges, structured task list
     */
    private compressLevel2;
    /**
     * Level 3: Heavy compression - keep recent 3 exchanges, minimal summary
     */
    private compressLevel3;
    /**
     * Calculate message importance score
     */
    calculateImportance(message: AIMessage): number;
    /**
     * Extract key information from messages
     */
    private extractKeyInfo;
    /**
     * Create structured task summary
     */
    private createTaskSummary;
    /**
     * Create minimal summary for heavy compression
     */
    private createMinimalSummary;
    /**
     * Truncate a single message to fit token limit
     */
    truncateMessage(message: AIMessage, maxTokens: number): AIMessage;
}
export declare const contextCompressor: ContextCompressor;
//# sourceMappingURL=ContextCompressor.d.ts.map