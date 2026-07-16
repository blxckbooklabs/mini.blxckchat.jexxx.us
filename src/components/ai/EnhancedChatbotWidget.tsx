"use client";

import React, { useState, useRef, useEffect } from 'react';
import { useAgent } from '../../contexts/AgentContext';
import { ChatCircleIcon } from './ChatCircleIcon';
import { AgentAvatar } from './AgentAvatar';
import { EnhancedAgentSelector } from './EnhancedAgentSelector';
import { useAuth, useUser, SignInButton } from '@clerk/nextjs';
import { motion, AnimatePresence } from 'framer-motion';

// Import the enhanced message bubble component
const MessageBubble = React.lazy(() => 
  import('./EnhancedMessageBubble').then(module => ({ 
    default: module.MessageBubble 
  }))
);

export const EnhancedChatbotWidget: React.FC = () => {
  const {
    isOpen,
    toggleChatWidget,
    activeAgent,
    solomon,
    specializedAgents,
    currentConversation,
    sendMessageToSolomon,
    sendMessageToSpecializedAgent,
    isLoading,
    createNewConversation,
    conversations,
    selectConversation,
    deleteConversation,
    renameConversation,
    saveCurrentConversation
  } = useAgent();

  const { isSignedIn } = useAuth();
  const { user } = useUser();

  const [message, setMessage] = useState('');
  const [showAgentSelector, setShowAgentSelector] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [showConversationMenu, setShowConversationMenu] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);
  
  // Ref for auto-scrolling chat
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Handle sending a message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!message.trim()) return;
    
    // Show typing indicator immediately
    setIsTyping(true);
    
    // Determine which agent to send the message to
    try {
      if (!activeAgent || activeAgent === 'solomon') {
        await sendMessageToSolomon(message);
      } else {
        await sendMessageToSpecializedAgent(activeAgent, message);
      }
    } finally {
      // Ensure typing indicator is removed even if there's an error
      setIsTyping(false);
    }
    
    // Clear the input field
    setMessage('');
  };

  // Removed unused handleAgentSelect function

  // Get current agent info
  const getCurrentAgent = () => {
    if (!activeAgent || activeAgent === 'solomon') {
      return solomon;
    }
    return specializedAgents.find(a => a.id === activeAgent);
  };

  // Toggle conversation menu
  const toggleConversationMenu = (conversationId: string | null) => {
    setShowConversationMenu(prev => prev === conversationId ? null : conversationId);
  };

  // Handle conversation deletion
  const handleDeleteConversation = async (conversationId: string) => {
    if (window.confirm('Are you sure you want to delete this conversation?')) {
      await deleteConversation(conversationId);
      setShowConversationMenu(null);
    }
  };

  // Handle conversation rename — starts inline edit mode
  const handleStartRename = (conversationId: string, currentTitle: string) => {
    setRenamingId(conversationId);
    setRenameValue(currentTitle);
    setShowConversationMenu(null);
  };

  // Commit rename
  const handleCommitRename = (conversationId: string) => {
    if (renameValue.trim()) renameConversation(conversationId, renameValue.trim());
    setRenamingId(null);
  };

  // Save current conversation
  const handleSaveConversation = async () => {
    await saveCurrentConversation();
  };

  // Click-outside to dismiss menu
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowConversationMenu(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentConversation?.messages]);

  // Get current agent details
  const currentAgent = getCurrentAgent();
  const agentName = currentAgent?.name || 'AI Agent';
  const agentAvatar = currentAgent?.avatar;

  return (
    <>
      <AnimatePresence>
        {!isOpen ? (
          <motion.div 
            key="chat-icon"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-6 right-6 z-[120] cursor-pointer"
            onClick={toggleChatWidget}
          >
            <div className="bg-pink-500 text-white rounded-full p-4 shadow-lg hover:bg-pink-600 transition-colors">
              <ChatCircleIcon className="w-6 h-6" />
            </div>
          </motion.div>
        ) : (
          <motion.div 
            key="chat-widget"
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-6 right-6 z-[120] flex flex-col bg-card text-foreground rounded-lg shadow-xl w-96 h-[32rem] max-h-[calc(100vh-4rem)] overflow-hidden border border-border/20"
          >
            {/* Header */}
            <div className="bg-pink-500 text-white p-4 rounded-t-lg flex justify-between items-center">
              <div className="flex items-center cursor-pointer" onClick={() => setShowAgentSelector(true)}>
                <AgentAvatar 
                  src={agentAvatar}
                  name={agentName}
                  size="sm"
                />
                <h3 className="font-semibold ml-2">{agentName}</h3>
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={createNewConversation}
            className="p-2 rounded-full hover:bg-primary-dark transition-colors" 
            title="New conversation"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
            </svg>
          </button>
          <button
            onClick={toggleChatWidget}
            className="p-2 rounded-full hover:bg-primary-dark transition-colors"
            title="Close"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
      </div>

      {/* Agent Selector Modal */}
      <AnimatePresence>
        {showAgentSelector && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 z-[130] flex items-center justify-center backdrop-blur-sm"
            onClick={() => setShowAgentSelector(false)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 15, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 15, opacity: 0 }}
              transition={{ type: "spring", duration: 0.3 }}
              className="relative"
              onClick={(e) => e.stopPropagation()}
            >
              <EnhancedAgentSelector onClose={() => setShowAgentSelector(false)} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {!isSignedIn ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
          <ChatCircleIcon className="w-16 h-16 text-pink-500 mb-2 opacity-80" />
          <h3 className="text-xl font-semibold text-foreground">Sign in to access BLXCKCHAT</h3>
          <p className="text-muted-foreground text-sm max-w-[250px]">
            Log in to chat with Divinities and explore the JEXXXUS ecosystem.
          </p>
          <SignInButton mode="modal" forceRedirectUrl="https://blxckchat.jexxx.us/chat">
            <button className="mt-4 px-6 py-3 bg-pink-500 text-white font-medium rounded-lg shadow hover:bg-pink-600 transition-colors">
              Sign Up / Sign In
            </button>
          </SignInButton>
        </div>
      ) : (
        <>
          {/* Conversation Selector */}
          <div className="border-b p-2 flex space-x-1 overflow-x-auto hide-scrollbar" ref={menuRef}>
            {conversations.map(conv => (
              <div key={conv.id} className="relative flex items-center">
                {/* Conversation select pill */}
                {renamingId === conv.id ? (
                  <input
                    autoFocus
                    value={renameValue}
                    onChange={e => setRenameValue(e.target.value)}
                    onBlur={() => handleCommitRename(conv.id)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') handleCommitRename(conv.id);
                      if (e.key === 'Escape') setRenamingId(null);
                    }}
                    className="px-3 py-1 rounded-full text-sm bg-pink-500 text-white border-transparent outline-none w-36"
                  />
                ) : (
                  <button
                    onClick={() => selectConversation(conv.id)}
                    className={`px-3 py-1 rounded-full text-sm whitespace-nowrap border border-border/30 ${
                      currentConversation?.id === conv.id
                        ? 'bg-pink-500 text-white border-transparent'
                        : 'bg-muted hover:bg-muted/80 text-foreground'
                    }`}
                  >
                    {conv.title}
                  </button>
                )}

                {/* Three-dot CRUD button — sibling to pill, not inside it */}
                <button
                  className="ml-0.5 p-1 hover:bg-muted rounded-full flex-shrink-0"
                  title="Conversation options"
                  onClick={e => {
                    e.stopPropagation();
                    toggleConversationMenu(conv.id);
                  }}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-muted-foreground" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M6 10a2 2 0 11-4 0 2 2 0 014 0zM12 10a2 2 0 11-4 0 2 2 0 014 0zM16 12a2 2 0 100-4 2 2 0 000 4z" />
                  </svg>
                </button>

                {/* Dropdown menu */}
                {showConversationMenu === conv.id && (
                  <div className="absolute top-8 left-0 z-10 bg-card text-foreground rounded-lg shadow-lg py-1 min-w-[120px] animate-fade-in border border-border/40">
                    <button 
                      className="px-3 py-2 hover:bg-muted w-full text-left text-sm text-foreground"
                      onClick={() => handleStartRename(conv.id, conv.title)}
                    >
                      Rename
                    </button>
                    <button 
                      className="px-3 py-2 hover:bg-muted w-full text-left text-sm text-red-500"
                      onClick={() => handleDeleteConversation(conv.id)}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {currentConversation?.messages.map(msg => (
              <React.Suspense 
                key={msg.id} 
                fallback={
                  <div className="flex items-center space-x-2 p-4">
                    <div className="animate-pulse flex space-x-1">
                      <div className="h-2 w-2 bg-gray-400 rounded-full"></div>
                      <div className="h-2 w-2 bg-gray-400 rounded-full"></div>
                      <div className="h-2 w-2 bg-gray-400 rounded-full"></div>
                    </div>
                  </div>
                }
              >
                <MessageBubble
                  message={msg}
                  agentName={msg.role === 'assistant' ? agentName : 'You'}
                  agentAvatar={msg.role === 'assistant' ? agentAvatar : undefined}
                />
              </React.Suspense>
            ))}
            
            {/* Typing indicator */}
            {isTyping && (
              <React.Suspense fallback={
                <div className="flex items-center space-x-2 p-4">
                  <div className="animate-pulse flex space-x-1">
                    <div className="h-2 w-2 bg-gray-400 rounded-full"></div>
                    <div className="h-2 w-2 bg-gray-400 rounded-full"></div>
                    <div className="h-2 w-2 bg-gray-400 rounded-full"></div>
                  </div>
                </div>
              }>
                <MessageBubble
                  message={{
                    id: 'typing-indicator',
                    content: '',
                    role: 'assistant',
                    timestamp: new Date().toISOString()
                  }}
                  agentName={agentName}
                  agentAvatar={agentAvatar}
                  isTyping={true}
                />
              </React.Suspense>
            )}
            
            {/* Auto-scroll anchor */}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <form onSubmit={handleSendMessage} className="border-t border-border/30 p-4 flex bg-card z-10">
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Type your message..."
              className="flex-1 border border-border/30 rounded-l-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-pink-500 bg-background/50"
              disabled={isLoading || isTyping}
            />
            <button
              type="submit"
              className="bg-pink-500 text-white rounded-r-lg px-4 py-2 hover:bg-pink-600 transition-colors disabled:bg-gray-400"
              disabled={!message.trim() || isLoading || isTyping}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </form>
        </>
      )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
