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
import type { AIProvider } from '../services/SolomonAIService';
import {
  blxckchatBridge,
  sortConversationsByRecent,
} from '../services/BlxckchatBridgeService';
import {
  fetchMiniConnections,
  fetchMiniStatus,
  streamViaBlxckchat,
  type MiniConnection,
  type MiniNativeProvider,
} from '../services/MiniBlxckchatApi';
import { buildGroundedPromptForDivinity } from '../services/DivinityGroundingService';

const BYOK_SETUP_MESSAGE =
  "Welcome! To chat with me, please set up your API key by clicking the settings gear icon (⚙️) in the top right of this chat bubble, or by visiting [blxckchat.jexxx.us/chat](https://blxckchat.jexxx.us/chat) directly.";
import { conversationPersistenceService } from '../services/ConversationPersistenceService';
import { agentAnalyticsService } from '../services/AgentAnalyticsService';
import { SOLOMON_SYSTEM_PROMPT, getAllSpecializedAgents, getRandomDivinity } from '../utils/agent-personas';
import {
  filterPersonasBySeeking,
  getAllDatingProfileAgents,
} from '../utils/dating-personas';
import { useUser, useAuth } from '@clerk/nextjs';

// BYOK settings shape (mirrors BLXCKCHAT's UserByokSettings)
interface MiniByokSettings {
  activeProvider: AIProvider;
  apiKey: string;
  model: string;
}

// Context type combining state and actions
type AgentContextType = AgentState & AgentActions & {
  refreshByok: () => Promise<void>;
  byokSettings: MiniByokSettings | null;
  clearError: () => void;
  connectionContactId: string;
  connectionOptions: MiniConnection[];
  setConnectionContactId: (id: string) => void;
  nativeProvider: MiniNativeProvider;
  setNativeProvider: (provider: MiniNativeProvider) => void;
};

