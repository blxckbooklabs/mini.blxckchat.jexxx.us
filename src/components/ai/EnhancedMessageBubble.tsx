"use client";
import React from 'react';
import { useUser } from '@clerk/nextjs';
import { AgentMessage } from '../../types/ai-agent';
import { AgentAvatar } from './AgentAvatar';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import remarkGfm from 'remark-gfm';

interface MessageBubbleProps {
  message: AgentMessage;
  agentName: string;
  agentAvatar?: string;
  isTyping?: boolean;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ 
  message, 
  agentName, 
  agentAvatar,
  isTyping = false 
}) => {
  const { user } = useUser();
  const isUser = message.role === 'user';

  // Build user display info from Clerk
  const userImageUrl = user?.imageUrl ?? undefined;
  const userDisplayName =
    user?.fullName ??
    (user?.firstName ? `${user.firstName} ${user.lastName ?? ''}`.trim() : null) ??
    user?.username ??
    'You';

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[80%] flex ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
        {!isUser && (
          <div className="mr-2 flex-shrink-0">
            <AgentAvatar 
              src={agentAvatar}
              name={agentName}
              size="sm"
            />
          </div>
        )}
        <div className={`rounded-2xl p-3 ${
          isUser ? 'bg-primary text-white' : 'bg-muted/60 dark:bg-zinc-800/80 text-foreground dark:text-zinc-100 border border-border/10'
        }`}>
          {!isUser && (
            <div className="font-semibold text-xs text-muted-foreground mb-1">
              {agentName}
            </div>
          )}
          
          {isTyping ? (
            <div className="flex items-center gap-1 text-lg py-0.5">
              <span className="animate-bounce">♡</span>
              <span className="animate-bounce" style={{ animationDelay: '0.1s' }}>💦</span>
            </div>
          ) : (
            <div className="message-content">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  code({node, className, children, ...props}: any) {
                    const match = /language-(\w+)/.exec(className || '');
                    const isInline = !(match && 
                      typeof children === 'string' && 
                      children.includes('\n'));
                    
                    return !isInline && match ? (
                      <SyntaxHighlighter
                        style={vscDarkPlus}
                        language={match[1]}
                        PreTag="div"
                        {...props}
                      >
                        {String(children).replace(/\n$/, '')}
                      </SyntaxHighlighter>
                    ) : (
                      <code className={`${className} bg-muted px-1 py-0.5 rounded text-foreground border border-border/10`} {...props}>
                        {children}
                      </code>
                    )
                  }
                }}
              >
                {message.content}
              </ReactMarkdown>
            </div>
          )}
          
          {!isTyping && (
            <div className="text-xs opacity-70 mt-1 text-right">
              {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          )}
        </div>
        {isUser && (
          <div className="ml-2 flex-shrink-0">
            {/* Use Clerk profile photo if available, else initials from real name */}
            <AgentAvatar
              src={userImageUrl}
              name={userDisplayName}
              size="sm"
            />
          </div>
        )}
      </div>
    </div>
  );
};
