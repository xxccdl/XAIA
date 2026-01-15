import { AIModelConfig, AIMessage, AIResponse } from '../types';
export interface AIAdapter {
    initialize(config: AIModelConfig): Promise<void>;
    chat(messages: AIMessage[]): Promise<AIResponse>;
    streamChat(messages: AIMessage[], onChunk: (chunk: string) => void | Promise<void>, onReasoning?: (reasoning: string) => Promise<void>): Promise<AIResponse>;
}
export declare class OpenAICompatibleAdapter implements AIAdapter {
    private client;
    private config;
    initialize(config: AIModelConfig): Promise<void>;
    chat(messages: AIMessage[]): Promise<AIResponse>;
    streamChat(messages: AIMessage[], onChunk: (chunk: string) => void | Promise<void>, onReasoning?: (reasoning: string) => Promise<void>): Promise<AIResponse>;
}
export declare const AI_MODELS: Record<string, Partial<AIModelConfig>>;
export declare function createAIAdapter(): AIAdapter;
//# sourceMappingURL=AIAdapter.d.ts.map