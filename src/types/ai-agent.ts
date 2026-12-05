// Types for the AI agent system
import { Department, TeamRole } from './team';

// AI Agent types
export type AgentType = 'solomon' | 'specialized' | 'team' | 'dating-profile';

// Gender type for dating profiles
export type Gender = 'male' | 'female' | 'non-binary';

// AI Model Provider
export type AIProvider = 'grok' | 'openai';

// Agent Message structure
export type AgentMessage = {
  id: string;
  content: string;
  role: 'user' | 'assistant' | 'system';
  timestamp: string;
  isStreaming?: boolean;
  metadata?: Record<string, any>;
};

// Agent Conversation with history
export type AgentConversation = {
  id: string;
  title: string;
  messages: AgentMessage[];
  createdAt: string;
  updatedAt: string;
  blxckchatProjectId?: string;
  blxckchatChatId?: string;
  agentId?: string;
};

// Specialized Agent Configuration
export type SpecializedAgent = {
  id: string;
  name: string;
  department: Department;
  role: TeamRole['title'];
  systemPrompt: string;
  /** VEIL author slug for article grounding */
  veilSlug?: string;
  avatar?: string;
  isActive: boolean;
  /** Biblical divinity gender — used for seeking-preference filters */
  gender?: Gender;
};

// Main Solomon Agent Configuration
export type SolomonAgent = {
  id: string;
  name: string;
  systemPrompt: string;
  avatar?: string;
  isActive: boolean;
  model: string;
  provider: AIProvider;
};

// Dating Profile Agent Configuration
export type DatingProfileAgent = {
  id: string;
  name: string;
  gender: Gender;
  age: number;
  occupation: string;
  interests: string[];
  bio: string;
  systemPrompt: string;
  avatar: string;
  isActive: boolean;
  model: string;
  provider: AIProvider;
  conversationStarters: string[];
  featureGuidance: {
    relationshipTracking: string;
    journaling: string;
    analytics: string;
    networking: string;
  };
};

// Agent State
export interface AgentState {
  solomon: SolomonAgent;
  specializedAgents: SpecializedAgent[];
  datingProfileAgents: DatingProfileAgent[];
  currentConversation: AgentConversation | null;
  conversations: AgentConversation[];
  activeAgent: string | null;
  isOpen: boolean;
  isLoading: boolean;
  error: string | null;
}

// Agent Actions
export interface AgentActions {
  initializeAgents: () => Promise<void>;
  sendMessageToSolomon: (message: string) => Promise<void>;
  sendMessageToSpecializedAgent: (agentId: string, message: string) => Promise<void>;
  sendMessageToDatingProfileAgent: (agentId: string, message: string) => Promise<void>;
  createNewConversation: (agentName?: string | any) => Promise<string>;
  selectConversation: (conversationId: string) => void;
  toggleChatWidget: (forceState?: boolean | any) => void;
  selectAgent: (agentId: string | null) => void;
  
  // New persistence actions
  loadUserConversations: (userId: string) => Promise<void>;
  deleteConversation: (conversationId: string) => Promise<void>;
  renameConversation: (conversationId: string, newTitle: string) => Promise<void>;
  saveCurrentConversation: () => Promise<void>;
  
  // Analytics actions
  getAgentUsageStats: (userId: string) => Promise<{
    messagesSent: number;
    messagesReceived: number;
    mostUsedAgent: { agentId: string; useCount: number } | null;
  }>;

  // Dating profile specific actions
  getDatingProfileAgentsByGender: (gender: Gender) => DatingProfileAgent[];
  selectDatingProfileAgent: (agentId: string) => void;
}
