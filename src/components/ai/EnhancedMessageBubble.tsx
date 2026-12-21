"use client";
import React, { useCallback, useEffect, useState } from 'react';
import { useAuth, useUser } from '@clerk/nextjs';
import { Copy, Check, Volume2, VolumeX } from 'lucide-react';
import { AgentMessage } from '../../types/ai-agent';
import { AgentAvatar } from './AgentAvatar';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import remarkGfm from 'remark-gfm';
import { ChatMarkdownLink } from '../../lib/chat-links';
import { MINI_EMBED_PARENT_ORIGINS } from '../../lib/embed-constants';
import '../../lib/chat-links.css';

const NEURAL_VOICE_RE = /^[a-z]{2}-[A-Z]{2}-[A-Za-z0-9]+Neural$/u;
const ALLOWED_VOICE_SYNC_ORIGINS = new Set<string>(MINI_EMBED_PARENT_ORIGINS);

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
  const { getToken } = useAuth();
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

  const ttsAudioRef = React.useRef<HTMLAudioElement | null>(null);
  const ttsBlobUrlRef = React.useRef<string | null>(null);
  const ttsSessionRef = React.useRef(0);

  const stopSpeaking = useCallback(() => {
    ttsSessionRef.current += 1;
    if (ttsAudioRef.current) {
      ttsAudioRef.current.onended = null;
      ttsAudioRef.current.onerror = null;
      ttsAudioRef.current.pause();
      ttsAudioRef.current.src = '';
      ttsAudioRef.current = null;
    }
    if (ttsBlobUrlRef.current) {
      URL.revokeObjectURL(ttsBlobUrlRef.current);
      ttsBlobUrlRef.current = null;
    }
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
    const session = ++ttsSessionRef.current;

    const cleanText = message.content
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[*_~#>]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 4800);
    if (!cleanText) return;

    let audio: HTMLAudioElement | null = null;
    if (typeof window !== 'undefined') {
      try {
        audio = new Audio();
        audio.preload = 'auto';
        audio.load();
        ttsAudioRef.current = audio;
      } catch {
        audio = null;
      }
    }

    setSpeakingId(message.id);

    const fallbackBrowserSpeech = () => {
      if (session !== ttsSessionRef.current) return;
      if (typeof window === 'undefined' || !window.speechSynthesis) {
        setSpeakingId(null);
        return;
      }
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.onend = () => setSpeakingId(null);
      utterance.onerror = () => setSpeakingId(null);
      utterance.lang = 'en-US';
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => v.lang.startsWith('en') && /aria|samantha|ava|female/i.test(v.name)) ||
        voices.find((v) => v.lang.startsWith('en')) ||
        voices[0];
      if (preferred) utterance.voice = preferred;
      window.speechSynthesis.speak(utterance);
    };

    void (async () => {
      try {
        const readSharedVoiceCookie = (): string | null => {
          if (typeof document === 'undefined') return null;
          const m = document.cookie.match(/(?:^|;\s*)jexxxus_tts_voice=([^;]+)/);
          return m ? decodeURIComponent(m[1]) : null;
        };
        const syncedVoice =
          readSharedVoiceCookie() ||
          (typeof window !== 'undefined' ? localStorage.getItem('jexxxus.tts.voice') : null) ||
          (typeof user?.unsafeMetadata?.ttsVoice === 'string' && user.unsafeMetadata.ttsVoice) ||
          'en-US-AriaNeural';
        const token = await getToken().catch(() => null);
        if (!token) {
          if (session === ttsSessionRef.current) fallbackBrowserSpeech();
          return;
        }
        const res = await fetch('/api/v1/tts', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            text: cleanText,
            voice: syncedVoice,
            speed: 1,
          }),
        });
        if (!res.ok || session !== ttsSessionRef.current) {
          if (session === ttsSessionRef.current) fallbackBrowserSpeech();
          return;
        }
        const blob = await res.blob();
        if (session !== ttsSessionRef.current) return;
        const url = URL.createObjectURL(blob);
        ttsBlobUrlRef.current = url;
        const el = audio ?? new Audio();
        ttsAudioRef.current = el;
        el.src = url;
        el.onended = () => {
          if (session === ttsSessionRef.current) stopSpeaking();
        };
        el.onerror = () => {
          if (session === ttsSessionRef.current) fallbackBrowserSpeech();
        };
        await el.play();
      } catch {
        if (session === ttsSessionRef.current) fallbackBrowserSpeech();
      }
    })();
  }, [getToken, message.content, message.id, speakingId, stopSpeaking, user]);

  // Listen for live cross-origin voice updates posted by allowlisted host pages (VEIL, Bible, etc.)
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const originAllowed =
        e.origin === window.location.origin || ALLOWED_VOICE_SYNC_ORIGINS.has(e.origin);
      if (!originAllowed) return;
      if (window.parent !== window && e.source !== window.parent) return;
      if (
        e.data?.type === 'JEXXXUS_TTS_VOICE_SYNC' &&
        typeof e.data.voice === 'string' &&
        NEURAL_VOICE_RE.test(e.data.voice.trim())
      ) {
        try {
          localStorage.setItem('jexxxus.tts.voice', e.data.voice.trim());
        } catch {
          /* ignore */
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <div className={`flex flex-col group relative ${isUser ? 'items-end' : 'items-start'}`}>
      <div className={`max-w-[85%] flex ${isUser ? 'flex-row' : 'flex-row'}`}>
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
            <div className="flex items-center justify-between gap-2 mt-1.5 pt-1 border-t border-current/10">
              <div className="flex items-center gap-1 opacity-100 sm:opacity-70 sm:group-hover:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={handleCopy}
                  className={`p-1 rounded transition-colors ${isUser ? 'text-white/80 hover:text-white' : 'text-muted-foreground hover:text-pink-500'}`}
                  title="Copy message"
                >
                  {copiedId === message.id ? (
                    <Check className="w-3 h-3 text-pink-300" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </button>
                {!isUser && (
                  <button
                    type="button"
                    onClick={handleVolumeClick}
                    className={`p-1 rounded transition-colors ${
                      speakingId === message.id
                        ? 'text-pink-500'
                        : 'text-muted-foreground hover:text-pink-500'
                    }`}
                    title={speakingId === message.id ? 'Stop reading' : 'Read aloud'}
                  >
                    {speakingId === message.id ? (
                      <VolumeX className="w-3 h-3" />
                    ) : (
                      <Volume2 className="w-3 h-3" />
                    )}
                  </button>
                )}
              </div>
              <span className="text-[10px] opacity-70">
                {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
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