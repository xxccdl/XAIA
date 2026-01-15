"use strict";
// ============================================
// Token Counter - Accurate token counting system
// ============================================
Object.defineProperty(exports, "__esModule", { value: true });
exports.tokenCounter = exports.TokenCounter = void 0;
const gpt_tokenizer_1 = require("gpt-tokenizer");
const logger_1 = require("./logger");
// Model to encoder mapping
const MODEL_ENCODINGS = {
    // OpenAI models
    'gpt-4': 'cl100k_base',
    'gpt-4-turbo': 'cl100k_base',
    'gpt-4-turbo-preview': 'cl100k_base',
    'gpt-4o': 'o200k_base',
    'gpt-3.5-turbo': 'cl100k_base',
    // DeepSeek models (similar to GPT-4)
    'deepseek-chat': 'cl100k_base',
    'deepseek-coder': 'cl100k_base',
    'deepseek-reasoner': 'cl100k_base',
    // Moonshot/Kimi models
    'moonshot-v1-8k': 'cl100k_base',
    'moonshot-v1-32k': 'cl100k_base',
    'moonshot-v1-128k': 'cl100k_base',
    // Claude models (approximation)
    'claude-3-opus-20240229': 'cl100k_base',
    'claude-3-sonnet-20240229': 'cl100k_base',
    'claude-3-haiku-20240307': 'cl100k_base',
};
// Token overhead per message (role + content separators)
const MESSAGE_OVERHEAD = 4;
// Token overhead for assistant response priming
const RESPONSE_OVERHEAD = 3;
class TokenCounter {
    static fallbackRatio = 4; // chars per token fallback
    /**
     * Count tokens in a text string
     */
    static count(text, model) {
        try {
            const tokens = (0, gpt_tokenizer_1.encode)(text);
            return tokens.length;
        }
        catch (error) {
            // Fallback to estimation
            logger_1.logger.debug('Token encoding failed, using fallback estimation');
            return this.estimateFallback(text);
        }
    }
    /**
     * Count tokens for a chat message array
     * Accounts for message formatting overhead
     */
    static countMessages(messages, model) {
        try {
            let totalTokens = 0;
            for (const message of messages) {
                // Count role tokens (approximately 1-2 tokens)
                totalTokens += MESSAGE_OVERHEAD;
                // Count content tokens
                totalTokens += this.count(message.content, model);
            }
            // Add response priming overhead
            totalTokens += RESPONSE_OVERHEAD;
            return totalTokens;
        }
        catch (error) {
            logger_1.logger.debug('Message token counting failed, using fallback');
            return this.estimateMessagesFallback(messages);
        }
    }
    /**
     * Check if messages are within a token limit
     */
    static isWithinLimit(messages, limit, model) {
        const count = this.countMessages(messages, model);
        return count <= limit;
    }
    /**
     * Get remaining tokens available
     */
    static getRemainingTokens(messages, maxTokens, model) {
        const used = this.countMessages(messages, model);
        return Math.max(0, maxTokens - used);
    }
    /**
     * Estimate tokens using character ratio (fallback)
     */
    static estimateFallback(text) {
        // Chinese characters typically use more tokens
        const chineseCount = (text.match(/[\u4e00-\u9fff]/g) || []).length;
        const otherCount = text.length - chineseCount;
        // Chinese: ~1.5 chars per token, English: ~4 chars per token
        const chineseTokens = Math.ceil(chineseCount / 1.5);
        const otherTokens = Math.ceil(otherCount / this.fallbackRatio);
        return chineseTokens + otherTokens;
    }
    /**
     * Estimate message tokens using fallback method
     */
    static estimateMessagesFallback(messages) {
        let total = 0;
        for (const msg of messages) {
            total += MESSAGE_OVERHEAD;
            total += this.estimateFallback(msg.content);
        }
        return total + RESPONSE_OVERHEAD;
    }
    /**
     * Truncate text to fit within token limit
     */
    static truncateToLimit(text, maxTokens, model) {
        const currentTokens = this.count(text, model);
        if (currentTokens <= maxTokens) {
            return text;
        }
        // Binary search for the right truncation point
        let low = 0;
        let high = text.length;
        let result = '';
        while (low < high) {
            const mid = Math.floor((low + high + 1) / 2);
            const truncated = text.substring(0, mid);
            const tokens = this.count(truncated, model);
            if (tokens <= maxTokens) {
                result = truncated;
                low = mid;
            }
            else {
                high = mid - 1;
            }
        }
        return result + '... (truncated)';
    }
    /**
     * Split text into chunks of approximately maxTokens each
     */
    static splitIntoChunks(text, maxTokensPerChunk, model) {
        const chunks = [];
        const lines = text.split('\n');
        let currentChunk = '';
        let currentTokens = 0;
        for (const line of lines) {
            const lineTokens = this.count(line + '\n', model);
            if (currentTokens + lineTokens > maxTokensPerChunk && currentChunk) {
                chunks.push(currentChunk.trim());
                currentChunk = '';
                currentTokens = 0;
            }
            currentChunk += line + '\n';
            currentTokens += lineTokens;
        }
        if (currentChunk.trim()) {
            chunks.push(currentChunk.trim());
        }
        return chunks;
    }
    /**
     * Get model's max context window size
     */
    static getModelMaxTokens(model) {
        const modelLimits = {
            'gpt-4': 8192,
            'gpt-4-turbo': 128000,
            'gpt-4-turbo-preview': 128000,
            'gpt-4o': 128000,
            'gpt-3.5-turbo': 16385,
            'deepseek-chat': 128000,
            'deepseek-coder': 128000,
            'deepseek-reasoner': 64000,
            'moonshot-v1-8k': 8000,
            'moonshot-v1-32k': 32000,
            'moonshot-v1-128k': 128000,
            'claude-3-opus-20240229': 200000,
            'claude-3-sonnet-20240229': 200000,
            'claude-3-haiku-20240307': 200000,
        };
        return modelLimits[model] || 120000; // Default conservative estimate
    }
}
exports.TokenCounter = TokenCounter;
exports.tokenCounter = new TokenCounter();
//# sourceMappingURL=TokenCounter.js.map