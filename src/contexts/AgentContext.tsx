"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  AgentState,
  AgentActions,
  AgentMessage,
  AgentConversation,
  SpecializedAgent,
  SolomonAgent,
  DatingProfileAgent,
  Gender
} from '../types/ai-agent';
import { v4 as uuidv4 } from 'uuid';
import { solomonAIService, type AIProvider } from '../services/SolomonAIService';
import { conversationPersistenceService } from '../services/ConversationPersistenceService';
import { agentAnalyticsService } from '../services/AgentAnalyticsService';
import { SOLOMON_SYSTEM_PROMPT, getAllSpecializedAgents, getRandomDivinity } from '../utils/agent-personas';
import { getAllDatingProfileAgents } from '../utils/dating-personas';
import { useUser, useAuth } from '@clerk/nextjs';

// BYOK settings shape (mirrors BLXCKCHAT's UserByokSettings)
interface MiniByokSettings {
  activeProvider: AIProvider;
  apiKey: string;
  model: string;
}

// Context type combining state and actions
type AgentContextType = AgentState & AgentActions & { refreshByok: () => Promise<void> };

// Default solomon agent configuration
const defaultSolomonAgent: SolomonAgent = {
  id: 'solomon',
  name: 'Solomon',
  systemPrompt: SOLOMON_SYSTEM_PROMPT,
  avatar: '/assets/icons/solomon-avatar.png',
  isActive: true,
  model: 'grok-2',
  provider: 'grok'
};

// Create the context
const AgentContext = createContext<AgentContextType>({
  // State
  solomon: defaultSolomonAgent,
  specializedAgents: [],
  datingProfileAgents: [],
  currentConversation: null,
  conversations: [],
  activeAgent: null,
  isOpen: false,
  isLoading: false,
  error: null,

  // Actions
  initializeAgents: async () => { },
  sendMessageToSolomon: async () => { },
  sendMessageToSpecializedAgent: async () => { },
  sendMessageToDatingProfileAgent: async () => { },
  createNewConversation: async () => '',
  selectConversation: () => { },
  toggleChatWidget: () => { },
  selectAgent: () => { },

  // New persistence actions
  loadUserConversations: async () => { },
  deleteConversation: async () => { },
  renameConversation: () => { },
  saveCurrentConversation: async () => { },

  // Analytics actions
  getAgentUsageStats: async () => ({
    messagesSent: 0,
    messagesReceived: 0,
    mostUsedAgent: null
  }),

  // BYOK refresh
  refreshByok: async () => { },

  // Dating profile specific actions
  getDatingProfileAgentsByGender: () => [],
  selectDatingProfileAgent: () => { }
});

// Hook to use the agent context
export const useAgent = () => useContext(AgentContext);

