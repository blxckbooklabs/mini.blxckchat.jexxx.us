"use client";

import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useAgent } from '../../contexts/AgentContext';
import { ChatCircleIcon } from './ChatCircleIcon';
import { AgentAvatar } from './AgentAvatar';
import { EnhancedAgentSelector } from './EnhancedAgentSelector';
import { useAuth, useUser, useClerk } from '@clerk/nextjs';
import { motion, AnimatePresence } from 'framer-motion';
import { sortConversationsByRecent } from '../../services/BlxckchatBridgeService';
import { useEmbedMode } from '../../contexts/EmbedModeContext';
import { useEmbedSizeReporter } from '../../hooks/useEmbedResize';
import { MINI_EMBED_OPEN_SIZE, MINI_EMBED_PARENT_ORIGINS } from '../../lib/embed-constants';
import { postEmbedAuthRequest, postEmbedDimensions, postEmbedDrag, EMBED_MESSAGE_TYPE, isEmbedPrefillMessage } from '../../lib/embed-bridge';
import { useEmbedAuthSync } from '../../hooks/useEmbedAuthSync';
import { useCrossTabSync } from '../../hooks/useCrossTabSync';
import { track } from '@vercel/analytics';

// Import the enhanced message bubble component
const MessageBubble = React.lazy(() => 
  import('./EnhancedMessageBubble').then(module => ({ 
    default: module.MessageBubble 
  }))
);

