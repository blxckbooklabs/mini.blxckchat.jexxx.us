import { AgentConversation, AgentMessage } from "../types/ai-agent";
import { supabase, storeEmbedding, searchSimilarContent } from "../lib/supabase";

// Interface for persisted conversation data
export interface PersistedConversation {
  user_id: string;
  agent_id: string;
  conversation_id: string; // This matches the id in AgentConversation
  title: string;
  messages: AgentMessage[];
  created_at?: string;
  updated_at?: string;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Service for persisting AI agent conversations to the database
 * and retrieving them for cross-session access
 */
export class ConversationPersistenceService {
  /**
   * Save a conversation to the database and generate embeddings for vector search
   */
  async saveConversation(conversation: AgentConversation, userId: string, agentId: string): Promise<boolean> {
    try {
      // Validate required inputs
      if (!conversation || !conversation.id || !userId || !agentId) {
        console.error('Missing required fields for saving conversation');
        return false;
      }
      
      const response = await (supabase.from('agent_conversations') as any).upsert({
        conversation_id: conversation.id,
        user_id: userId,
        agent_id: agentId,
        title: conversation.title,
        messages: conversation.messages,
        created_at: conversation.createdAt || new Date().toISOString(),
        updated_at: conversation.updatedAt || new Date().toISOString()
      }, {
        onConflict: 'conversation_id'
      });

      if (response?.error) {
        console.error('Error saving conversation:', response.error);
        return false;
      }
      
      // Generate text content for embedding
      const conversationContent = conversation.messages
        .map(msg => `${msg.role}: ${msg.content}`)
        .join('\n');
      
      // Store embedding for vector search
      await storeEmbedding(
        conversation.id,
        'conversation',
        conversationContent,
        userId
      );
      
      return true;
    } catch (error) {
      console.error('Failed to save conversation:', error);
      return false; // Return false instead of throwing for more graceful error handling
    }
  }

  /**
   * Get all conversations for a specific user
   */
  async getUserConversations(userId: string): Promise<AgentConversation[]> {
    try {
      // For compatibility with mock and real Supabase clients
      const query = (supabase.from('agent_conversations') as any)
        .select('*')
        .eq('user_id', userId);
        
      // Handle different implementations for ordering
      let response;
      try {
        if (typeof query.order === 'function') {
          response = await query.order('updated_at', { ascending: false });
        } else {
          // Fallback for mock implementation without order method
          response = await query;
        }
      } catch (queryError) {
        // Simple fallback
        response = await query;
      }

      if (response?.error) {
        console.error('Error retrieving conversations:', response.error);
        throw response.error;
      }

      // Ensure data is an array
      const data = response?.data || [];

      // Convert from database format to AgentConversation format
      // Add sorting here in case the query didn't handle it
      return data
        .sort((a: any, b: any) => {
          const dateA = new Date(a.updated_at || a.updatedAt || 0);
          const dateB = new Date(b.updated_at || b.updatedAt || 0);
          return dateB.getTime() - dateA.getTime();
        })
        .map((item: PersistedConversation) => ({
          id: item.conversation_id,
          title: item.title,
          messages: item.messages as AgentMessage[],
          createdAt: item.created_at || item.createdAt || new Date().toISOString(),
          updatedAt: item.updated_at || item.updatedAt || new Date().toISOString()
        }));
    } catch (error) {
      console.error('Failed to get user conversations:', error);
      return []; // Return empty array on error for graceful degradation
    }
  }

  /**
   * Delete a conversation from the database
   */
  async deleteConversation(conversationId: string): Promise<void> {
    try {
      const response = await (supabase.from('agent_conversations') as any)
        .delete()
        .eq('conversation_id', conversationId);

      if (response?.error) {
        console.error('Error deleting conversation:', response.error);
        throw response.error;
      }
    } catch (error) {
      console.error('Failed to delete conversation:', error);
      throw error;
    }
  }

  /**
   * Update a single message in a conversation
   */
  async updateMessage(conversationId: string, message: AgentMessage): Promise<void> {
    try {
      // First get the current conversation
      const query = (supabase.from('agent_conversations') as any)
        .select('messages')
        .eq('conversation_id', conversationId);
      
      // Handle different implementations for single()
      let response;
      try {
        if (typeof query.single === 'function') {
          response = await query.single();
        } else {
          // Fallback for mock implementation without single method
          response = await query;
          if (response?.data?.length) {
            response.data = response.data[0];
          }
        }
      } catch (queryError) {
        // Simple fallback for any other issues
        response = await query;
        if (response?.data?.length) {
          response.data = response.data[0];
        }
      }

      if (response?.error) {
        console.error('Error retrieving conversation for message update:', response.error);
        throw response.error;
      }

      if (!response?.data) {
        throw new Error(`Conversation ${conversationId} not found`);
      }

      // Update the specific message in the messages array
      const messages = response.data.messages as AgentMessage[];
      const messageIndex = messages.findIndex(m => m.id === message.id);
      
      if (messageIndex >= 0) {
        messages[messageIndex] = message;
        
        // Update the conversation with the new messages array
        const updateResponse = await (supabase.from('agent_conversations') as any)
          .update({
            messages: messages,
            updated_at: new Date().toISOString()
          })
          .eq('conversation_id', conversationId);

        if (updateResponse?.error) {
          console.error('Error updating conversation message:', updateResponse.error);
          throw updateResponse.error;
        }
      }
    } catch (error) {
      console.error('Failed to update message in conversation:', error);
      throw error;
    }
  }