// AgentProvider component
export const AgentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Get Clerk user for persistence of preferred Divinity and API key
  const { user } = useUser();
  const { userId, isSignedIn, getToken } = useAuth();

  // State initialization
  const [solomon] = useState<SolomonAgent>(defaultSolomonAgent);
  const [specializedAgents, setSpecializedAgents] = useState<SpecializedAgent[]>([]);
  const [datingProfileAgents, setDatingProfileAgents] = useState<DatingProfileAgent[]>([]);
  const [conversations, setConversations] = useState<AgentConversation[]>([]);
  const [currentConversation, setCurrentConversation] = useState<AgentConversation | null>(null);
  const [activeAgent, setActiveAgent] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [byokSettings, setByokSettings] = useState<MiniByokSettings | null>(null);

  // Real Clerk userId for persistence (falls back to static key for anon)
  const currentUserId = userId ?? 'current-user';

  // Fetch BYOK settings from BLXCKCHAT using Clerk Bearer token (works cross-subdomain)
  const fetchByok = useCallback(async () => {
    if (!isSignedIn) { setByokSettings(null); return; }
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch('https://blxckchat.jexxx.us/api/user-settings', {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      const settings = data.settings;
      if (!settings?.activeProvider || !settings?.providersConfig) return;
      const provCfg = settings.providersConfig[settings.activeProvider];
      if (!provCfg?.apiKey) return;
      setByokSettings({
        activeProvider: settings.activeProvider as AIProvider,
        apiKey: provCfg.apiKey,
        model: provCfg.model,
      });
    } catch (e) {
      console.error('[Mini] Failed to fetch BLXCKCHAT BYOK settings:', e);
    }
  }, [isSignedIn, getToken]);

  useEffect(() => { void fetchByok(); }, [fetchByok]);

  // Add notification helper function
  const showNotification = (notification: { type: string; message: string; duration: number }) => {
    console.log(`Notification (${notification.type}): ${notification.message}`);
  };

  // Initialize agents based on team structure
  const initializeAgents = async () => {
    setIsLoading(true);
    try {
      // Use pre-configured specialized agents instead of generating from team structure
      const predefinedAgents = getAllSpecializedAgents();
      setSpecializedAgents(predefinedAgents);

      // Initialize dating profile agents
      const datingAgents = getAllDatingProfileAgents();
      setDatingProfileAgents(datingAgents);

      // Create a default conversation
      if (conversations.length === 0) {
        const newConversation = createDefaultConversation();
        setConversations([newConversation]);
        setCurrentConversation(newConversation);
      }

      // Set active agent (Divinity)
      let initialAgent = '';
      if (user?.unsafeMetadata?.preferredDivinity && user.unsafeMetadata.preferredDivinity !== 'solomon') {
        initialAgent = user.unsafeMetadata.preferredDivinity as string;
      } else {
        const savedAgent = localStorage.getItem('jexxxus_preferred_divinity');
        if (savedAgent && savedAgent !== 'solomon') {
          initialAgent = savedAgent;
        } else {
          // Shuffle a random Divinity
          const randomDiv = getRandomDivinity();
          initialAgent = randomDiv.id;
          localStorage.setItem('jexxxus_preferred_divinity', initialAgent);
        }
      }
      
      setActiveAgent(initialAgent);

      // Track this initialization for analytics
      try {
        await agentAnalyticsService.trackInteraction(
          currentUserId,
          'solomon',
          'widget_opened',
          { initialSetup: true }
        );
      } catch (analyticsError) {
        console.error('Failed to track analytics for initialization:', analyticsError);
        // Don't throw this error to prevent breaking the main flow
      }

    } catch (error) {
      console.error('Failed to initialize agents:', error);
      setError('Failed to initialize AI agents');
      showNotification({
        type: 'error',
        message: 'Failed to initialize AI agents',
        duration: 5000
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Create a default conversation
  const createDefaultConversation = (agentName: string = 'AI Agent'): AgentConversation => {
    const now = new Date().toISOString();
    return {
      id: uuidv4(),
      title: 'New Conversation',
      messages: [
        {
          id: uuidv4(),
          content: `Hello! I am ${agentName}, your AI companion for BLXCKBOOK. How can I help you today?`,
          role: 'assistant',
          timestamp: now
        }
      ],
      createdAt: now,
      updatedAt: now
    };
  };

  // Create a new conversation
  const createNewConversation = async (agentName?: string): Promise<string> => {
    // Determine the name to use for the greeting
    let resolvedName = agentName;
    if (!resolvedName) {
      if (!activeAgent || activeAgent === 'solomon') {
        const randomDiv = getRandomDivinity();
        resolvedName = randomDiv.name;
        setActiveAgent(randomDiv.id);
      } else {
        const specialized = specializedAgents.find(a => a.id === activeAgent);
        if (specialized) {
          resolvedName = specialized.name;
        } else {
          resolvedName = 'AI Agent';
        }
      }
    }
    
    const newConversation = createDefaultConversation(resolvedName);
    setConversations(prev => [...prev, newConversation]);
    setCurrentConversation(newConversation);

    // Track conversation creation
    try {
      await agentAnalyticsService.trackInteraction(
        currentUserId,
        activeAgent || 'solomon',
        'widget_opened',
        { action: 'new_conversation' }
      );
    } catch (error) {
      console.error('Failed to track new conversation creation:', error);
    }

    return newConversation.id;
  };

  // Select an existing conversation
  const selectConversation = (conversationId: string) => {
    const conversation = conversations.find(c => c.id === conversationId);
    if (conversation) {
      setCurrentConversation(conversation);

      // Track conversation selection
      try {
        agentAnalyticsService.trackInteraction(
          currentUserId,
          activeAgent || 'solomon',
          'widget_opened',
          { action: 'select_conversation', conversationId }
        );
      } catch (error) {
        console.error('Failed to track conversation selection:', error);
      }
    }
  };

  // Toggle the chat widget visibility
  const toggleChatWidget = () => {
    const newState = !isOpen;
    setIsOpen(newState);

    // Track widget toggle
    try {
      agentAnalyticsService.trackInteraction(
        currentUserId,
        activeAgent || 'solomon',
        newState ? 'widget_opened' : 'widget_closed',
        {}
      );
    } catch (error) {
      console.error('Failed to track widget toggle:', error);
    }
  };

  // Select an agent
  const selectAgent = (agentId: string | null) => {
    setActiveAgent(agentId);
    
    if (agentId) {
      localStorage.setItem('jexxxus_preferred_divinity', agentId);
      if (user) {
        user.update({
          unsafeMetadata: {
            ...user.unsafeMetadata,
            preferredDivinity: agentId
          }
        }).catch(console.error);
      }
      
      // Try to find the most recent conversation with this agent
      // We look at the metadata of the assistant messages to determine the agent
      const recentConv = conversations.find(conv => 
        conv.messages.some(msg => 
          msg.role === 'assistant' && msg.metadata?.agent === agentId
        )
      );
      
      if (recentConv) {
        setCurrentConversation(recentConv);
      } else {
        // Create a new conversation for this agent
        const specialized = specializedAgents.find(a => a.id === agentId);
        createNewConversation(specialized?.name);
      }
    }

    // Track agent selection
    try {
      agentAnalyticsService.trackInteraction(
        currentUserId,
        agentId || 'solomon',
        'agent_switched',
        { previousAgent: activeAgent || 'none' }
      );
    } catch (error) {
      console.error('Failed to track agent selection:', error);
    }
  };

  // Send a message to Solomon
  const sendMessageToSolomon = async (message: string) => {
    if (!currentConversation) {
      await createNewConversation();
    }

    setIsLoading(true);

    try {
      // Add user message to conversation
      const userMessage: AgentMessage = {
        id: uuidv4(),
        content: message,
        role: 'user',
        timestamp: new Date().toISOString()
      };

      // Update conversation with user message
      const updatedConversation = {
        ...currentConversation!,
        messages: [...currentConversation!.messages, userMessage],
        updatedAt: new Date().toISOString()
      };

      setCurrentConversation(updatedConversation);

      // Track user message sent
      try {
        await agentAnalyticsService.trackInteraction(
          currentUserId,
          'solomon',
          'message_sent',
          { content: message, conversationId: updatedConversation.id }
        );
      } catch (error) {
        console.error('Failed to track message sent:', error);
      }

      setConversations(prev =>
        prev.map(c => c.id === updatedConversation.id ? updatedConversation : c)
      );
      void conversationPersistenceService.saveConversation(
        updatedConversation,
        currentUserId,
        'solomon'
      ).catch(() => {});

      // Get BYOK settings fetched from BLXCKCHAT
      if (!byokSettings?.apiKey) {
        setIsLoading(false);
        const errorMsg: AgentMessage = {
          id: uuidv4(),
          content: "Welcome! To chat with me, please set up your API key by clicking the settings gear icon (⚙️) in the top right of this chat bubble, or by visiting [blxckchat.jexxx.us/chat](https://blxckchat.jexxx.us/chat) directly.",
          role: 'assistant',
          timestamp: new Date().toISOString()
        };
        const errorConversation = {
          ...updatedConversation,
          messages: [...updatedConversation.messages, errorMsg],
          updatedAt: new Date().toISOString()
        };
        setCurrentConversation(errorConversation);
        setConversations(prev => prev.map(c => c.id === errorConversation.id ? errorConversation : c));
        return;
      }

      try {
        // Call the Vercel AI SDK with active provider/model from BLXCKCHAT BYOK settings
        const responseContent = await solomonAIService.getCompletion(updatedConversation.messages, {
          apiKey: byokSettings.apiKey,
          provider: byokSettings.activeProvider,
          model: byokSettings.model,
        });

        const assistantMessage: AgentMessage = {
          id: uuidv4(),
          content: responseContent,
          role: 'assistant',
          timestamp: new Date().toISOString()
        };

        // Update conversation with assistant message
        const finalConversation = {
          ...updatedConversation,
          messages: [...updatedConversation.messages, assistantMessage],
          updatedAt: new Date().toISOString()
        };

        setCurrentConversation(finalConversation);

        // Update conversations array
        setConversations(prev =>
          prev.map(c => c.id === finalConversation.id ? finalConversation : c)
        );

        // Track assistant message received
        try {
          await agentAnalyticsService.trackInteraction(
            currentUserId,
            'solomon',
            'message_received',
            { conversationId: finalConversation.id, length: responseContent.length }
          );
        } catch (error) {
          console.error('Failed to track message received:', error);
        }

        // Auto-save conversation after successful interaction
        try {
          await conversationPersistenceService.saveConversation(
            finalConversation,
            currentUserId,
            'solomon'
          );
        } catch (error) {
          console.error('Auto-save of conversation failed:', error);
          // Don't interrupt the experience for persistence failures
        }

      } catch (apiError) {
        console.error('Error calling AI service:', apiError);
        throw apiError;
      }

    } catch (error) {
      console.error('Failed to send message to Solomon:', error);
      setError('Failed to send message');
      showNotification({
        type: 'error',
        message: 'Failed to send message to Solomon',
        duration: 5000
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Send a message to a specialized agent
  const sendMessageToSpecializedAgent = async (agentId: string, message: string) => {
    if (!currentConversation) {
      await createNewConversation();
    }

    setIsLoading(true);

    try {
      // Find the agent
      const agent = specializedAgents.find(a => a.id === agentId);
      if (!agent) {
        throw new Error('Agent not found');
      }

      // Add user message to conversation
      const userMessage: AgentMessage = {
        id: uuidv4(),
        content: message,
        role: 'user',
        timestamp: new Date().toISOString()
      };

      // Update conversation with user message
      const updatedConversation = {
        ...currentConversation!,
        messages: [...currentConversation!.messages, userMessage],
        updatedAt: new Date().toISOString()
      };

      setCurrentConversation(updatedConversation);

      // Track user message sent
      try {
        await agentAnalyticsService.trackInteraction(
          currentUserId,
          agentId,
          'message_sent',
          {
            content: message,
            conversationId: updatedConversation.id,
            department: agent.department,
            role: agent.role
          }
        );
      } catch (error) {
        console.error('Failed to track specialized message sent:', error);
      }

      setConversations(prev =>
        prev.map(c => c.id === updatedConversation.id ? updatedConversation : c)
      );
      void conversationPersistenceService.saveConversation(
        updatedConversation,
        currentUserId,
        agentId
      ).catch(() => {});

      // Get BYOK settings fetched from BLXCKCHAT
      if (!byokSettings?.apiKey) {
        setIsLoading(false);
        const errorMsg: AgentMessage = {
          id: uuidv4(),
          content: "Welcome! To chat with me, please set up your API key by clicking the settings gear icon (⚙️) in the top right of this chat bubble, or by visiting [blxckchat.jexxx.us/chat](https://blxckchat.jexxx.us/chat) directly.",
          role: 'assistant',
          timestamp: new Date().toISOString()
        };
        const errorConversation = {
          ...updatedConversation,
          messages: [...updatedConversation.messages, errorMsg],
          updatedAt: new Date().toISOString()
        };
        setCurrentConversation(errorConversation);
        setConversations(prev => prev.map(c => c.id === errorConversation.id ? errorConversation : c));
        return;
      }

      try {
        // Call the Vercel AI SDK with specialized context + active BLXCKCHAT BYOK settings
        const responseContent = await solomonAIService.getSpecializedCompletion(
          updatedConversation.messages,
          agent.systemPrompt,
          {
            apiKey: byokSettings.apiKey,
            provider: byokSettings.activeProvider,
            model: byokSettings.model,
          }
        );

        const assistantMessage: AgentMessage = {
          id: uuidv4(),
          content: responseContent,
          role: 'assistant',
          timestamp: new Date().toISOString(),
          metadata: {
            agent: agent.id,
            department: agent.department
          }
        };

        // Update conversation with assistant message
        const finalConversation = {
          ...updatedConversation,
          messages: [...updatedConversation.messages, assistantMessage],
          updatedAt: new Date().toISOString()
        };

        setCurrentConversation(finalConversation);

        // Update conversations array
        setConversations(prev =>
          prev.map(c => c.id === finalConversation.id ? finalConversation : c)
        );

        // Track assistant message received
        try {
          await agentAnalyticsService.trackInteraction(
            currentUserId,
            agentId,
            'message_received',
            {
              conversationId: finalConversation.id,
              length: responseContent.length,
              department: agent.department,
              role: agent.role
            }
          );
        } catch (error) {
          console.error('Failed to track specialized message received:', error);
        }

        // Auto-save conversation after successful interaction
        try {
          await conversationPersistenceService.saveConversation(
            finalConversation,
            currentUserId,
            agentId
          );
        } catch (error) {
          console.error('Auto-save of conversation failed:', error);
          // Don't interrupt the experience for persistence failures
        }

      } catch (apiError) {
        console.error('Error calling AI service:', apiError);
        throw apiError;
      }

    } catch (error) {
      console.error(`Failed to send message to agent ${agentId}:`, error);
      setError('Failed to send message');
      showNotification({
        type: 'error',
        message: `Failed to send message to ${agentId}`,
        duration: 5000
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Send a message to a dating profile agent
  const sendMessageToDatingProfileAgent = async (agentId: string, message: string) => {
    if (!currentConversation) {
      await createNewConversation();
    }

    setIsLoading(true);

    try {
      // Find the agent
      const agent = datingProfileAgents.find(a => a.id === agentId);
      if (!agent) {
        throw new Error('Agent not found');
      }

      // Add user message to conversation
      const userMessage: AgentMessage = {
        id: uuidv4(),
        content: message,
        role: 'user',
        timestamp: new Date().toISOString()
      };

      // Update conversation with user message
      const updatedConversation = {
        ...currentConversation!,
        messages: [...currentConversation!.messages, userMessage],
        updatedAt: new Date().toISOString()
      };

      setCurrentConversation(updatedConversation);

      // Track user message sent
      try {
        await agentAnalyticsService.trackInteraction(
          currentUserId,
          agentId,
          'message_sent',
          {
            content: message,
            conversationId: updatedConversation.id,
            gender: agent.gender
          }
        );
      } catch (error) {
        console.error('Failed to track dating profile message sent:', error);
      }

      setConversations(prev =>
        prev.map(c => c.id === updatedConversation.id ? updatedConversation : c)
      );
      void conversationPersistenceService.saveConversation(
        updatedConversation,
        currentUserId,
        agentId
      ).catch(() => {});

      // Get BYOK settings fetched from BLXCKCHAT
      if (!byokSettings?.apiKey) {
        setIsLoading(false);
        const errorMsg: AgentMessage = {
          id: uuidv4(),
          content: "Welcome! To chat with me, please set up your API key by clicking the settings gear icon (⚙️) in the top right of this chat bubble, or by visiting [blxckchat.jexxx.us/chat](https://blxckchat.jexxx.us/chat) directly.",
          role: 'assistant',
          timestamp: new Date().toISOString()
        };
        const errorConversation = {
          ...updatedConversation,
          messages: [...updatedConversation.messages, errorMsg],
          updatedAt: new Date().toISOString()
        };
        setCurrentConversation(errorConversation);
        setConversations(prev => prev.map(c => c.id === errorConversation.id ? errorConversation : c));
        return;
      }

      try {
        // Call the Vercel AI SDK with dating profile context + BLXCKCHAT BYOK settings
        const responseContent = await solomonAIService.getDatingProfileCompletion(
          updatedConversation.messages,
          agent.systemPrompt,
          {
            apiKey: byokSettings.apiKey,
            provider: byokSettings.activeProvider,
            model: byokSettings.model,
          }
        );

        const assistantMessage: AgentMessage = {
          id: uuidv4(),
          content: responseContent,
          role: 'assistant',
          timestamp: new Date().toISOString(),
          metadata: {
            agent: agent.id,
            gender: agent.gender
          }
        };

        // Update conversation with assistant message
        const finalConversation = {
          ...updatedConversation,
          messages: [...updatedConversation.messages, assistantMessage],
          updatedAt: new Date().toISOString()
        };

        setCurrentConversation(finalConversation);

        // Update conversations array
        setConversations(prev =>
          prev.map(c => c.id === finalConversation.id ? finalConversation : c)
        );

        // Track assistant message received
        try {
          await agentAnalyticsService.trackInteraction(
            currentUserId,
            agentId,
            'message_received',
            {
              conversationId: finalConversation.id,
              length: responseContent.length,
              gender: agent.gender
            }
          );
        } catch (error) {
          console.error('Failed to track dating profile message received:', error);
        }

        // Auto-save conversation after successful interaction
        try {
          await conversationPersistenceService.saveConversation(
            finalConversation,
            currentUserId,
            agentId
          );
        } catch (error) {
          console.error('Auto-save of conversation failed:', error);
          // Don't interrupt the experience for persistence failures
        }

      } catch (apiError) {
        console.error('Error calling AI service:', apiError);
        throw apiError;
      }

    } catch (error) {
      console.error(`Failed to send message to dating profile agent ${agentId}:`, error);
      setError('Failed to send message');
      showNotification({
        type: 'error',
        message: `Failed to send message to the dating profile agent`,
        duration: 5000
      });
    } finally {
      setIsLoading(false);
    }
  };

  // NEW METHOD: Load user conversations from database
  const loadUserConversations = async (userId: string): Promise<void> => {
    setIsLoading(true);
    try {
      const userConversations = await conversationPersistenceService.getUserConversations(userId);

      if (userConversations.length > 0) {
        setConversations(userConversations);
        // Set the most recent conversation as current
        setCurrentConversation(userConversations[0]);
      } else {
        // If no conversations found, create a new one
        const newConversation = createDefaultConversation();
        setConversations([newConversation]);
        setCurrentConversation(newConversation);
      }

      // Track successful conversation load
      try {
        await agentAnalyticsService.trackInteraction(
          userId,
          'system',
          'widget_opened',
          { action: 'load_conversations', count: userConversations.length }
        );
      } catch (error) {
        console.error('Failed to track conversation load:', error);
      }

    } catch (error) {
      console.error('Failed to load user conversations:', error);
      setError('Failed to load conversations');
      showNotification({
        type: 'error',
        message: 'Failed to load your previous conversations',
        duration: 5000
      });

      // Create a fallback conversation if load fails
      const newConversation = createDefaultConversation();
      setConversations([newConversation]);
      setCurrentConversation(newConversation);
    } finally {
      setIsLoading(false);
    }
  };

  // NEW METHOD: Delete a conversation
  const deleteConversation = async (conversationId: string): Promise<void> => {
    try {
      // Delete from database first
      await conversationPersistenceService.deleteConversation(conversationId);

      // Remove from local state
      const updatedConversations = conversations.filter(c => c.id !== conversationId);
      setConversations(updatedConversations);

      // Update current conversation if needed
      if (currentConversation?.id === conversationId) {
        const newCurrentConversation = updatedConversations.length > 0
          ? updatedConversations[0]
          : createDefaultConversation();

        if (updatedConversations.length === 0) {
          // Add the new conversation to state
          setConversations([newCurrentConversation]);
        }

        setCurrentConversation(newCurrentConversation);
      }

      showNotification({
        type: 'success',
        message: 'Conversation deleted successfully',
        duration: 3000
      });

      // Track deletion
      try {
        await agentAnalyticsService.trackInteraction(
          currentUserId,
          activeAgent || 'system',
          'widget_opened',
          { action: 'delete_conversation', conversationId }
        );
      } catch (error) {
        console.error('Failed to track conversation deletion:', error);
      }

    } catch (error) {
      console.error('Failed to delete conversation:', error);
      setError('Failed to delete conversation');
      showNotification({
        type: 'error',
        message: 'Failed to delete conversation',
        duration: 5000
      });
    }
  };

  // NEW METHOD: Rename a conversation
  const renameConversation = (conversationId: string, newTitle: string) => {
    setConversations(prev => prev.map(c => 
      c.id === conversationId ? { ...c, title: newTitle } : c
    ));
    if (currentConversation?.id === conversationId) {
      setCurrentConversation(prev => prev ? { ...prev, title: newTitle } : null);
    }
    
    // Optionally trigger a save to backend here if we want immediate persistence
    // But since it's local state, it will be saved next time they chat or manually save
  };

  // NEW METHOD: Save current conversation
  const saveCurrentConversation = async (): Promise<void> => {
    if (!currentConversation) return;

    try {
      await conversationPersistenceService.saveConversation(
        currentConversation,
        currentUserId,
        activeAgent || 'solomon'
      );

      showNotification({
        type: 'success',
        message: 'Conversation saved successfully',
        duration: 3000
      });
    } catch (error) {
      console.error('Failed to save conversation:', error);
      setError('Failed to save conversation');
      showNotification({
        type: 'error',
        message: 'Failed to save conversation',
        duration: 5000
      });
    }
  };

  // NEW METHOD: Get agent usage statistics
  const getAgentUsageStats = async (userId: string): Promise<{
    messagesSent: number;
    messagesReceived: number;
    mostUsedAgent: { agentId: string; useCount: number } | null;
  }> => {
    try {
      // Get conversation stats from the persistence service
      const convStats = await conversationPersistenceService.getConversationStats(userId);

      // Get agents with their message counts
      const agentCounts: Record<string, number> = {};

      // Count both solomon and specialized agents
      if (convStats.mostActiveAgent) {
        agentCounts[convStats.mostActiveAgent.agentId] = convStats.mostActiveAgent.messageCount;
      }

      // Find the most used agent
      let maxCount = 0;
      let mostUsedAgentId = '';

      Object.entries(agentCounts).forEach(([agentId, count]) => {
        if (count > maxCount) {
          maxCount = count;
          mostUsedAgentId = agentId;
        }
      });

      // Return the usage stats
      return {
        messagesSent: Math.floor(convStats.totalMessages / 2), // Approximation for user messages
        messagesReceived: Math.ceil(convStats.totalMessages / 2), // Approximation for assistant messages
        mostUsedAgent: mostUsedAgentId ? { agentId: mostUsedAgentId, useCount: maxCount } : null
      };
    } catch (error) {
      console.error('Failed to get agent usage stats:', error);
      showNotification({
        type: 'error',
        message: 'Failed to retrieve usage statistics',
        duration: 5000
      });

      // Return empty stats on error
      return {
        messagesSent: 0,
        messagesReceived: 0,
        mostUsedAgent: null
      };
    }
  };

  useEffect(() => {
    initializeAgents();
  }, []) // eslint-disable-line react-hooks/exhaustive-deps;

  useEffect(() => {
    if (!userId) return;
    loadUserConversations(userId).catch(error => {
      console.error('Failed to load conversations for signed-in user:', error);
    });
    void fetchByok();
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps;

  // Context value
  const value: AgentContextType = {
    // State
    solomon,
    specializedAgents,
    datingProfileAgents,
    currentConversation,
    conversations,
    activeAgent,
    isOpen,
    isLoading,
    error,

    // Actions
    initializeAgents,
    sendMessageToSolomon,
    sendMessageToSpecializedAgent,
    sendMessageToDatingProfileAgent,
    createNewConversation,
    selectConversation,
    toggleChatWidget,
    selectAgent,

    // New persistence actions
    loadUserConversations,
    deleteConversation,
    renameConversation,
    saveCurrentConversation,

    // Analytics actions
    getAgentUsageStats,

    // BYOK refresh (callable from settings icon in widget)
    refreshByok: fetchByok,

    // Dating profile specific actions
    getDatingProfileAgentsByGender: (gender: Gender) => {
      return datingProfileAgents.filter(agent => agent.gender === gender);
    },
    selectDatingProfileAgent: (agentId: string) => {
      const agent = datingProfileAgents.find(a => a.id === agentId);
      if (agent) {
        setActiveAgent(agentId);

        // Track dating profile agent selection
        try {
          agentAnalyticsService.trackInteraction(
            currentUserId,
            agentId,
            'agent_switched',
            { previousAgent: activeAgent || 'none' }
          );
        } catch (error) {
          console.error('Failed to track dating profile agent selection:', error);
        }
      }
    }
  };

  return (
    <AgentContext.Provider value={value}>
      {children}
    </AgentContext.Provider>
  );
};