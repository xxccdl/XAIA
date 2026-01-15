import { ParsedAction } from './ActionParser';
import { AIMessage, AIResponse, AIModelConfig } from '../types';
export declare class AIAgent {
    private adapter;
    private conversationHistory;
    private initialized;
    private maxTokens;
    private compressionThreshold;
    private currentModel;
    private parser;
    private contextAdded;
    constructor();
    initialize(config: AIModelConfig): Promise<void>;
    private estimateTokens;
    private getTotalTokens;
    private compressHistory;
    chat(userMessage: string): Promise<AIResponse>;
    streamChat(userMessage: string, onChunk: (chunk: string) => void | Promise<void>, onReasoning?: (reasoning: string) => Promise<void>): Promise<AIResponse>;
    parseActions(response: string): ParsedAction[];
    clearHistory(): void;
    getHistory(): AIMessage[];
    addContext(context: string): void;
}
//# sourceMappingURL=AIAgent.d.ts.map