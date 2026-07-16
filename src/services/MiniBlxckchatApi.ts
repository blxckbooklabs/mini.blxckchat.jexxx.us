import { AgentMessage } from '../types/ai-agent';
import { blxckchatApiUrl } from '../lib/blxckchat-api-url';
import type { AIProvider } from './SolomonAIService';

export interface MiniByokStatus {
  authenticated: boolean;
  byokConfigured: boolean;
  activeProvider: AIProvider | null;
  model: string | null;
}

function authHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

export async function fetchMiniStatus(token: string): Promise<MiniByokStatus | null> {
  const res = await fetch(blxckchatApiUrl('/api/mini/status'), {
    method: 'GET',
    headers: authHeaders(token),
    mode: 'cors',
  });
  if (!res.ok) {
    console.warn('[Mini] status probe failed:', res.status);
    return null;
  }
  return res.json();
}

export async function completeViaBlxckchat(
  token: string,
  messages: AgentMessage[],
  systemPrompt?: string,
  mode: 'venus' | 'innocent' = 'venus',
): Promise<string> {
  const res = await fetch(blxckchatApiUrl('/api/mini/agent'), {
    method: 'POST',
    headers: authHeaders(token),
    mode: 'cors',
    body: JSON.stringify({
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      systemPrompt,
      mode,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data.message || data.error || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data.text ?? '';
}