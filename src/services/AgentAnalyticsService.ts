import { supabase } from "../lib/supabase";

// Types of interactions that can be tracked
export type AgentInteractionType = 
  | 'message_sent' 
  | 'message_received' 
  | 'agent_switched' 
  | 'widget_opened' 
  | 'widget_closed';

interface AgentAnalytics {
  user_id: string;
  agent_id: string;
  interaction_type: AgentInteractionType;
  timestamp: string;
  metadata?: Record<string, any>;
}

// Service for tracking AI agent usage analytics
export class AgentAnalyticsService {
  /**
   * Track an agent interaction
   */
  async trackInteraction(
    userId: string,
    agentId: string,
    interactionType: AgentInteractionType,
    metadata: Record<string, any> = {}
  ): Promise<void> {
    try {
      // Validate required parameters and skip unauthenticated / pre-hydration writes (RLS rejects anon)
      if (!userId || userId === 'anonymous' || !agentId || !interactionType) {
        return;
      }
      if (typeof window !== 'undefined' && !window.Clerk?.session) {
        return;
      }
      
      const { error } = await supabase.from('agent_analytics').insert({
        user_id: userId,
        agent_id: agentId,
        interaction_type: interactionType,
        metadata,
        timestamp: new Date().toISOString()
      });

      if (error) {
        console.error('Error tracking agent interaction:', error);
      }
    } catch (error) {
      console.error('Failed to track agent interaction:', error);
      // Don't throw the error to prevent interrupting the user experience
    }
  }

  /**
   * Get analytics for agent usage across the platform
   */
  async getAgentUsageAnalytics(
    startDate?: string,
    endDate?: string
  ): Promise<{
    messagesSent: number;
    messagesReceived: number;
    uniqueUsers: number;
    interactionsByAgent: Record<string, number>;
    topQueries: string[];
  }> {
    try {
      // Set default date range if not provided
      const end = endDate ? new Date(endDate) : new Date();
      const start = startDate 
        ? new Date(startDate) 
        : new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000); // 30 days ago by default

      // Format dates for Postgres date comparison
      const startISO = start.toISOString();
      const endISO = end.toISOString();

      // Query for analytics within date range using proper Supabase filters
      const { data, error } = await supabase
        .from('agent_analytics')
        .select('*')
        .gte('timestamp', startISO)
        .lte('timestamp', endISO);

      if (error) {
        console.error('Error retrieving agent analytics:', error);
        throw error;
      }

      // Calculate analytics metrics
      const filteredData = data || [];
      const messagesSent = filteredData.filter((row: AgentAnalytics) => row.interaction_type === 'message_sent').length;
      const messagesReceived = filteredData.filter((row: AgentAnalytics) => row.interaction_type === 'message_received').length;
      
      // Count unique users
      const uniqueUserIds = new Set(filteredData.map((row: AgentAnalytics) => row.user_id));
      const uniqueUsers = uniqueUserIds.size;
      
      // Count interactions by agent
      const interactionsByAgent: Record<string, number> = {};
      filteredData.forEach((row: AgentAnalytics) => {
        if (!interactionsByAgent[row.agent_id]) {
          interactionsByAgent[row.agent_id] = 0;
        }
        interactionsByAgent[row.agent_id]++;
      });
      
      // Extract top queries (from message_sent interactions with content in metadata)
      const queries = filteredData
        .filter((row: AgentAnalytics) => 
          row.interaction_type === 'message_sent' && 
          row.metadata && 
          row.metadata.content
        )
        .map((row: AgentAnalytics) => row.metadata?.content as string);
      
      // Count query frequencies
      const queryFrequency: Record<string, number> = {};
      queries.forEach((query: string) => {
        if (!queryFrequency[query]) {
          queryFrequency[query] = 0;
        }
        queryFrequency[query]++;
      });
      
      // Get top 10 queries by frequency
      const topQueries = Object.entries(queryFrequency)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 10)
        .map(([query]) => query);

      return {
        messagesSent,
        messagesReceived,
        uniqueUsers,
        interactionsByAgent,
        topQueries
      };
    } catch (error) {
      console.error('Failed to get agent usage analytics:', error);
      throw error;
    }
  }

  /**
   * Get user-specific AI usage analytics
   */
  async getUserAgentAnalytics(
    userId: string
  ): Promise<{
    messagesSent: number;
    messagesReceived: number;
    mostUsedAgent: { agentId: string; useCount: number } | null;
    averageResponseTime: number | null;
  }> {
    try {
      const { data, error } = await supabase
        .from('agent_analytics')
        .select('*');

      if (error) {
        console.error('Error retrieving user agent analytics:', error);
        throw error;
      }

      // Filter results by userId since the mock may not support eq
      const filteredData = (data || []).filter((row: AgentAnalytics) => row.user_id === userId);

      // Calculate user-specific metrics
      const messagesSent = filteredData.filter((row: AgentAnalytics) => row.interaction_type === 'message_sent').length;
      const messagesReceived = filteredData.filter((row: AgentAnalytics) => row.interaction_type === 'message_received').length;
      
      // Count interactions by agent
      const agentUseCounts: Record<string, number> = {};
      filteredData.forEach((row: AgentAnalytics) => {
        if (!agentUseCounts[row.agent_id]) {
          agentUseCounts[row.agent_id] = 0;
        }
        agentUseCounts[row.agent_id]++;
      });
      
      // Find most used agent
      let mostUsedAgentId = '';
      let maxUseCount = 0;
      
      Object.entries(agentUseCounts).forEach(([agentId, count]) => {
        if (count > maxUseCount) {
          mostUsedAgentId = agentId;
          maxUseCount = count;
        }
      });
      
      const mostUsedAgent = mostUsedAgentId 
        ? { agentId: mostUsedAgentId, useCount: maxUseCount } 
        : null;
      
      // Calculate average response time (time between message_sent and message_received)
      let totalResponseTime = 0;
      let responseTimeCount = 0;
      
      // Sort data by timestamp
      const sortedData = [...filteredData].sort(
        (a: AgentAnalytics, b: AgentAnalytics) => 
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      );
      
      for (let i = 0; i < sortedData.length - 1; i++) {
        const current = sortedData[i];
        const next = sortedData[i + 1];
        
        if (
          current.interaction_type === 'message_sent' && 
          next.interaction_type === 'message_received' &&
          current.agent_id === next.agent_id
        ) {
          const sentTime = new Date(current.timestamp).getTime();
          const receivedTime = new Date(next.timestamp).getTime();
          const responseTime = receivedTime - sentTime;
          
          totalResponseTime += responseTime;
          responseTimeCount++;
        }
      }
      
      const averageResponseTime = responseTimeCount > 0 
        ? totalResponseTime / responseTimeCount 
        : null;

      return {
        messagesSent,
        messagesReceived,
        mostUsedAgent,
        averageResponseTime
      };
    } catch (error) {
      console.error('Failed to get user agent analytics:', error);
      throw error;
    }
  }
}

// Create a singleton instance and export it
export const agentAnalyticsService = new AgentAnalyticsService();