  /**
   * Get conversation statistics for analytics
   */
  async getConversationStats(userId: string): Promise<{
    totalConversations: number;
    totalMessages: number;
    averageMessagesPerConversation: number;
    mostActiveAgent: { agentId: string; messageCount: number } | null;
  }> {
    try {
      const response = await (supabase.from('agent_conversations') as any)
        .select('*')
        .eq('user_id', userId);

      if (response?.error) {
        console.error('Error retrieving conversation stats:', response.error);
        throw response.error;
      }

      const data = response?.data || [];

      if (!data.length) {
        return {
          totalConversations: 0,
          totalMessages: 0,
          averageMessagesPerConversation: 0,
          mostActiveAgent: null
        };
      }

      // Calculate conversation stats
      const totalConversations = data.length;
      const totalMessages = data.reduce((sum: number, conv: PersistedConversation) => 
        sum + (Array.isArray(conv.messages) ? conv.messages.length : 0), 0);
      const averageMessagesPerConversation = totalConversations > 0 ? 
        totalMessages / totalConversations : 0;

      // Find most active agent
      const agentMessageCounts: Record<string, number> = {};
      data.forEach((conv: PersistedConversation) => {
        const agentId = conv.agent_id;
        if (!agentMessageCounts[agentId]) agentMessageCounts[agentId] = 0;
        
        // Count only assistant messages for this agent
        const agentMessages = Array.isArray(conv.messages) ? 
          conv.messages.filter(m => m.role === 'assistant' && (!m.metadata || m.metadata.agent === agentId))
          .length : 0;
          
        agentMessageCounts[agentId] += agentMessages;
      });

      // Find the agent with the most messages
      let mostActiveAgentId = '';
      let maxCount = 0;
      
      Object.entries(agentMessageCounts).forEach(([agentId, count]) => {
        if (count > maxCount) {
          mostActiveAgentId = agentId;
          maxCount = count;
        }
      });

      return {
        totalConversations,
        totalMessages,
        averageMessagesPerConversation,
        mostActiveAgent: mostActiveAgentId ? { agentId: mostActiveAgentId, messageCount: maxCount } : null
      };
    } catch (error) {
      console.error('Failed to get conversation stats:', error);
      return {
        totalConversations: 0,
        totalMessages: 0,
        averageMessagesPerConversation: 0,
        mostActiveAgent: null
      }; // Return default values on error
    }
  }

  /**
   * Find similar conversations based on text content
   * Uses vector embeddings for semantic search
   */
  async findSimilarConversations(
    query: string, 
    userId: string, 
    limit: number = 3
  ): Promise<AgentConversation[]> {
    try {
      // Use vector search to find similar conversations
      const similarContent = await searchSimilarContent(query, ['conversation'], userId, limit);
      
      if (!similarContent || similarContent.length === 0) {
        return [];
      }
      
      // Get the full conversation details for each result
      const conversationIds = similarContent.map(item => item.content_id);
      
      const { data, error } = await supabase
        .from('agent_conversations')
        .select('*')
        .in('conversation_id', conversationIds);
      
      if (error) {
        console.error('Error fetching similar conversations:', error);
        return [];
      }
      
      // Convert from database format to AgentConversation format
      // Sort by similarity order from the search results
      return (data || [])
        .sort((a: any, b: any) => {
          const aIndex = conversationIds.indexOf(a.conversation_id);
          const bIndex = conversationIds.indexOf(b.conversation_id);
          return aIndex - bIndex;
        })
        .map((item: PersistedConversation) => ({
          id: item.conversation_id,
          title: item.title,
          messages: item.messages as AgentMessage[],
          createdAt: item.created_at || item.createdAt || new Date().toISOString(),
          updatedAt: item.updated_at || item.updatedAt || new Date().toISOString()
        }));
    } catch (error) {
      console.error('Failed to find similar conversations:', error);
      return [];
    }
  }
}

// Singleton instance for use across the application
export const conversationPersistenceService = new ConversationPersistenceService();
