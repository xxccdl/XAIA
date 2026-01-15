import { AIMessage } from '../types';
export declare class TokenCounter {
    private static fallbackRatio;
    /**
     * Count tokens in a text string
     */
    static count(text: string, model?: string): number;
    /**
     * Count tokens for a chat message array
     * Accounts for message formatting overhead
     */
    static countMessages(messages: AIMessage[], model?: string): number;
    /**
     * Check if messages are within a token limit
     */
    static isWithinLimit(messages: AIMessage[], limit: number, model?: string): boolean;
    /**
     * Get remaining tokens available
     */
    static getRemainingTokens(messages: AIMessage[], maxTokens: number, model?: string): number;
    /**
     * Estimate tokens using character ratio (fallback)
     */
    static estimateFallback(text: string): number;
    /**
     * Estimate message tokens using fallback method
     */
    private static estimateMessagesFallback;
    /**
     * Truncate text to fit within token limit
     */
    static truncateToLimit(text: string, maxTokens: number, model?: string): string;
    /**
     * Split text into chunks of approximately maxTokens each
     */
    static splitIntoChunks(text: string, maxTokensPerChunk: number, model?: string): string[];
    /**
     * Get model's max context window size
     */
    static getModelMaxTokens(model: string): number;
}
export declare const tokenCounter: TokenCounter;
//# sourceMappingURL=TokenCounter.d.ts.map