"use client";
import React from 'react';
import { AgentMessage } from '../../types/ai-agent';
import { AgentAvatar } from './AgentAvatar';

interface MessageBubbleProps {
  message: AgentMessage;
  agentName: string;
  agentAvatar?: string;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ 
  message, 
  agentName,
  agentAvatar
}) => {
  const isUser = message.role === 'user';
  const time = new Date(message.timestamp).toLocaleTimeString([], { 
    hour: '2-digit', 
    minute: '2-digit' 
  });

  return (
    <div 
      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      <div className={`flex items-start max-w-[75%] ${isUser ? 'flex-row-reverse' : ''}`}>
        {/* Avatar */}
        <div className="flex-shrink-0 mt-1">
          {isUser ? (
            <div className="w-8 h-8 rounded-full bg-gray-300 flex items-center justify-center text-gray-600">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
              </svg>
            </div>
          ) : (
            <AgentAvatar 
              src={agentAvatar}
              name={agentName}
              size="sm"
            />
          )}
        </div>

        {/* Message Content */}
        <div 
          className={`mx-2 ${
            isUser 
              ? 'bg-primary text-white rounded-l-lg rounded-br-lg'
              : 'bg-gray-100 text-gray-800 rounded-r-lg rounded-bl-lg'
          } px-4 py-2 shadow-sm`}
        >
          <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">
            {agentName} • {time}
          </div>
          <div className="whitespace-pre-wrap">{message.content}</div>
        </div>
      </div>
    </div>
  );
};
