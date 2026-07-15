import { AgentMessage } from "../types/ai-agent";
import { SOLOMON_SYSTEM_PROMPT } from "../utils/agent-personas";
import { aiResponseCache } from "./AIResponseCacheService";
import { generateText, tool } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';
import { z } from 'zod';

export type AIProvider = "xai" | "groq";

export class SolomonAIService {
  private model: string;
  private provider: AIProvider;

  constructor(model = 'grok-beta', provider: AIProvider = 'xai') {
    this.model = model;
    this.provider = provider;
  }

  private formatMessages(messages: AgentMessage[]) {
    return messages.map(msg => ({
      role: msg.role === 'system' ? 'system' : msg.role === 'user' ? 'user' : 'assistant',
      content: msg.content
    })) as any[];
  }

  async getCompletion(messages: AgentMessage[], apiKey: string): Promise<string> {
    const cachedResponse = aiResponseCache.get(messages);
    if (cachedResponse) {
      aiResponseCache.recordHit();
      return cachedResponse;
    }
    aiResponseCache.recordMiss();

    if (!apiKey) {
      throw new Error("No API key provided. Please set up your BYOK key in BLXCKCHAT.");
    }

    try {
      const xai = createOpenAI({
        baseURL: 'https://api.x.ai/v1',
        apiKey: apiKey,
      });

      const { text } = await generateText({
        model: xai(this.model),
        messages: this.formatMessages(messages),
      });

      aiResponseCache.set(messages, text);
      return text;
    } catch (error) {
      console.error(`Error calling xAI API via Vercel SDK:`, error);
      throw error;
    }
  }

  async getSpecializedCompletion(
    messages: AgentMessage[],
    systemPrompt: string,
    apiKey: string
  ): Promise<string> {
    const systemMessage: AgentMessage = {
      id: 'system-1',
      role: 'system',
      content: systemPrompt,
      timestamp: new Date().toISOString()
    };
    const userAndAssistantMessages = messages.filter(msg => msg.role !== 'system');
    return this.getCompletion([systemMessage, ...userAndAssistantMessages], apiKey);
  }

  async getDatingProfileCompletion(
    messages: AgentMessage[],
    datingProfilePrompt: string,
    apiKey: string
  ): Promise<string> {
    const systemMessage: AgentMessage = {
      id: 'system-dating-1',
      role: 'system',
      content: datingProfilePrompt,
      timestamp: new Date().toISOString()
    };
    const userAndAssistantMessages = messages.filter(msg => msg.role !== 'system');
    return this.getCompletion([systemMessage, ...userAndAssistantMessages], apiKey);
  }
}

export const solomonAIService = new SolomonAIService();
