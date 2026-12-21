import { AgentConversation, AgentMessage } from "../types/ai-agent";

export interface PersistedConversation {
  id: string;
  project_id: string;
  title: string;
  messages: any[];
  created_at: string;
  updated_at: string;
}

/**
 * Service for persisting AI agent conversations directly to BLXCKCHAT's database
 * by proxying requests to the BLXCKCHAT API endpoints.
 */
export class ConversationPersistenceService {
  private apiBase = 'https://blxckchat.jexxx.us';
  private projectEnsureLocks = new Map<string, Promise<string | null>>();

  // Map Mini message to BLXCKCHAT message
  private mapToBlxckchatMessages(messages: AgentMessage[]) {
    return messages.map(msg => ({
      id: msg.id,
      text: msg.content,
      sender: msg.role === 'user' ? 'user' : 'other',
      timestamp: msg.timestamp
    }));
  }

  // Map BLXCKCHAT message to Mini message
  private mapFromBlxckchatMessages(messages: any[]): AgentMessage[] {
    return (messages || []).map(msg => ({
      id: msg.id,
      content: msg.text || '',
      role: msg.sender === 'user' ? 'user' : 'assistant',
      timestamp: msg.timestamp || new Date().toISOString()
    }));
  }

  /**
   * Helper to find or create a project for a specific Divinity agent in BLXCKCHAT.
   * Deduplicates concurrent lookups/creates per agent name via an in-flight promise lock.
   */
  private async getOrCreateProjectForAgent(agentName: string, token: string): Promise<string | null> {
    const lockKey = agentName.trim().toLowerCase();
    const inFlight = this.projectEnsureLocks.get(lockKey);
    if (inFlight) return inFlight;

    const promise = this.getOrCreateProjectForAgentImpl(agentName, token);
    this.projectEnsureLocks.set(lockKey, promise);
    try {
      return await promise;
    } finally {
      this.projectEnsureLocks.delete(lockKey);
    }
  }

  private async getOrCreateProjectForAgentImpl(agentName: string, token: string): Promise<string | null> {
    try {
      const res = await fetch(`${this.apiBase}/api/projects`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) return null;
      
      const projects = await res.json();
      if (!Array.isArray(projects)) return null;

      // Look for a project named after the agent
      const existingProject = projects.find(p => p.title.toLowerCase() === agentName.toLowerCase());
      if (existingProject) {
        return existingProject.id;
      }

      // Create a new project for this Divinity agent if not found
      const createRes = await fetch(`${this.apiBase}/api/projects`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          title: agentName,
          custom_instructions: `Conversations with ${agentName} via BLXCKCHAT Mini.`
        })
      });
      
      if (!createRes.ok) return null;
      const newProj = await createRes.json();
      return newProj.id || null;
    } catch (e) {
      console.error('[Persistence] Error getting/creating agent project:', e);
      return null;
    }
  }

  /**
   * Save a conversation to the proper Divinity project in BLXCKCHAT
   */
  async saveConversation(conversation: AgentConversation, userId: string, agentName: string, token: string): Promise<boolean> {
    try {
      if (!conversation || !conversation.id || !token) return false;

      const projectId = await this.getOrCreateProjectForAgent(agentName, token);
      if (!projectId) {
        console.error('[Persistence] Could not get/create project for agent:', agentName);
        return false;
      }

      // Check if chat already exists in BLXCKCHAT
      const chatsRes = await fetch(`${this.apiBase}/api/chats?projectId=${encodeURIComponent(projectId)}`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      let chatExists = false;
      if (chatsRes.ok) {
        const chats = await chatsRes.json();
        if (Array.isArray(chats)) {
          chatExists = chats.some(c => c.id === conversation.id);
        }
      }

      const payload = {
        id: conversation.id,
        projectId,
        title: conversation.title,
        messages: this.mapToBlxckchatMessages(conversation.messages)
      };

      let res;
      if (chatExists) {
        // Update existing chat
        res = await fetch(`${this.apiBase}/api/chats`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });
      } else {
        // Create new chat under the project
        res = await fetch(`${this.apiBase}/api/chats`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });
      }

      return res.ok;
    } catch (error) {
      console.error('[Persistence] Failed to save conversation:', error);
      return false;
    }
  }

  /**
   * Get all conversations for a specific user across all agent projects in BLXCKCHAT
   */
  async getUserConversations(userId: string, token: string): Promise<AgentConversation[]> {
    try {
      if (!token) return [];

      const res = await fetch(`${this.apiBase}/api/projects`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) return [];

      const projects = await res.json();
      if (!Array.isArray(projects)) return [];

      const conversationList: AgentConversation[] = [];

      // Collect all chats from all projects
      for (const project of projects) {
        const chats = project.chats || [];
        for (const chat of chats) {
          conversationList.push({
            id: chat.id,
            title: chat.title || 'New Chat',
            messages: this.mapFromBlxckchatMessages(chat.messages),
            createdAt: chat.created_at || chat.createdAt || new Date().toISOString(),
            updatedAt: chat.updated_at || chat.updatedAt || new Date().toISOString()
          });
        }
      }

      // Sort by updatedAt descending
      return conversationList.sort((a, b) => {
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
    } catch (error) {
      console.error('[Persistence] Failed to get user conversations:', error);
      return [];
    }
  }

  /**
   * Delete a conversation from BLXCKCHAT
   */
  async deleteConversation(conversationId: string, token: string): Promise<void> {
    try {
      if (!token) return;
      const res = await fetch(`${this.apiBase}/api/chats?id=${encodeURIComponent(conversationId)}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        throw new Error(`Failed to delete conversation: ${res.statusText}`);
      }
    } catch (error) {
      console.error('[Persistence] Failed to delete conversation:', error);
      throw error;
    }
  }

  /**
   * Update chat title directly in BLXCKCHAT (used during inline renames)
   */
  async renameConversation(conversationId: string, newTitle: string, token: string): Promise<void> {
    try {
      if (!token) return;
      const res = await fetch(`${this.apiBase}/api/chats`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          id: conversationId,
          title: newTitle
        })
      });
      if (!res.ok) {
        throw new Error(`Failed to rename conversation: ${res.statusText}`);
      }
    } catch (error) {
      console.error('[Persistence] Failed to rename conversation:', error);
      throw error;
    }
  }

  // Fallbacks for type definitions and other compatibility requirements
  async updateMessage(): Promise<void> {}
  async getConversationStats(): Promise<{
    totalConversations: number;
    totalMessages: number;
    averageMessagesPerConversation: number;
    mostActiveAgent: { agentId: string; messageCount: number } | null;
  }> {
    return {
      totalConversations: 0,
      totalMessages: 0,
      averageMessagesPerConversation: 0,
      mostActiveAgent: null,
    };
  }
}

export const conversationPersistenceService = new ConversationPersistenceService();
