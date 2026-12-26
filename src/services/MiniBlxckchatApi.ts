import { AgentMessage } from '../types/ai-agent';
import { blxckchatApiUrl } from '../lib/blxckchat-api-url';
import {
  consumeTextStream,
  parseAgentErrorResponse,
} from '../lib/consume-text-stream';
import type { AIProvider } from './SolomonAIService';

export type MiniNativeProvider = 'grok' | 'venice' | 'abliteration';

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
    cache: 'no-store',
  });
  if (!res.ok) {
    console.warn('[Mini] status probe failed:', res.status);
    return null;
  }
  return res.json();
}

export async function streamViaBlxckchat(
  token: string,
  messages: AgentMessage[],
  systemPrompt: string | undefined,
  onPartial: (text: string) => void,
  mode: 'venus' | 'innocent' = 'venus',
  connectionContactId?: string,
  nativeProvider?: MiniNativeProvider,
): Promise<string> {
  const res = await fetch(blxckchatApiUrl('/api/mini/agent'), {
    method: 'POST',
    headers: authHeaders(token),
    mode: 'cors',
    body: JSON.stringify({
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      systemPrompt,
      mode,
      stream: true,
      connectionContactId: connectionContactId || undefined,
      nativeProvider: nativeProvider || undefined,
    }),
  });

  const contentType = res.headers.get('content-type') ?? '';
  if (!res.ok) {
    await parseAgentErrorResponse(res);
  }

  if (contentType.includes('application/json')) {
    const data = await res.json();
    const text = data.text ?? '';
    onPartial(text);
    return text;
  }

  return consumeTextStream(res, onPartial);
}

/** @deprecated Use streamViaBlxckchat — kept for compatibility */
export async function completeViaBlxckchat(
  token: string,
  messages: AgentMessage[],
  systemPrompt?: string,
  mode: 'venus' | 'innocent' = 'venus',
): Promise<string> {
  return streamViaBlxckchat(token, messages, systemPrompt, () => {}, mode);
}
export interface MiniConnection {
  id: string;
  name: string;
  avatar_url?: string | null;
}

/** The signed-in user's connections for the connection picker. Owner-scoped server-side. */
export async function fetchMiniConnections(token: string): Promise<MiniConnection[]> {
  const res = await fetch(blxckchatApiUrl('/api/connections'), {
    method: 'GET',
    headers: authHeaders(token),
    mode: 'cors',
    cache: 'no-store',
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { connections?: MiniConnection[] };
  return Array.isArray(data.connections) ? data.connections : [];
}
