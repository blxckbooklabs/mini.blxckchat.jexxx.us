"use client";
import React, { useState } from 'react';
import { useAgent } from '../../contexts/AgentContext';
import { ChatCircleIcon } from './ChatCircleIcon';
import { MessageBubble } from './MessageBubble';
import { AgentAvatar } from './AgentAvatar';

export const ChatbotWidget: React.FC = () => {
  const {
    isOpen,
    toggleChatWidget,
    activeAgent,
    solomon,
    specializedAgents,
    currentConversation,
    sendMessageToSolomon,
    sendMessageToSpecializedAgent,
    selectAgent,
    isLoading,
    createNewConversation,
    conversations,
    selectConversation
  } = useAgent();

  const [message, setMessage] = useState('');
  const [showAgentSelector, setShowAgentSelector] = useState(false);

  // Handle sending a message
  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!message.trim()) return;
    
    // Determine which agent to send the message to
    if (!activeAgent || activeAgent === 'solomon') {
      sendMessageToSolomon(message);
    } else {
      sendMessageToSpecializedAgent(activeAgent, message);
    }
    
    // Clear the input field
    setMessage('');
  };

  // Handle agent selection
  const handleAgentSelect = (agentId: string) => {
    selectAgent(agentId);
    setShowAgentSelector(false);
  };

  // Get current agent name
  const getCurrentAgentName = () => {
    if (!activeAgent || activeAgent === 'solomon') {
      return solomon.name;
    }
    return specializedAgents.find(a => a.id === activeAgent)?.name || 'AI Agent';
  };

  // Get current agent avatar
  const getCurrentAgentAvatar = () => {
    if (!activeAgent || activeAgent === 'solomon') {
      return solomon.avatar;
    }
    return specializedAgents.find(a => a.id === activeAgent)?.avatar;
  };

  // Render the closed widget (just the icon)
  if (!isOpen) {
    return (
      <div 
        className="fixed bottom-6 right-6 z-50 cursor-pointer"
        role="button"
        tabIndex={0}
        aria-label="Open chat"
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleChatWidget(); } }}
        onClick={toggleChatWidget}
      >
        <div className="bg-primary text-white rounded-full p-4 shadow-lg hover:bg-primary-dark transition-colors">
          <ChatCircleIcon className="w-6 h-6" />
        </div>
      </div>
    );
  }

  // Render the open chat widget
  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col bg-white rounded-lg shadow-xl w-96 h-[32rem] max-h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="bg-primary text-white p-4 rounded-t-lg flex justify-between items-center">
        <div className="flex items-center">
          <AgentAvatar 
            src={getCurrentAgentAvatar()}
            name={getCurrentAgentName()}
            size="sm"
          />
          <h3 className="font-semibold ml-2">{getCurrentAgentName()}</h3>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setShowAgentSelector(prev => !prev)}
            className="p-2 rounded-full hover:bg-primary-dark transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path d="M8 9a3 3 0 100-6 3 3 0 000 6zM8 11a6 6 0 016 6H2a6 6 0 016-6zM16 7a1 1 0 10-2 0v1h-1a1 1 0 100 2h1v1a1 1 0 102 0v-1h1a1 1 0 100-2h-1V7z" />
            </svg>
          </button>
          <button aria-label="New conversation"
            onClick={createNewConversation}
            className="p-2 rounded-full hover:bg-primary-dark transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
            </svg>
          </button>
          <button aria-label="Close chat"
            onClick={toggleChatWidget}
            className="p-2 rounded-full hover:bg-primary-dark transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
      </div>

      {/* Agent Selector Dropdown */}
      {showAgentSelector && (
        <div className="absolute top-16 right-4 bg-white rounded-lg shadow-lg z-10 w-48 p-2 border border-gray-200">
          <div className="font-semibold px-3 py-2 text-gray-700 border-b">Select an agent</div>
          <div className="max-h-60 overflow-y-auto">
            <button
              onClick={() => handleAgentSelect('solomon')}
              className={`w-full text-left px-3 py-2 hover:bg-gray-100 rounded flex items-center ${
                !activeAgent || activeAgent === 'solomon' ? 'bg-gray-100' : ''
              }`}
            >
              <AgentAvatar 
                src={solomon.avatar}
                name={solomon.name}
                size="xs"
              />
              <span className="ml-2">{solomon.name}</span>
            </button>
            {specializedAgents.map(agent => (
              <button
                key={agent.id}
                onClick={() => handleAgentSelect(agent.id)}
                className={`w-full text-left px-3 py-2 hover:bg-gray-100 rounded flex items-center ${
                  activeAgent === agent.id ? 'bg-gray-100' : ''
                }`}
              >
                <AgentAvatar 
                  src={agent.avatar}
                  name={agent.name}
                  size="xs"
                />
                <span className="ml-2">{agent.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Conversation Selector */}
      <div className="border-b p-2 flex space-x-1 overflow-x-auto hide-scrollbar">
        {conversations.map(conv => (
          <button
            key={conv.id}
            onClick={() => selectConversation(conv.id)}
            className={`px-3 py-1 rounded-full text-sm whitespace-nowrap ${
              currentConversation?.id === conv.id
                ? 'bg-primary text-white'
                : 'bg-gray-100 hover:bg-gray-200'
            }`}
          >
            {conv.title}
          </button>
        ))}
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {currentConversation?.messages.map(msg => (
          <MessageBubble
            key={msg.id}
            message={msg}
            agentName={msg.role === 'assistant' ? getCurrentAgentName() : 'You'}
            agentAvatar={msg.role === 'assistant' ? getCurrentAgentAvatar() : undefined}
          />
        ))}
        {isLoading && (
          <div className="flex items-center space-x-2 p-4">
            <div className="animate-pulse flex space-x-1">
              <div className="h-2 w-2 bg-gray-400 rounded-full"></div>
              <div className="h-2 w-2 bg-gray-400 rounded-full"></div>
              <div className="h-2 w-2 bg-gray-400 rounded-full"></div>
            </div>
            <span className="text-sm text-gray-500">Solomon is thinking...</span>
          </div>
        )}
      </div>

      {/* Input Area */}
      <form onSubmit={handleSendMessage} className="border-t p-4 flex">
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Type your message..."
          className="flex-1 border rounded-l-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary"
          disabled={isLoading}
        />
        <button aria-label="Send message"
          type="submit"
          className="bg-primary text-white rounded-r-lg px-4 py-2 hover:bg-primary-dark transition-colors disabled:bg-gray-400"
          disabled={!message.trim() || isLoading}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </button>
      </form>
    </div>
  );
};
