"use client";
import React, { useCallback, useState } from 'react';
import { useUser } from '@clerk/nextjs';
import { Copy, Check, Volume2, VolumeX } from 'lucide-react';
import { AgentMessage } from '../../types/ai-agent';
import { AgentAvatar } from './AgentAvatar';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import remarkGfm from 'remark-gfm';
import { ChatMarkdownLink } from '../../lib/chat-links';
import '../../lib/chat-links.css';

interface MessageBubbleProps {
  message: AgentMessage;
  agentName: string;
  agentAvatar?: string;
  isTyping?: boolean;
}

function isStreamingMessage(message: AgentMessage, isTyping?: boolean): boolean {
  return Boolean(isTyping || message.isStreaming);
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ 
  message, 
  agentName, 
  agentAvatar,
  isTyping = false 
}) => {
  const { user } = useUser();
  const isUser = message.role === 'user';
  const streaming = isStreamingMessage(message, isTyping);
  const showTypingHearts = streaming && !message.content.trim();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const userImageUrl = user?.imageUrl ?? undefined;
  const userDisplayName =
    user?.fullName ??
    (user?.firstName ? `${user.firstName} ${user.lastName ?? ''}`.trim() : null) ??
    user?.username ??
    'You';

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  }, []);

  const handleCopy = useCallback(() => {
    void navigator.clipboard.writeText(message.content);
    setCopiedId(message.id);
    setTimeout(() => setCopiedId(null), 2000);
  }, [message.content, message.id]);

  const handleVolumeClick = useCallback(() => {
    if (speakingId === message.id) {
      stopSpeaking();
      return;
    }

    stopSpeaking();

    if (typeof window !== 'undefined' && window.speechSynthesis) {
      const utterance = new SpeechSynthesisUtterance(message.content);
      utterance.onend = () => setSpeakingId(null);
      utterance.onerror = () => setSpeakingId(null);
      utterance.lang = 'en-US';

      const voices = window.speechSynthesis.getVoices();
      const preferred = voices.find((v) => v.lang.startsWith('en')) ?? voices[0];
      if (preferred) utterance.voice = preferred;

      window.speechSynthesis.speak(utterance);
      setSpeakingId(message.id);
    }
  }, [message.content, message.id, speakingId, stopSpeaking]);

  return (
    <div className={`flex group relative ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!streaming && (
        <div
          className={`absolute top-0 ${isUser ? '-left-10' : '-right-10'} flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10`}
        >
          <button
            type="button"
            onClick={handleCopy}
            className="p-1.5 bg-card border border-border/40 rounded-lg text-muted-foreground hover:text-pink-500 shadow-sm"
            title="Copy message"
          >
            {copiedId === message.id ? (
              <Check className="w-3.5 h-3.5 text-green-500" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
          {!isUser && (
            <button
              type="button"
              onClick={handleVolumeClick}
              className={`p-1.5 bg-card border rounded-lg shadow-sm transition-all ${
                speakingId === message.id
                  ? 'text-pink-500 border-pink-500'
                  : 'border-border/40 text-muted-foreground hover:text-pink-500'
              }`}
              title={speakingId === message.id ? 'Stop reading' : 'Read aloud'}
            >
              {speakingId === message.id ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      )}

      <div className={`max-w-[80%] flex ${isUser ? 'flex-row' : 'flex-row'}`}>
        {!isUser && (
          <div className="mr-2 flex-shrink-0 self-start">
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
          <div
            className={`font-semibold text-xs mb-1 ${
              isUser
                ? 'text-white/80 text-right'
                : 'text-muted-foreground'
            }`}
          >
            {isUser ? userDisplayName : agentName}
          </div>
          
          {showTypingHearts ? (
            <div className="flex items-center gap-1 text-lg py-0.5">
              <span className="animate-bounce">♡</span>
              <span className="animate-bounce" style={{ animationDelay: '0.1s' }}>💦</span>
            </div>
          ) : streaming ? (
            <div className="message-content whitespace-pre-wrap text-sm leading-relaxed">
              {message.content}
              <span
                className="inline-block w-0.5 h-4 ml-0.5 bg-pink-500 animate-pulse align-middle"
                aria-hidden
              />
            </div>
          ) : (
            <div className="message-content">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  a: ChatMarkdownLink,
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
          
          {!streaming && (
            <div className="text-xs opacity-70 mt-1 text-right">
              {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          )}
        </div>
        {isUser && (
          <div className="ml-2 flex-shrink-0 self-start">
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