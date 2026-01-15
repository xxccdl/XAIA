// ============================================
// AI Model Adapter Interface and Implementations
// ============================================

import OpenAI from 'openai';
import { AIModelConfig, AIMessage, AIResponse } from '../types';
import { logger } from '../utils/logger';

export interface AIAdapter {
  initialize(config: AIModelConfig): Promise<void>;
  chat(messages: AIMessage[]): Promise<AIResponse>;
  streamChat(messages: AIMessage[], onChunk: (chunk: string) => void | Promise<void>, onReasoning?: (reasoning: string) => Promise<void>): Promise<AIResponse>;
}

export class OpenAICompatibleAdapter implements AIAdapter {
  private client: OpenAI | null = null;
  private config: AIModelConfig | null = null;

  async initialize(config: AIModelConfig): Promise<void> {
    this.config = config;
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseUrl,
    });
    logger.info(`AI Adapter initialized: ${config.name} (${config.model})`);
  }

  async chat(messages: AIMessage[]): Promise<AIResponse> {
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
    } catch (error) {
      logger.error('AI chat error:', error);
      throw error;
    }
  }

  async streamChat(messages: AIMessage[], onChunk: (chunk: string) => void | Promise<void>, onReasoning?: (reasoning: string) => Promise<void>): Promise<AIResponse> {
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
        const delta = chunk.choices[0]?.delta as any;
        const content = delta?.content || '';
        const reasoning = delta?.reasoning_content || '';
        
        const promises: Promise<void>[] = [];
        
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
    } catch (error) {
      logger.error('AI stream chat error:', error);
      throw error;
    }
  }
}

// Pre-configured adapters for popular models
export const AI_MODELS: Record<string, Partial<AIModelConfig>> = {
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

export function createAIAdapter(): AIAdapter {
  return new OpenAICompatibleAdapter();
}