// Default solomon agent configuration
const defaultSolomonAgent: SolomonAgent = {
  id: 'solomon',
  name: 'Solomon',
  systemPrompt: SOLOMON_SYSTEM_PROMPT,
  avatar: '/assets/icons/solomon-avatar.png',
  isActive: true,
  model: 'grok-4',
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
  connectionContactId: '',
  connectionOptions: [],
  setConnectionContactId: () => { },
  nativeProvider: 'grok',
  setNativeProvider: () => { },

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
  renameConversation: async () => { },
  saveCurrentConversation: async () => { },

  // Analytics actions
  getAgentUsageStats: async () => ({
    messagesSent: 0,
    messagesReceived: 0,
    mostUsedAgent: null
  }),

  // BYOK refresh
  refreshByok: async () => { },
  byokSettings: null,
  clearError: () => { },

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
  // Trigger deployment build: 1

  // Write signup_subdomain to user unsafeMetadata if not set
  useEffect(() => {
    if (user && !user.unsafeMetadata?.signup_subdomain) {
      // Determine host subdomain using document.referrer
      let hostSubdomain = 'unknown';
      if (typeof document !== 'undefined' && document.referrer) {
        try {
          hostSubdomain = new URL(document.referrer).hostname;
        } catch (e) {
          console.warn('[Mini] Failed to parse document.referrer for subdomain tracking:', e);
        }
      }
      
      // Fallback to current window hostname if document.referrer is not available or parses empty
      if (hostSubdomain === 'unknown' || hostSubdomain === '') {
        hostSubdomain = typeof window !== 'undefined' ? window.location.hostname : 'unknown';
      }

      void user.update({
        unsafeMetadata: {
          ...user.unsafeMetadata,
          signup_subdomain: hostSubdomain,
        },
      }).then(() => {
        console.log(`[Mini] Successfully set signup_subdomain to ${hostSubdomain}`);
      }).catch((err) => {
        console.error('[Mini] Failed to update user unsafeMetadata:', err);
      });
    }
  }, [user]);

  // State initialization
  const [solomon] = useState<SolomonAgent>(defaultSolomonAgent);
  const [nativeProvider, setNativeProviderState] = useState<MiniNativeProvider>(() => {
    if (typeof window === 'undefined') return 'grok';
    const saved = window.localStorage.getItem('blxckchat-mini-native-provider');
    if (saved === 'grok' || saved === 'venice' || saved === 'abliteration') {
      return saved;
    }
    return 'grok';
  });
  const setNativeProvider = useCallback((provider: MiniNativeProvider) => {
    setNativeProviderState(provider);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('blxckchat-mini-native-provider', provider);
      } catch {
        // ignore storage errors
      }
    }
  }, []);
  const [specializedAgents, setSpecializedAgents] = useState<SpecializedAgent[]>([]);
  const [datingProfileAgents, setDatingProfileAgents] = useState<DatingProfileAgent[]>([]);
  const [conversations, setConversations] = useState<AgentConversation[]>([]);
  const [currentConversation, setCurrentConversation] = useState<AgentConversation | null>(null);
  const [activeAgent, setActiveAgent] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Connection picked for this message; its context is fetched server-side by the agent.
  const [connectionContactId, setConnectionContactId] = useState<string>('');
  const [connectionOptions, setConnectionOptions] = useState<MiniConnection[]>([]);
  const [byokSettings, setByokSettings] = useState<MiniByokSettings | null>(null);
  const groundedPromptsRef = useRef<Map<string, string>>(new Map());

  // Real Clerk userId for persistence (falls back to static key for anon)
  const currentUserId = userId ?? 'current-user';

  const getClerkToken = useCallback(async () => {
    return getToken({ skipCache: true });
  }, [getToken]);

  const resolveAgentSystemPrompt = useCallback(
    async (agentId: string): Promise<string> => {
      const agent = specializedAgents.find((a) => a.id === agentId);
      if (!agent?.veilSlug) return agent?.systemPrompt ?? '';
      const cached = groundedPromptsRef.current.get(agentId);
      if (cached) return cached;
      try {
        const token = await getClerkToken();
        if (token) {
          const res = await fetch(
            `/api/divinity-context?name=${encodeURIComponent(agent.name)}&slug=${encodeURIComponent(agent.veilSlug)}`,
            { headers: { Authorization: `Bearer ${token}` } },
          );
          if (res.ok) {
            const data = (await res.json()) as { systemPrompt?: string };
            if (data.systemPrompt) {
              groundedPromptsRef.current.set(agentId, data.systemPrompt);
              return data.systemPrompt;
            }
          }
        }
      } catch (e) {
        console.warn('[Mini] divinity-context fetch failed:', e);
      }
      try {
        const prompt = await buildGroundedPromptForDivinity(agent.name, agent.veilSlug);
        groundedPromptsRef.current.set(agentId, prompt);
        return prompt;
      } catch {
        return agent.systemPrompt;
      }
    },
    [getClerkToken, specializedAgents],
  );

  const persistConversation = useCallback(
    async (conversation: AgentConversation, agentName: string) => {
      const token = await getClerkToken();
      if (!token) return false;
      return conversationPersistenceService.saveConversation(
        conversation,
        currentUserId,
        agentName,
        token,
      );
    },
    [getClerkToken, currentUserId],
  );

  /** Probe server-side BYOK (same Supabase path as blxckchat.jexxx.us/chat). */
  // Load the user's connections for the picker whenever they sign in or out.
  useEffect(() => {
    if (!isSignedIn) {
      setConnectionOptions([]);
      setConnectionContactId('');
      return;
    }
    let cancelled = false;
    void (async () => {
      const token = await getClerkToken();
      if (!token || cancelled) return;
      const list = await fetchMiniConnections(token);
      if (!cancelled) setConnectionOptions(list);
    })();
    return () => {
      cancelled = true;
    };
  }, [isSignedIn, getClerkToken]);

  const fetchByok = useCallback(async (): Promise<MiniByokSettings | null> => {
    if (!isSignedIn) { setByokSettings(null); return null; }
    try {
      const token = await getClerkToken();
      if (!token) {
        console.warn('[Mini] BYOK status: no Clerk token');
        setByokSettings(null);
        return null;
      }
      const status = await fetchMiniStatus(token);
      if (!status?.byokConfigured) {
        setByokSettings(null);
        return null;
      }
      const next: MiniByokSettings = {
        activeProvider: (status.activeProvider ?? 'grok') as AIProvider,
        apiKey: 'server-side',
        model: status.model ?? 'grok-4',
      };
      setByokSettings(next);
      return next;
    } catch (e) {
      console.error('[Mini] BYOK status probe failed:', e);
      setByokSettings(null);
      return null;
    }
  }, [isSignedIn, getClerkToken]);

  // Keep Mini instantly synced whenever the user switches default provider/model in BLXCKCHAT UI
  useEffect(() => {
    if (!isSignedIn || typeof window === 'undefined') return;
    let lastProbeAt = 0;
    const refreshIfStale = () => {
      const now = Date.now();
      if (now - lastProbeAt < 3000) return;
      lastProbeAt = now;
      void fetchByok();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshIfStale();
    };
    window.addEventListener('focus', refreshIfStale);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', refreshIfStale);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isSignedIn, fetchByok]);

  const patchConversationMessages = (
    conversationId: string,
    updater: (messages: AgentMessage[]) => AgentMessage[],
  ) => {
    setCurrentConversation((curr) => {
      if (!curr || curr.id !== conversationId) return curr;
      const messages = updater(curr.messages);
      return { ...curr, messages, updatedAt: new Date().toISOString() };
    });
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== conversationId) return c;
        const messages = updater(c.messages);
        return { ...c, messages, updatedAt: new Date().toISOString() };
      }),
    );
  };

  const streamAssistantReply = async (
    conversation: AgentConversation,
    historyMessages: AgentMessage[],
    systemPrompt: string,
    assistantMeta: Record<string, unknown> = {},
  ): Promise<{ conversation: AgentConversation; responseContent: string }> => {
    const token = await getClerkToken();
    if (!token) {
      throw new Error('NOT_AUTHENTICATED');
    }

    const assistantId = uuidv4();
    const placeholder: AgentMessage = {
      id: assistantId,
      content: '',
      role: 'assistant',
      timestamp: new Date().toISOString(),
      isStreaming: true,
      metadata: assistantMeta,
    };

    const withPlaceholder: AgentConversation = {
      ...conversation,
      messages: [...historyMessages, placeholder],
      updatedAt: new Date().toISOString(),
    };

    setCurrentConversation(withPlaceholder);
    setConversations((prev) =>
      prev.map((c) => (c.id === withPlaceholder.id ? withPlaceholder : c)),
    );

    try {
      const responseContent = await streamViaBlxckchat(
        token,
        historyMessages,
        systemPrompt,
        (partial) => {
          patchConversationMessages(conversation.id, (messages) =>
            messages.map((m) =>
              m.id === assistantId
                ? { ...m, content: partial, isStreaming: true }
                : m,
            ),
          );
        },
        undefined,
        connectionContactId || undefined,
        nativeProvider,
      );

      const finalConversation: AgentConversation = {
        ...withPlaceholder,
        messages: withPlaceholder.messages.map((m) =>
          m.id === assistantId
            ? { ...m, content: responseContent, isStreaming: false }
            : m,
        ),
        updatedAt: new Date().toISOString(),
      };

      setCurrentConversation(finalConversation);
      setConversations((prev) =>
        prev.map((c) => (c.id === finalConversation.id ? finalConversation : c)),
      );

      return { conversation: finalConversation, responseContent };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'AI request failed';
      const failedConversation: AgentConversation = {
        ...withPlaceholder,
        messages: withPlaceholder.messages.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: `💕 Oops: ${message}\n\nPlease try again. ♡`,
                isStreaming: false,
              }
            : m,
        ),
        updatedAt: new Date().toISOString(),
      };

      setCurrentConversation(failedConversation);
      setConversations((prev) =>
        prev.map((c) => (c.id === failedConversation.id ? failedConversation : c)),
      );

      throw error;
    }
  };

  const getActiveAgentContext = useCallback(() => {
    if (!activeAgent || activeAgent === 'solomon') {
      return { id: 'solomon', name: solomon.name, systemPrompt: solomon.systemPrompt };
    }
    const agent = specializedAgents.find((a) => a.id === activeAgent);
    const grounded = agent?.id ? groundedPromptsRef.current.get(agent.id) : undefined;
    return {
      id: agent?.id ?? activeAgent,
      name: agent?.name ?? 'AI Agent',
      systemPrompt: grounded ?? agent?.systemPrompt ?? '',
    };
  }, [activeAgent, solomon, specializedAgents]);

  useEffect(() => { void fetchByok(); }, [fetchByok]);

  // Add notification helper function
  const showNotification = (notification: { type: string; message: string; duration: number }) => {
    console.log(`Notification (${notification.type}): ${notification.message}`);
  };

  // Initialize agents based on team structure
  const initializeAgents = async () => {
    setIsLoading(true);
    try {
      // Seeking preference from Clerk (man|woman|both) — tailor Biblical divinities + dating pool.
      // Lil' Bible always included; without seeking, only Lil' Bible (no full roster dump).
      const seekingRaw = user?.unsafeMetadata?.seeking;
      const seeking =
        typeof seekingRaw === "string" ? seekingRaw : null;

      const predefinedAgents = filterPersonasBySeeking(
        getAllSpecializedAgents().map((a) => ({
          ...a,
          slug: a.veilSlug,
        })),
        seeking,
      );
      setSpecializedAgents(predefinedAgents);

      const datingAgents = filterPersonasBySeeking(
        getAllDatingProfileAgents(),
        seeking,
      );
      setDatingProfileAgents(datingAgents);

      // Set active agent (Divinity) before greeting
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
      if (initialAgent) {
        void resolveAgentSystemPrompt(initialAgent);
      }

      if (conversations.length === 0) {
        const divinity = specializedAgents.find((a) => a.id === initialAgent);
        const greeting = createDefaultConversation(divinity?.name ?? 'AI Agent');
        greeting.agentId = initialAgent;
        setConversations([greeting]);
        setCurrentConversation(greeting);
      }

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

  // Derive a concise title from the first user prompt
  const deriveConversationTitle = (prompt: string): string => {
    const clean = prompt
      .replace(/^(pull up|can you|please|hey|hi|hello)\s+/i, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return 'New Conversation';
    if (clean.length <= 44) return clean;
    const cut = clean.slice(0, 44);
    const lastSpace = cut.lastIndexOf(' ');
    return `${lastSpace > 20 ? cut.slice(0, lastSpace) : cut}…`;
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
          content: `Hello! I am ${agentName}, a Divinity of the JEXXXUS empire. How can I help you today?`,
          role: 'assistant',
          timestamp: now
        }
      ],
      createdAt: now,
      updatedAt: now
    };
  };

  const ensureConversationSynced = async (
    conversation: AgentConversation,
  ): Promise<AgentConversation> => {
    if (!isSignedIn || conversation.blxckchatChatId) return conversation;
    const token = await getClerkToken();
    if (!token) return conversation;

    const ctx = getActiveAgentContext();
    const project = await blxckchatBridge.ensureAgentProject(
      token,
      ctx.name,
      ctx.systemPrompt,
    );
    if (!project) return conversation;

    const remote = await blxckchatBridge.createChat(
      token,
      project.id,
      conversation.title,
      conversation.messages,
      ctx.id,
    );
    if (!remote) return conversation;

    setConversations((prev) =>
      prev.map((c) => (c.id === conversation.id ? remote : c)),
    );
    if (currentConversation?.id === conversation.id) {
      setCurrentConversation(remote);
    }
    return remote;
  };

  const syncConversationToBlxckchat = async (conversation: AgentConversation) => {
    if (!isSignedIn) return;
    const token = await getClerkToken();
    if (!token) return;
    const synced = await ensureConversationSynced(conversation);
    await blxckchatBridge.syncConversation(token, synced);
  };

  // Create a new conversation and return the created object (avoids stale React state in send paths)
  const createNewConversationRecord = async (agentNameInput?: string | any): Promise<AgentConversation> => {
    const agentName = typeof agentNameInput === 'string' ? agentNameInput : undefined;
    const ctx = getActiveAgentContext();
    const resolvedName = agentName ?? ctx.name;
    const localConversation = createDefaultConversation(resolvedName);
    localConversation.agentId = ctx.id;

    let synced = localConversation;
    if (isSignedIn) {
      const token = await getClerkToken();
      if (token) {
        const project = await blxckchatBridge.ensureAgentProject(
          token,
          resolvedName,
          ctx.systemPrompt,
        );
        if (project) {
          const remote = await blxckchatBridge.createChat(
            token,
            project.id,
            localConversation.title,
            localConversation.messages,
            ctx.id,
          );
          if (remote) synced = remote;
        }
      }
    }

    setConversations((prev) =>
      sortConversationsByRecent([synced, ...prev.filter((c) => c.id !== synced.id)]),
    );
    setCurrentConversation(synced);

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

    return synced;
  };

  // Create a new conversation
  const createNewConversation = async (agentNameInput?: string | any): Promise<string> => {
    const created = await createNewConversationRecord(agentNameInput);
    return created.id;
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
  const toggleChatWidget = (forceState?: boolean | any) => {
    const newState = typeof forceState === 'boolean' ? forceState : !isOpen;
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
    if (agentId && agentId !== 'solomon') {
      void resolveAgentSystemPrompt(agentId);
    }
    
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
      
      // Signed-in: useEffect([userId, activeAgent]) loads this Divinity's BLXCKCHAT project chats.
      if (!userId) {
        const agentConvs = sortConversationsByRecent(
          conversations.filter((c) => (c.agentId || 'solomon') === agentId),
        );
        if (agentConvs.length > 0) {
          setCurrentConversation(agentConvs[0]);
        } else {
          const specialized = specializedAgents.find((a) => a.id === agentId);
          const agentName =
            agentId === 'solomon' ? solomon.name : specialized?.name ?? 'AI Agent';
          void createNewConversation(agentName);
        }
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
    setIsLoading(true);

    try {
      const activeConversation = currentConversation ?? (await createNewConversationRecord());

      // Add user message to conversation
      const userMessage: AgentMessage = {
        id: uuidv4(),
        content: message,
        role: 'user',
        timestamp: new Date().toISOString()
      };

      // Update conversation with user message & auto-name if still default
      const currentTitle = activeConversation.title;
      const nextTitle =
        !currentTitle ||
        currentTitle === 'New Conversation' ||
        currentTitle === 'New Chat'
          ? deriveConversationTitle(message)
          : currentTitle;

      const updatedConversation = {
        ...activeConversation,
        title: nextTitle,
        messages: [...activeConversation.messages, userMessage],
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
      void persistConversation(updatedConversation, 'solomon').catch(() => {});
      void syncConversationToBlxckchat(updatedConversation);

      try {
        const { conversation: finalConversation, responseContent } =
          await streamAssistantReply(
            updatedConversation,
            updatedConversation.messages,
            solomon.systemPrompt,
          );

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

        try {
          await persistConversation(finalConversation, 'solomon');
        } catch (error) {
          console.error('Auto-save of conversation failed:', error);
        }
        void syncConversationToBlxckchat(finalConversation);

      } catch (apiError) {
        const errMsg = apiError instanceof Error ? apiError.message : '';
        if (
          errMsg.includes('BYOK') ||
          errMsg.includes('API key') ||
          errMsg.includes('NOT_AUTHENTICATED') ||
          errMsg.includes('Unauthorized')
        ) {
          setIsLoading(false);
          const errorMsg: AgentMessage = {
            id: uuidv4(),
            content: BYOK_SETUP_MESSAGE,
            role: 'assistant',
            timestamp: new Date().toISOString(),
          };
          const errorConversation = {
            ...updatedConversation,
            messages: [...updatedConversation.messages, errorMsg],
            updatedAt: new Date().toISOString(),
          };
          setCurrentConversation(errorConversation);
          setConversations((prev) =>
            prev.map((c) => (c.id === errorConversation.id ? errorConversation : c)),
          );
          void syncConversationToBlxckchat(errorConversation);
          return;
        }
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
    setIsLoading(true);

    try {
      // Find the agent
      const agent = specializedAgents.find(a => a.id === agentId);
      if (!agent) {
        throw new Error('Agent not found');
      }

      const activeConversation = currentConversation ?? (await createNewConversationRecord(agent.name));

      // Add user message to conversation
      const userMessage: AgentMessage = {
        id: uuidv4(),
        content: message,
        role: 'user',
        timestamp: new Date().toISOString()
      };

      // Update conversation with user message & auto-name if still default
      const currentTitle = activeConversation.title;
      const nextTitle =
        !currentTitle ||
        currentTitle === 'New Conversation' ||
        currentTitle === 'New Chat'
          ? deriveConversationTitle(message)
          : currentTitle;

      const updatedConversation = {
        ...activeConversation,
        title: nextTitle,
        messages: [...activeConversation.messages, userMessage],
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
      void persistConversation(updatedConversation, agentId).catch(() => {});
      void syncConversationToBlxckchat(updatedConversation);

      try {
        const systemPrompt = await resolveAgentSystemPrompt(agentId);
        const { conversation: finalConversation, responseContent } =
          await streamAssistantReply(
            updatedConversation,
            updatedConversation.messages,
            systemPrompt,
            { agent: agent.id, department: agent.department },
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
          await persistConversation(finalConversation, agentId);
        } catch (error) {
          console.error('Auto-save of conversation failed:', error);
        }
        void syncConversationToBlxckchat(finalConversation);

      } catch (apiError) {
        const errMsg = apiError instanceof Error ? apiError.message : '';
        if (
          errMsg.includes('BYOK') ||
          errMsg.includes('API key') ||
          errMsg.includes('NOT_AUTHENTICATED') ||
          errMsg.includes('Unauthorized')
        ) {
          setIsLoading(false);
          const errorMsg: AgentMessage = {
            id: uuidv4(),
            content: BYOK_SETUP_MESSAGE,
            role: 'assistant',
            timestamp: new Date().toISOString(),
          };
          const errorConversation = {
            ...updatedConversation,
            messages: [...updatedConversation.messages, errorMsg],
            updatedAt: new Date().toISOString(),
          };
          setCurrentConversation(errorConversation);
          setConversations((prev) =>
            prev.map((c) => (c.id === errorConversation.id ? errorConversation : c)),
          );
          void syncConversationToBlxckchat(errorConversation);
          return;
        }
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
    setIsLoading(true);

    try {
      // Find the agent
      const agent = datingProfileAgents.find(a => a.id === agentId);
      if (!agent) {
        throw new Error('Agent not found');
      }

      const activeConversation = currentConversation ?? (await createNewConversationRecord(agent.name));

      // Add user message to conversation
      const userMessage: AgentMessage = {
        id: uuidv4(),
        content: message,
        role: 'user',
        timestamp: new Date().toISOString()
      };

      // Update conversation with user message & auto-name if still default
      const currentTitle = activeConversation.title;
      const nextTitle =
        !currentTitle ||
        currentTitle === 'New Conversation' ||
        currentTitle === 'New Chat'
          ? deriveConversationTitle(message)
          : currentTitle;

      const updatedConversation = {
        ...activeConversation,
        title: nextTitle,
        messages: [...activeConversation.messages, userMessage],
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
      void persistConversation(updatedConversation, agentId).catch(() => {});
      void syncConversationToBlxckchat(updatedConversation);

      try {
        const { conversation: finalConversation, responseContent } =
          await streamAssistantReply(
            updatedConversation,
            updatedConversation.messages,
            agent.systemPrompt,
            { agent: agent.id, gender: agent.gender },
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
          await persistConversation(finalConversation, agentId);
        } catch (error) {
          console.error('Auto-save of conversation failed:', error);
        }
        void syncConversationToBlxckchat(finalConversation);

      } catch (apiError) {
        const errMsg = apiError instanceof Error ? apiError.message : '';
        if (
          errMsg.includes('BYOK') ||
          errMsg.includes('API key') ||
          errMsg.includes('NOT_AUTHENTICATED') ||
          errMsg.includes('Unauthorized')
        ) {
          setIsLoading(false);
          const errorMsg: AgentMessage = {
            id: uuidv4(),
            content: BYOK_SETUP_MESSAGE,
            role: 'assistant',
            timestamp: new Date().toISOString(),
          };
          const errorConversation = {
            ...updatedConversation,
            messages: [...updatedConversation.messages, errorMsg],
            updatedAt: new Date().toISOString(),
          };
          setCurrentConversation(errorConversation);
          setConversations((prev) =>
            prev.map((c) => (c.id === errorConversation.id ? errorConversation : c)),
          );
          void syncConversationToBlxckchat(errorConversation);
          return;
        }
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

  // Load conversations from BLXCKCHAT project folder for the active Divinity
  const loadUserConversations = async (_userId: string): Promise<void> => {
    setIsLoading(true);
    try {
      const ctx = getActiveAgentContext();
      let userConversations: AgentConversation[] = [];

      if (isSignedIn) {
        const token = await getClerkToken();
        if (token) {
          userConversations = await blxckchatBridge.loadConversationsForAgent(
            token,
            ctx.name,
            ctx.id,
            ctx.systemPrompt,
          );
        }
      }

      if (userConversations.length > 0) {
        const sorted = sortConversationsByRecent(userConversations);
        setConversations(sorted);
        setCurrentConversation(sorted[0]);
      } else {
        const greeting = createDefaultConversation(ctx.name);
        greeting.agentId = ctx.id;
        setConversations([greeting]);
        setCurrentConversation(greeting);
      }

      try {
        await agentAnalyticsService.trackInteraction(
          _userId,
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
      const ctx = getActiveAgentContext();
      const fallback = createDefaultConversation(ctx.name);
      fallback.agentId = ctx.id;
      setConversations([fallback]);
      setCurrentConversation(fallback);
    } finally {
      setIsLoading(false);
    }
  };

  // Delete a conversation (BLXCKCHAT + local)
  const deleteConversation = async (conversationId: string): Promise<void> => {
    try {
      const target = conversations.find((c) => c.id === conversationId);
      const token = isSignedIn ? await getClerkToken() : null;
      if (token && target?.blxckchatChatId) {
        await blxckchatBridge.deleteChat(token, target.blxckchatChatId);
      }
      if (token) {
        await conversationPersistenceService.deleteConversation(conversationId, token).catch(() => {});
      }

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

  const renameConversation = async (conversationId: string, newTitle: string) => {
    const trimmed = newTitle.trim();
    if (!trimmed) return;

    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, title: trimmed } : c))
    );
    if (currentConversation?.id === conversationId) {
      setCurrentConversation((prev) => (prev ? { ...prev, title: trimmed } : null));
    }

    const target = conversations.find((c) => c.id === conversationId);
    const chatId = target?.blxckchatChatId ?? conversationId;
    if (isSignedIn) {
      const token = await getClerkToken();
      if (token) {
        await blxckchatBridge.renameChat(token, chatId, trimmed);
      }
    }
  };

  // NEW METHOD: Save current conversation
  const saveCurrentConversation = async (): Promise<void> => {
    if (!currentConversation) return;

    try {
      await persistConversation(currentConversation, activeAgent || 'solomon');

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
      const convStats = await conversationPersistenceService.getConversationStats();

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

  // Re-tailor divinities + dating pool when Clerk seeking preference becomes available / changes.
  useEffect(() => {
    const seeking =
      typeof user?.unsafeMetadata?.seeking === "string"
        ? user.unsafeMetadata.seeking
        : null;
    setSpecializedAgents(
      filterPersonasBySeeking(
        getAllSpecializedAgents().map((a) => ({ ...a, slug: a.veilSlug })),
        seeking,
      ),
    );
    setDatingProfileAgents(
      filterPersonasBySeeking(getAllDatingProfileAgents(), seeking),
    );
  }, [user?.id, user?.unsafeMetadata?.seeking]);

  useEffect(() => {
    if (!userId) return;
    loadUserConversations(userId).catch(error => {
      console.error('Failed to load conversations for signed-in user:', error);
    });
    void fetchByok();
  }, [userId, activeAgent]); // eslint-disable-line react-hooks/exhaustive-deps;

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
    connectionContactId,
    connectionOptions,
    setConnectionContactId,
    nativeProvider,
    setNativeProvider,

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
    refreshByok: async () => { await fetchByok(); },
    byokSettings,
    clearError: () => setError(null),

    // Dating profile specific actions
    getDatingProfileAgentsByGender: (gender: Gender) => {
      // Prefer full roster filtered by seeking/gender so Lil' Bible is never dropped.
      return filterPersonasBySeeking(getAllDatingProfileAgents(), gender);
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