import { AgentMessage } from "../types/ai-agent";
import { SOLOMON_SYSTEM_PROMPT } from "../utils/agent-personas";
import { aiResponseCache } from "./AIResponseCacheService";
import { generateText } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createXai } from '@ai-sdk/xai';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createGroq } from '@ai-sdk/groq';

// Matches BLXCKCHAT's ByokProviderId
export type AIProvider =
  | 'xai'
  | 'grok'     // alias for xai
  | 'openai'
  | 'anthropic'
  | 'groq'
  | 'gemini'
  | 'kimi'     // OpenAI-compatible endpoint
  | 'openrouter'
  | 'kingdom';

export interface CompletionOptions {
  apiKey: string;
  provider?: AIProvider;
  model?: string;
  abortSignal?: AbortSignal;
  timeoutMs?: number;
}

export class SolomonAIService {
  private defaultModel: string;
  private defaultProvider: AIProvider;

  constructor(model = 'grok-2', provider: AIProvider = 'xai') {
    this.defaultModel = model;
    this.defaultProvider = provider;
  }

  private formatMessages(messages: AgentMessage[]) {
    return messages.map(msg => ({
      role: msg.role === 'system' ? 'system' : msg.role === 'user' ? 'user' : 'assistant',
      content: msg.content
    })) as any[];
  }

  /** Build the correct AI SDK model instance for the given provider */
  private buildModel(provider: AIProvider, apiKey: string, model: string) {
    const p = (provider === 'grok') ? 'xai' : provider;
    switch (p) {
      case 'xai':
        return createXai({ apiKey })(model);
      case 'openai':
        return createOpenAI({ apiKey })(model);
      case 'anthropic':
        return createAnthropic({ apiKey })(model);
      case 'groq':
        return createGroq({ apiKey })(model);
      case 'gemini':
        return createGoogleGenerativeAI({ apiKey })(model);
      case 'kimi':
        return createOpenAI({ apiKey, baseURL: 'https://api.moonshot.cn/v1' })(model);
      case 'openrouter':
        return createOpenAI({ apiKey, baseURL: 'https://openrouter.ai/api/v1' })(model);
      default:
        // Fallback: OpenAI-compatible
        return createOpenAI({ apiKey })(model);
    }
  }

  async getCompletion(messages: AgentMessage[], options: CompletionOptions): Promise<string> {
    const {
      apiKey,
      provider = this.defaultProvider,
      model = this.defaultModel,
      abortSignal,
      timeoutMs = 60_000,
    } = options;
    const cacheContext = `${provider}:${model}`;

    const cachedResponse = aiResponseCache.get(messages, cacheContext);
    if (cachedResponse) {
      aiResponseCache.recordHit();
      return cachedResponse;
    }
    aiResponseCache.recordMiss();

    if (!apiKey) {
      throw new Error("Platform-native AI session unavailable. Please sign in at blxckchat.jexxx.us/chat.");
    }

    try {
      const aiModel = this.buildModel(provider, apiKey, model);
      const signal = abortSignal ?? AbortSignal.timeout(timeoutMs);
      const { text } = await generateText({
        model: aiModel as never,
        messages: this.formatMessages(messages),
        abortSignal: signal,
      });

      aiResponseCache.set(messages, text, undefined, cacheContext);
      return text;
    } catch (error) {
      console.error(`Error calling ${provider} API via Vercel SDK:`, error);
      throw error;
    }
  }

  async getSpecializedCompletion(
    messages: AgentMessage[],
    systemPrompt: string,
    options: CompletionOptions
  ): Promise<string> {
    const systemMessage: AgentMessage = {
      id: 'system-1',
      role: 'system',
      content: systemPrompt,
      timestamp: new Date().toISOString()
    };
    const userAndAssistantMessages = messages.filter(msg => msg.role !== 'system');
    return this.getCompletion([systemMessage, ...userAndAssistantMessages], options);
  }

  async getDatingProfileCompletion(
    messages: AgentMessage[],
    datingProfilePrompt: string,
    options: CompletionOptions
  ): Promise<string> {
    const systemMessage: AgentMessage = {
      id: 'system-dating-1',
      role: 'system',
      content: datingProfilePrompt,
      timestamp: new Date().toISOString()
    };
    const userAndAssistantMessages = messages.filter(msg => msg.role !== 'system');
    return this.getCompletion([systemMessage, ...userAndAssistantMessages], options);
  }
}

export const solomonAIService = new SolomonAIService();
