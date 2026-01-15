"use strict";
// ============================================
// AI Model Adapter Interface and Implementations
// ============================================
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AI_MODELS = exports.OpenAICompatibleAdapter = void 0;
exports.createAIAdapter = createAIAdapter;
const openai_1 = __importDefault(require("openai"));
const logger_1 = require("../utils/logger");
class OpenAICompatibleAdapter {
    client = null;
    config = null;
    async initialize(config) {
        this.config = config;
        this.client = new openai_1.default({
            apiKey: config.apiKey,
            baseURL: config.baseUrl,
        });
        logger_1.logger.info(`AI Adapter initialized: ${config.name} (${config.model})`);
    }
    async chat(messages) {
        if (!this.client || !this.config) {
            throw new Error('AI Adapter not initialized');
        }
        try {
            const response = await this.client.chat.completions.create({
                model: this.config.model,
                messages: messages.map(m => ({
                    role: m.role,
                    content: m.content,
                })),
                max_tokens: this.config.maxTokens,
                temperature: this.config.temperature,
            });
            return {
                content: response.choices[0]?.message?.content || '',
                usage: response.usage ? {
                    promptTokens: response.usage.prompt_tokens,
                    completionTokens: response.usage.completion_tokens,
                    totalTokens: response.usage.total_tokens,
                } : undefined,
            };
        }
        catch (error) {
            logger_1.logger.error('AI chat error:', error);
            throw error;
        }
    }
    async streamChat(messages, onChunk, onReasoning) {
        if (!this.client || !this.config) {
            throw new Error('AI Adapter not initialized');
        }
        try {
            const stream = await this.client.chat.completions.create({
                model: this.config.model,
                messages: messages.map(m => ({
                    role: m.role,
                    content: m.content,
                })),
                max_tokens: this.config.maxTokens || 16000,
                temperature: this.config.temperature,
                stream: true,
            });
            let fullContent = '';
            let fullReasoningContent = '';
            let usage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
            for await (const chunk of stream) {
                const delta = chunk.choices[0]?.delta;
                const content = delta?.content || '';
                const reasoning = delta?.reasoning_content || '';
                const promises = [];
                if (reasoning && onReasoning) {
                    fullReasoningContent += reasoning;
                    promises.push(onReasoning(reasoning));
                }
                if (content) {
                    fullContent += content;
                    promises.push(Promise.resolve(onChunk(content)));
                }
                await Promise.all(promises);
            }
            return {
                content: fullContent,
                reasoning: fullReasoningContent || undefined,
                usage
            };
        }
        catch (error) {
            logger_1.logger.error('AI stream chat error:', error);
            throw error;
        }
    }
}
exports.OpenAICompatibleAdapter = OpenAICompatibleAdapter;
// Pre-configured adapters for popular models
exports.AI_MODELS = {
    deepseek: {
        name: 'deepseek',
        baseUrl: 'https://api.deepseek.com',
        model: 'deepseek-chat',
    },
    'deepseek-r1': {
        name: 'DeepSeek R1 (Reasoning)',
        baseUrl: 'https://api.deepseek.com',
        model: 'deepseek-reasoner',
    },
    'kimi-for-coding': {
        name: 'kimi-for-coding',
        baseUrl: 'https://api.moonshot.cn/v1',
        model: 'moonshot-v1-8k',
    },
    openai: {
        name: 'openai',
        baseUrl: 'https://api.openai.com/v1',
        model: 'gpt-4-turbo-preview',
    },
    'openai-gpt35': {
        name: 'openai-gpt35',
        baseUrl: 'https://api.openai.com/v1',
        model: 'gpt-3.5-turbo',
    },
    claude: {
        name: 'claude',
        baseUrl: 'https://api.anthropic.com/v1',
        model: 'claude-3-opus-20240229',
    },
};
function createAIAdapter() {
    return new OpenAICompatibleAdapter();
}
//# sourceMappingURL=AIAdapter.js.map