// Settings link URL
const BLXCKCHAT_SETTINGS_URL = 'https://blxckchat.jexxx.us/chat';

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
    saveCurrentConversation,
    refreshByok,
    byokSettings,
    nativeProvider,
    setNativeProvider,
    error,
    clearError,
    selectAgent,
    connectionContactId,
    connectionOptions,
    setConnectionContactId,
  } = useAgent();

  const { isSignedIn } = useAuth();
  const { user } = useUser();
  const { openSignIn } = useClerk();

  const [message, setMessage] = useState('');
  const [showAgentSelector, setShowAgentSelector] = useState(false);
  // Escape closes the persona selector.
  useEffect(() => {
    if (!showAgentSelector) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAgentSelector(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showAgentSelector]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [message]);

  // Sync state across tabs
  useCrossTabSync(
    {
      isOpen,
      activeAgent,
      conversationId: currentConversation?.id,
      message,
    },
    (newState) => {
      if (newState.isOpen !== undefined && newState.isOpen !== isOpen) {
        toggleChatWidget(newState.isOpen);
      }
      if (newState.activeAgent !== undefined && newState.activeAgent !== activeAgent) {
        selectAgent(newState.activeAgent);
      }
      if (newState.conversationId !== undefined && newState.conversationId !== currentConversation?.id) {
        if (newState.conversationId) selectConversation(newState.conversationId);
      }
      if (newState.message !== undefined && newState.message !== message) {
        setMessage(newState.message);
      }
    }
  );



  // Conversation CRUD state
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  /** Per-conversation scrollTop — survives collapse/expand (panel unmounts in AnimatePresence). */
  const scrollPositionsRef = useRef<Record<string, number>>({});
  const prevMessageCountRef = useRef(0);
  const pendingPrefillFocusRef = useRef(false);

  const conversationId = currentConversation?.id;

  const saveScrollPosition = useCallback(() => {
    const el = messagesContainerRef.current;
    if (el && conversationId) {
      scrollPositionsRef.current[conversationId] = el.scrollTop;
    }
  }, [conversationId]);

  const handleMessagesScroll = useCallback(() => {
    saveScrollPosition();
  }, [saveScrollPosition]);

  // Handle sending a message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = message.trim();
    if (!text) return;
    setMessage('');
    
    // Track message sent event
    track('Message Sent', { agent: activeAgent || 'solomon' });

    if (!activeAgent || activeAgent === 'solomon') {
      await sendMessageToSolomon(text);
    } else {
      await sendMessageToSpecializedAgent(activeAgent, text);
    }
  };

  // Get current agent info
  const getCurrentAgent = () => {
    if (!activeAgent || activeAgent === 'solomon') return solomon;
    return specializedAgents.find(a => a.id === activeAgent);
  };

  // Open the three-dot dropdown using a portal anchored to the button position
  const handleOpenMenu = (e: React.MouseEvent<HTMLButtonElement>, convId: string) => {
    e.stopPropagation();
    if (openMenuId === convId) { setOpenMenuId(null); return; }
    const rect = (e.currentTarget as HTMLButtonElement).getBoundingClientRect();
    const menuWidth = 130;
    const viewportPadding = 8;
    let left = rect.left;
    if (left + menuWidth > window.innerWidth - viewportPadding) {
      left = rect.right - menuWidth;
    }
    left = Math.max(
      viewportPadding,
      Math.min(left, window.innerWidth - menuWidth - viewportPadding),
    );
    setMenuPos({ top: rect.bottom + 4, left });
    setOpenMenuId(convId);
  };

  // Close menu on outside click
  const handleGlobalClick = useCallback(() => {
    setOpenMenuId(null);
    setConfirmDeleteId(null);
  }, []);
  useEffect(() => {
    if (openMenuId) {
      document.addEventListener('mousedown', handleGlobalClick);
      return () => document.removeEventListener('mousedown', handleGlobalClick);
    }
  }, [openMenuId, handleGlobalClick]);

  // Conversation actions (two-step in-app confirm instead of browser-native window.confirm)
  const handleDeleteConversation = async (conversationId: string) => {
    if (confirmDeleteId !== conversationId) {
      setConfirmDeleteId(conversationId);
      return;
    }
    setOpenMenuId(null);
    setConfirmDeleteId(null);
    track('Conversation Deleted');
    await deleteConversation(conversationId);
  };

  // Expand current Mini session into full BLXCKCHAT
  const handleExpandToFullChat = () => {
    track('Expanded To Full BLXCKCHAT');
    const url = new URL(BLXCKCHAT_SETTINGS_URL);
    url.searchParams.set('handoff', 'mini');
    if (activeAgent) url.searchParams.set('agent', activeAgent);
    if (conversationId) url.searchParams.set('conversationId', conversationId);
    if (message.trim()) url.searchParams.set('prompt', message.trim());
    window.open(url.toString(), '_blank', 'noopener');
  };

  const handleStartRename = (conversationId: string, currentTitle: string) => {
    setOpenMenuId(null);
    setRenamingId(conversationId);
    setRenameValue(currentTitle);
  };

  const handleCommitRename = async (conversationId: string) => {
    if (renameValue.trim()) {
      track('Conversation Renamed');
      await renameConversation(conversationId, renameValue.trim());
    }
    setRenamingId(null);
  };

  // Open BLXCKCHAT settings modal directly to the active provider and refresh BYOK on return
  const handleOpenSettings = (providerOverride?: string) => {
    track('Settings Opened');
    const url = new URL(BLXCKCHAT_SETTINGS_URL);
    url.searchParams.set('openSettings', '1');
    const targetProvider = providerOverride || byokSettings?.activeProvider;
    if (targetProvider) {
      url.searchParams.set('provider', targetProvider);
    }
    window.open(url.toString(), '_blank', 'noopener');
    // Re-fetch settings after a short delay so user has time to save
    setTimeout(() => { void refreshByok(); }, 3000);
  };

  useEffect(() => {
    if (!isOpen) saveScrollPosition();
  }, [isOpen, saveScrollPosition]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    const el = messagesContainerRef.current;
    if (!el || !conversationId) return;

    const saved = scrollPositionsRef.current[conversationId];
    if (saved !== undefined) {
      el.scrollTop = saved;
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, [isOpen, conversationId]);

  useEffect(() => {
    if (!isOpen || !currentConversation?.messages) return;
    const el = messagesContainerRef.current;
    const count = currentConversation.messages.length;
    const prev = prevMessageCountRef.current;
    prevMessageCountRef.current = count;
    if (count <= prev) return;

    const wasNearBottom = el
      ? el.scrollHeight - el.scrollTop - el.clientHeight < 100
      : true;

    if (wasNearBottom || prev === 0) {
      requestAnimationFrame(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      });
    }
  }, [currentConversation?.messages, isOpen]);

  useEffect(() => {
    prevMessageCountRef.current = 0;
  }, [conversationId]);

  const currentAgent = getCurrentAgent();
  const agentName = currentAgent?.name || 'AI Agent';
  const agentAvatar = currentAgent?.avatar;
  const activeAgentId = activeAgent || 'solomon';
  const agentConversations = sortConversationsByRecent(
    conversations.filter(
      (conv) => (conv.agentId || 'solomon') === activeAgentId,
    ),
  );

  const isEmbed = useEmbedMode();
  useEmbedSizeReporter(isEmbed, isOpen);
  useEmbedAuthSync(isEmbed);

  useEffect(() => {
    if (!isEmbed || typeof window === 'undefined') return;
    const onMessage = (event: MessageEvent) => {
      if (!MINI_EMBED_PARENT_ORIGINS.includes(event.origin as any)) return;
      const data = event.data as { type?: string; action?: string; prompt?: string };

      if (isEmbedPrefillMessage(data)) {
        setMessage(data.prompt);
        pendingPrefillFocusRef.current = true;
        if (!isOpen) {
          toggleChatWidget(true);
        }
        return;
      }

      if (data?.type === EMBED_MESSAGE_TYPE && data?.action === 'close') {
        if (isOpen) {
          toggleChatWidget(false);
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [isEmbed, isOpen, toggleChatWidget]);

  useEffect(() => {
    if (!isOpen || !pendingPrefillFocusRef.current) return;
    const frame = requestAnimationFrame(() => {
      const input = inputRef.current;
      if (!input) return;
      input.focus();
      input.style.height = 'auto';
      input.style.height = `${Math.min(input.scrollHeight, 96)}px`;
      const end = input.value.length;
      input.setSelectionRange(end, end);
      pendingPrefillFocusRef.current = false;
    });
    return () => cancelAnimationFrame(frame);
  }, [isOpen, message]);

  const dockClass = isEmbed
    ? 'relative z-[120]'
    : 'fixed bottom-6 right-6 z-[120]';
  const overlayClass = isEmbed
    ? 'absolute inset-0 z-[130]'
    : 'fixed inset-0 z-[130]';

  const panelMotion = isEmbed
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, y: 20, scale: 0.95 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, y: 20, scale: 0.95 },
      };

  const bubbleMotion = isEmbed
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : { initial: { opacity: 0, scale: 0.8 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.8 } };

  const handleOpenWidget = () => {
    if (isEmbed) {
      postEmbedDimensions(
        'open',
        MINI_EMBED_OPEN_SIZE.width,
        MINI_EMBED_OPEN_SIZE.height,
      );
    }
    toggleChatWidget();
  };

  const dragStateRef = useRef<{
    pointerId: number;
    lastScreenX: number;
    lastScreenY: number;
    totalDist: number;
    dragged: boolean;
  } | null>(null);

  const handleBubblePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isEmbed) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragStateRef.current = {
      pointerId: e.pointerId,
      lastScreenX: e.screenX,
      lastScreenY: e.screenY,
      totalDist: 0,
      dragged: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  const handleBubblePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.screenX - drag.lastScreenX;
    const dy = e.screenY - drag.lastScreenY;
    drag.lastScreenX = e.screenX;
    drag.lastScreenY = e.screenY;
    drag.totalDist += Math.hypot(dx, dy);
    if (drag.totalDist >= 5) {
      drag.dragged = true;
      if (dx !== 0 || dy !== 0) {
        postEmbedDrag(dx, dy);
      }
    }
  };

  const handleBubblePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    const wasDragged = drag.dragged;
    dragStateRef.current = null;
    if (!wasDragged) {
      handleOpenWidget();
    }
  };

  return (
    <div
      className={
        isEmbed
          ? `absolute inset-0 z-[120] flex flex-col overflow-visible ${isOpen ? 'items-end justify-end' : 'items-center justify-center'}`
          : 'contents'
      }
    >
      <AnimatePresence mode={isEmbed ? 'wait' : 'sync'}>
        {!isOpen ? (
          <motion.div
            key="chat-icon"
            initial={bubbleMotion.initial}
            animate={bubbleMotion.animate}
            exit={bubbleMotion.exit}
            transition={{ duration: 0.2 }}
            className={`${dockClass} cursor-grab active:cursor-grabbing select-none`}
            style={isEmbed ? { touchAction: 'none' } : undefined}
            onPointerDown={isEmbed ? handleBubblePointerDown : undefined}
            onPointerMove={isEmbed ? handleBubblePointerMove : undefined}
            onPointerUp={isEmbed ? handleBubblePointerEnd : undefined}
            onPointerCancel={isEmbed ? handleBubblePointerEnd : undefined}
            onClick={isEmbed ? undefined : handleOpenWidget}
            title={isEmbed ? 'Tap to open BLXCKCHAT Mini · Drag to move' : 'Open BLXCKCHAT Mini'}
          >
            <div className="bg-pink-500 text-white rounded-full p-4 shadow-lg hover:bg-pink-600 transition-colors">
              <ChatCircleIcon className="w-6 h-6" />
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="chat-widget"
            initial={panelMotion.initial}
            animate={panelMotion.animate}
            exit={panelMotion.exit}
            transition={{ duration: 0.2 }}
            className={`${dockClass} flex flex-col bg-card text-foreground shadow-xl overflow-hidden border border-border/20 ${
              isEmbed
                ? 'h-full w-full max-h-full max-w-full rounded-lg sm:rounded-xl'
                : 'w-96 max-w-[calc(100vw-2rem)] h-[min(32rem,calc(100dvh-5rem))] max-h-[calc(100dvh-5rem)] rounded-lg'
            }`}
          >
            {/* Header */}
            <div className="bg-pink-500 text-white px-4 py-3 rounded-t-lg flex justify-between items-center flex-shrink-0 gap-2">
              <div
                className="flex items-center cursor-pointer min-w-0"
                role="button"
                tabIndex={0}
                aria-label="Choose a persona"
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setShowAgentSelector(true); } }}
                onClick={() => setShowAgentSelector(true)}
              >
                <AgentAvatar src={agentAvatar} name={agentName} size="sm" />
                <div className="ml-2 min-w-0">
                  <div className="flex items-center">
                    <h3 className="font-semibold text-sm truncate">{agentName}</h3>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 ml-1 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                  <div
                    className="mt-1 flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {(['grok', 'venice', 'abliteration'] as const).map((p) => {
                      const active = nativeProvider === p;
                      const label =
                        p === 'grok' ? 'Grok' : p === 'venice' ? 'Venice' : 'Abliteration';
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setNativeProvider(p)}
                          title={`Switch Mini AI provider to ${label}`}
                          className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-mono leading-tight transition-colors ${
                            active
                              ? 'bg-white text-pink-600 font-semibold shadow-xs'
                              : 'bg-white/15 text-white/85 hover:bg-white/25'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div className="flex items-center space-x-0.5 shrink-0">
                {/* Expand to full BLXCKCHAT */}
                <button
                  type="button"
                  onClick={handleExpandToFullChat}
                  className="p-2 rounded-full hover:bg-white/20 transition-colors"
                  title="Expand in full BLXCKCHAT"
                  aria-label="Expand in full BLXCKCHAT"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </button>
                {/* Settings icon → BLXCKCHAT settings */}
                <button
                  onClick={() => handleOpenSettings()}
                  className="p-2 rounded-full hover:bg-white/20 transition-colors"
                  title="API settings (BYOK) — opens blxckchat.jexxx.us/chat Settings"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </button>
                {/* New conversation */}
                <button
                  onClick={() => createNewConversation()}
                  className="p-2 rounded-full hover:bg-white/20 transition-colors"
                  title="New conversation"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                  </svg>
                </button>
                {/* Close */}
                <button
                  onClick={toggleChatWidget}
                  className="p-2 rounded-full hover:bg-white/20 transition-colors"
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
                  role="dialog"
                  aria-modal="true"
                  aria-label="Choose a persona"
                  className={`${overlayClass} bg-black/40 flex items-center justify-center backdrop-blur-sm`}
                  onClick={() => setShowAgentSelector(false)}
                >
                  <motion.div
                    initial={{ scale: 0.95, y: 15, opacity: 0 }}
                    animate={{ scale: 1, y: 0, opacity: 1 }}
                    exit={{ scale: 0.95, y: 15, opacity: 0 }}
                    transition={{ type: "spring", duration: 0.3 }}
                    className="relative"
                    onClick={e => e.stopPropagation()}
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
                {isEmbed ? (
                  <button
                    type="button"
                    onClick={() => postEmbedAuthRequest('sign-in')}
                    className="mt-4 px-6 py-3 bg-pink-500 text-white font-medium rounded-lg shadow hover:bg-pink-600 transition-colors"
                  >
                    Sign In / Sign Up
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (isOpen) {
                        toggleChatWidget();
                      }
                      void openSignIn();
                    }}
                    className="mt-4 px-6 py-3 bg-pink-500 text-white font-medium rounded-lg shadow hover:bg-pink-600 transition-colors"
                  >
                    Sign In / Sign Up
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Conversation Tab Bar — overflow-x-auto but no overflow-y clip so dropdowns escape */}
                <div className="border-b border-border/20 flex-shrink-0">
                  <div className="px-2 pt-2 flex items-center gap-1 overflow-x-auto" style={{ overflowY: 'visible' }}>
                    {agentConversations.map(conv => (
                      <div key={conv.id} className="group flex items-center gap-0.5 flex-shrink-0">
                        {renamingId === conv.id ? (
                          <motion.div
                            initial={{ scale: 0.92, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="mb-1"
                          >
                            <input
                              autoFocus
                              value={renameValue}
                              onChange={e => setRenameValue(e.target.value)}
                              onBlur={() => void handleCommitRename(conv.id)}
                              onKeyDown={e => {
                                if (e.key === 'Enter') void handleCommitRename(conv.id);
                                if (e.key === 'Escape') setRenamingId(null);
                              }}
                              placeholder="Chat name…"
                              className="px-3 py-1.5 rounded-full text-sm bg-pink-500 text-white outline-none ring-2 ring-pink-300 w-36 shadow-sm"
                            />
                          </motion.div>
                        ) : (
                          <button
                            onClick={() => selectConversation(conv.id)}
                            onDoubleClick={() => handleStartRename(conv.id, conv.title)}
                            title="Double-click to rename"
                            className={`group/tab relative px-3 py-1 mb-1 rounded-full text-sm whitespace-nowrap border transition-all duration-200 ${
                              currentConversation?.id === conv.id
                                ? 'bg-pink-500 text-white border-transparent shadow-sm'
                                : 'bg-muted hover:bg-pink-500/10 text-foreground border-border/30 hover:border-pink-400/50'
                            }`}
                          >
                            <span className="flex items-center gap-1">
                              {conv.title}
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                className="h-3 w-3 opacity-0 group-hover/tab:opacity-70 transition-opacity"
                                viewBox="0 0 20 20"
                                fill="currentColor"
                                aria-hidden
                              >
                                <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                              </svg>
                            </span>
                          </button>
                        )}
                        <button
                          className="mb-1 p-1 rounded-full hover:bg-pink-500/15 text-muted-foreground hover:text-pink-500 flex-shrink-0 transition-all opacity-70 group-hover:opacity-100"
                          title="Rename or delete conversation"
                          onMouseDown={e => handleOpenMenu(e, conv.id)}
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                            <path d="M6 10a2 2 0 11-4 0 2 2 0 014 0zM12 10a2 2 0 11-4 0 2 2 0 014 0zM16 12a2 2 0 100-4 2 2 0 000 4z" />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Chat Messages */}
                <div
                  ref={messagesContainerRef}
                  onScroll={handleMessagesScroll}
                  className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0"
                >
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

                  <div ref={messagesEndRef} />
                </div>

                {/* Inline Error Banner */}
                {error && (
                  <div className="mx-3 mb-2 px-3 py-2 rounded-lg border border-pink-500/40 bg-pink-500/10 text-xs text-foreground flex items-start justify-between gap-2 flex-shrink-0">
                    <span className="leading-snug">{error}</span>
                    <button
                      type="button"
                      onClick={clearError}
                      className="text-muted-foreground hover:text-foreground shrink-0 px-1"
                      aria-label="Dismiss error"
                    >
                      ✕
                    </button>
                  </div>
                )}

                {/* Input Area */}
                <form onSubmit={handleSendMessage} className="border-t border-border/30 p-3 flex items-end gap-0 bg-card z-10 flex-shrink-0">
                  {isSignedIn && connectionOptions.length > 0 && (
                    <div className="flex flex-col gap-1 mr-2 max-w-[9rem] shrink-0">
                      <select
                        value={connectionContactId}
                        onChange={e => setConnectionContactId(e.target.value)}
                        aria-label="Choose a connection"
                        title="Ground this message in what you recorded about a connection"
                        className="px-2 py-2 bg-background border border-border rounded-lg text-xs focus:outline-none focus:border-[#ec4899]"
                      >
                        <option value="">No connection</option>
                        {connectionOptions.map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                      {connectionContactId && (
                        <p className="text-[10px] leading-tight text-muted-foreground px-0.5">
                          Their recorded context is sent to your selected AI provider for this message.
                        </p>
                      )}
                    </div>
                  )}
                  <textarea
                    ref={inputRef}
                    value={message}
                    onChange={e => {
                      setMessage(e.target.value);
                      e.target.style.height = 'auto';
                      e.target.style.height = `${Math.min(e.target.scrollHeight, 168)}px`;
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        if (message.trim() && !isLoading) {
                          void handleSendMessage(e as unknown as React.FormEvent);
                        }
                      }
                    }}
                    rows={1}
                    placeholder="Type your message… (Shift+Enter for newline)"
                    className="flex-1 border border-border/30 rounded-l-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-pink-500 bg-background/50 text-sm resize-none min-h-[42px] max-h-[168px] overflow-y-auto leading-snug"
                    disabled={isLoading}
                  />
                  <button
                    type="submit"
                    className="bg-pink-500 text-white rounded-r-lg px-4 py-2 h-[38px] hover:bg-pink-600 transition-colors disabled:bg-gray-400 flex items-center justify-center shrink-0"
                    disabled={!message.trim() || isLoading}
                    aria-label={isLoading ? 'Sending…' : 'Send message'}
                  >
                    {isLoading ? (
                      <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" />
                      </svg>
                    )}
                  </button>
                </form>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Portal-based dropdown menu — renders at document.body level to escape all overflow clipping */}
      {openMenuId && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed z-[200] bg-card border border-border/40 rounded-lg shadow-xl py-1 min-w-[130px]"
          style={{ top: menuPos.top, left: menuPos.left }}
          onMouseDown={e => e.stopPropagation()}
        >
          <button
            className="w-full text-left px-4 py-2 text-sm text-foreground hover:bg-muted transition-colors"
            onMouseDown={() => {
              const conv = agentConversations.find(c => c.id === openMenuId);
              if (conv) handleStartRename(conv.id, conv.title);
            }}
          >
            ✏️ Rename
          </button>
          <button
            className={`w-full text-left px-4 py-2 text-sm transition-colors ${
              confirmDeleteId === openMenuId
                ? 'bg-pink-500/15 text-pink-500 font-semibold'
                : 'text-red-500 hover:bg-muted'
            }`}
            onMouseDown={() => handleDeleteConversation(openMenuId)}
          >
            {confirmDeleteId === openMenuId ? 'Confirm delete?' : '🗑 Delete'}
          </button>
        </div>,
        document.body
      )}
    </div>
  );
};
