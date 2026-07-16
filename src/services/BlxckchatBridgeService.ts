import { AgentConversation, AgentMessage } from '../types/ai-agent';
import { blxckchatApiUrl } from '../lib/blxckchat-api-url';
import { pickCanonicalDivinityProject } from '../lib/divinity-projects';

type BlxckchatMessage = {
  id: string;
  text?: string;
  content?: string;
  sender?: 'user' | 'other';
  role?: 'user' | 'assistant';
  timestamp?: string | Date;
};

type BlxckchatChat = {
  id: string;
  project_id: string;
  title: string;
  messages: BlxckchatMessage[];
  created_at?: string;
  updated_at?: string;
};

type BlxckchatProject = {
  id: string;
  title: string;
  custom_instructions?: string;
  chats?: BlxckchatChat[];
};

function authHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

function toAgentMessages(messages: BlxckchatMessage[]): AgentMessage[] {
  return (messages ?? []).map((m) => {
    const content = m.text ?? m.content ?? '';
    const role =
      m.role ?? (m.sender === 'user' ? 'user' : 'assistant');
    const ts = m.timestamp
      ? new Date(m.timestamp).toISOString()
      : new Date().toISOString();
    return {
      id: m.id,
      content,
      role: role === 'user' ? 'user' : 'assistant',
      timestamp: ts,
    };
  });
}

function toBlxckchatMessages(messages: AgentMessage[]): BlxckchatMessage[] {
  return messages.map((m) => ({
    id: m.id,
    text: m.content,
    sender: m.role === 'user' ? 'user' : 'other',
    timestamp: m.timestamp,
  }));
}

/** Most recently updated first (matches full BLXCKCHAT chat sidebar order). */
export function sortConversationsByRecent(
  convos: AgentConversation[],
): AgentConversation[] {
  return [...convos].sort((a, b) => {
    const db = new Date(b.updatedAt ?? b.createdAt ?? 0).getTime();
    const da = new Date(a.updatedAt ?? a.createdAt ?? 0).getTime();
    return db - da;
  });
}

function chatToConversation(chat: BlxckchatChat, projectId: string, agentId: string): AgentConversation {
  return {
    id: chat.id,
    title: chat.title,
    messages: toAgentMessages(chat.messages),
    createdAt: chat.created_at ?? new Date().toISOString(),
    updatedAt: chat.updated_at ?? new Date().toISOString(),
    blxckchatProjectId: projectId,
    blxckchatChatId: chat.id,
    agentId,
  };
}

export class BlxckchatBridgeService {
  private projectEnsureLocks = new Map<string, Promise<BlxckchatProject | null>>();

  async fetchProjects(token: string): Promise<BlxckchatProject[]> {
    const res = await fetch(blxckchatApiUrl('/api/projects'), {
      headers: authHeaders(token),
      mode: 'cors',
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('[Mini] fetchProjects failed:', res.status, detail);
      return [];
    }
    return res.json();
  }

  findAgentProject(
    projects: BlxckchatProject[],
    agentName: string,
  ): BlxckchatProject | undefined {
    return pickCanonicalDivinityProject(projects, agentName);
  }

  async ensureAgentProject(
    token: string,
    agentName: string,
    customInstructions = '',
  ): Promise<BlxckchatProject | null> {
    const lockKey = agentName.trim().toLowerCase();
    const inFlight = this.projectEnsureLocks.get(lockKey);
    if (inFlight) return inFlight;

    const promise = this.ensureAgentProjectImpl(token, agentName, customInstructions);
    this.projectEnsureLocks.set(lockKey, promise);
    try {
      return await promise;
    } finally {
      this.projectEnsureLocks.delete(lockKey);
    }
  }

  private async ensureAgentProjectImpl(
    token: string,
    agentName: string,
    customInstructions = '',
  ): Promise<BlxckchatProject | null> {
    const projects = await this.fetchProjects(token);
    const existing = this.findAgentProject(projects, agentName);
    if (existing) return existing;

    const res = await fetch(blxckchatApiUrl('/api/projects'), {
      method: 'POST',
      headers: authHeaders(token),
      mode: 'cors',
      body: JSON.stringify({ title: agentName, custom_instructions: customInstructions }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('[Mini] createProject failed:', res.status, detail);
      return null;
    }
    return res.json();
  }

  async loadConversationsForAgent(
    token: string,
    agentName: string,
    agentId: string,
    _systemPrompt = '',
  ): Promise<AgentConversation[]> {
    const projects = await this.fetchProjects(token);
    const project = this.findAgentProject(projects, agentName);
    if (!project) return [];

    let chats = project.chats;
    if (!chats) {
      const res = await fetch(
        blxckchatApiUrl(`/api/chats?projectId=${encodeURIComponent(project.id)}`),
        { headers: authHeaders(token), mode: 'cors' },
      );
      if (!res.ok) return [];
      chats = await res.json();
    }

    const conversations = (chats ?? []).map((c) =>
      chatToConversation(c, project.id, agentId),
    );
    return sortConversationsByRecent(conversations);
  }

  async createChat(
    token: string,
    projectId: string,
    title: string,
    messages: AgentMessage[],
    agentId: string,
  ): Promise<AgentConversation | null> {
    const res = await fetch(blxckchatApiUrl('/api/chats'), {
      method: 'POST',
      headers: authHeaders(token),
      mode: 'cors',
      body: JSON.stringify({
        projectId,
        title,
        messages: toBlxckchatMessages(messages),
      }),
    });
    if (!res.ok) {
      console.error('[Mini] createChat failed:', res.status);
      return null;
    }
    const chat: BlxckchatChat = await res.json();
    return chatToConversation(chat, projectId, agentId);
  }

  async syncConversation(
    token: string,
    conversation: AgentConversation,
  ): Promise<void> {
    if (!conversation.blxckchatChatId) return;
    const res = await fetch(blxckchatApiUrl('/api/chats'), {
      method: 'PUT',
      headers: authHeaders(token),
      mode: 'cors',
      body: JSON.stringify({
        id: conversation.blxckchatChatId,
        title: conversation.title,
        messages: toBlxckchatMessages(conversation.messages),
      }),
    });
    if (!res.ok) {
      console.error('[Mini] syncConversation failed:', res.status);
    }
  }

  async renameChat(token: string, chatId: string, title: string): Promise<boolean> {
    const res = await fetch(blxckchatApiUrl('/api/chats'), {
      method: 'PUT',
      headers: authHeaders(token),
      mode: 'cors',
      body: JSON.stringify({ id: chatId, title }),
    });
    return res.ok;
  }

  async deleteChat(token: string, chatId: string): Promise<boolean> {
    const res = await fetch(blxckchatApiUrl(`/api/chats?id=${encodeURIComponent(chatId)}`), {
      method: 'DELETE',
      headers: authHeaders(token),
      mode: 'cors',
    });
    return res.ok;
  }
}

export const blxckchatBridge = new BlxckchatBridgeService();