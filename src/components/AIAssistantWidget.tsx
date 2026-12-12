import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Bot, Loader2, MessageSquare, Send, Sparkles, UserRound, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/apiClient';
import {
  getAllUserTopics,
  getOrCreateConversation,
  getUserRoadmaps,
  updateConversationMessages,
} from '../services/firestoreService';
import type { ChatMessage, Conversation, Roadmap, Topic } from '../types/models';
import { formatFriendlyError } from '../utils/errorFormat';

interface AIAssistantWidgetProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  context?: {
    roadmapId: string;
    topicId: string;
    topicTitle: string;
    subtopicTitle: string;
  };
}

export const QUICK_PROMPTS = [
  'Explain this topic in simpler terms with a real-life analogy.',
  'Walk me through a practical example step by step.',
  'What common mistakes should I watch out for in assessments?',
  'Give me a quick practice question to test my intuition.',
];

function renderAssistantText(text: string) {
  return text.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={index} className="rounded bg-black/5 px-1 py-0.5 font-mono text-[0.92em] dark:bg-white/10">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={index}>{part}</span>;
  });
}

export function AIAssistantWidget({
  open: controlledOpen,
  onOpenChange,
  context,
}: AIAssistantWidgetProps) {
  const { user } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const initialRoadmapId = context?.roadmapId || searchParams.get('roadmapId') || '';
  const initialTopicId = context?.topicId || searchParams.get('topicId') || '';
  const initialPrompt = (searchParams.get('prompt') || '').slice(0, 500);

  const [internalOpen, setInternalOpen] = useState(location.pathname === '/assistant');
  const open = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean | ((current: boolean) => boolean)) => {
    const value = typeof next === 'function' ? next(open) : next;
    if (controlledOpen === undefined) setInternalOpen(value);
    onOpenChange?.(value);
  };
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selectedRoadmapId, setSelectedRoadmapId] = useState(initialRoadmapId);
  const [selectedTopicId, setSelectedTopicId] = useState(initialTopicId);
  const [hasLoadedRoadmaps, setHasLoadedRoadmaps] = useState(false);
  const [loadingRoadmaps, setLoadingRoadmaps] = useState(false);

  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const seededPromptRef = useRef<string | null>(null);
  const drawerRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (location.pathname === '/assistant') setOpen(true);
  }, [location.pathname]);

  useEffect(() => {
    if (!context) return;
    setSelectedRoadmapId(context.roadmapId);
    setSelectedTopicId(context.topicId);
  }, [context?.roadmapId, context?.topicId]);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !drawerRef.current) return;
      const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not(:disabled), textarea:not(:disabled), select:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocusRef.current?.isConnected) previousFocusRef.current.focus();
    };
  }, [open]);

  useEffect(() => {
    if (location.pathname !== '/assistant') {
      seededPromptRef.current = null;
      return;
    }

    const promptKey = `${location.key}:${initialPrompt}`;
    if (initialPrompt && seededPromptRef.current !== promptKey) {
      seededPromptRef.current = promptKey;
      setInput(initialPrompt);
    }
  }, [initialPrompt, location.key, location.pathname]);

  useEffect(() => {
    if (!open || !user || hasLoadedRoadmaps) return;
    let cancelled = false;
    setLoadingRoadmaps(true);

    Promise.all([getUserRoadmaps(user.uid), getAllUserTopics(user.uid)])
      .then(([userRoadmaps, userTopics]) => {
        if (cancelled) return;
        setRoadmaps(userRoadmaps);
        setTopics(userTopics);

        const roadmapId =
          initialRoadmapId && userRoadmaps.some((roadmap) => roadmap.id === initialRoadmapId)
            ? initialRoadmapId
            : userRoadmaps[0]?.id || '';
        setSelectedRoadmapId(roadmapId);

        const roadmapTopics = userTopics
          .filter((topic) => topic.roadmapId === roadmapId && topic.status !== 'locked')
          .sort((a, b) => a.orderIndex - b.orderIndex);
        const topicId =
          initialTopicId && roadmapTopics.some((topic) => topic.id === initialTopicId)
            ? initialTopicId
            : roadmapTopics[0]?.id || '';
        setSelectedTopicId(topicId);
        setHasLoadedRoadmaps(true);
      })
      .catch((err) => {
        if (!cancelled) setError(formatFriendlyError(err, 'Failed to load roadmaps.'));
      })
      .finally(() => {
        if (!cancelled) setLoadingRoadmaps(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, user?.uid, hasLoadedRoadmaps, initialRoadmapId, initialTopicId]);

  const availableTopics = useMemo(
    () =>
      topics
        .filter((topic) => topic.roadmapId === selectedRoadmapId && topic.status !== 'locked')
        .sort((a, b) => a.orderIndex - b.orderIndex),
    [topics, selectedRoadmapId]
  );
  const activeRoadmap = roadmaps.find((roadmap) => roadmap.id === selectedRoadmapId) || null;
  const activeTopic = availableTopics.find((topic) => topic.id === selectedTopicId) || null;

  useEffect(() => {
    if (!open || !user || !activeRoadmap || !activeTopic) {
      setConversation(null);
      setMessages([]);
      return;
    }

    let cancelled = false;
    setConversation(null);
    setMessages([]);
    setError(null);
    getOrCreateConversation({
      userId: user.uid,
      roadmapId: activeRoadmap.id,
      topicId: activeTopic.id,
      topicTitle: activeTopic.title,
    })
      .then((loadedConversation) => {
        if (cancelled) return;
        setConversation(loadedConversation);
        setMessages(loadedConversation.messages || []);
      })
      .catch((err) => {
        if (!cancelled) setError(formatFriendlyError(err, 'Unable to load conversation.'));
      });

    return () => {
      cancelled = true;
    };
  }, [open, user?.uid, activeRoadmap?.id, activeTopic?.id]);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [open, messages.length, sending]);

  const handleRoadmapChange = (nextRoadmapId: string) => {
    setSelectedRoadmapId(nextRoadmapId);
    const nextTopics = topics
      .filter((topic) => topic.roadmapId === nextRoadmapId && topic.status !== 'locked')
      .sort((a, b) => a.orderIndex - b.orderIndex);
    setSelectedTopicId(nextTopics[0]?.id || '');
  };

  const sendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || !activeRoadmap || !activeTopic || !conversation || sending) return;
    setError(null);
    const userMessage: ChatMessage = {
      role: 'user',
      text: textToSend.trim(),
      timestamp: new Date().toISOString(),
    };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput('');
    setSending(true);

    try {
      const topicContext = activeTopic.content
        ? `${activeTopic.content.overview.introduction}\n${activeTopic.content.studyMaterials.topicNotes}`
        : activeTopic.description || '';
      const response = await apiClient.askAssistant({
        roadmapTitle: activeRoadmap.title,
        roadmapMode: activeRoadmap.mode,
        topicTitle: activeTopic.title,
        subtopics: activeTopic.subtopics,
        topicContext: context?.subtopicTitle
          ? `${topicContext}\n\nThe learner is currently studying the subtopic "${context.subtopicTitle}". Keep the explanation focused on this lesson.`
          : topicContext,
        message: userMessage.text,
        history: messages.map((message) => ({ role: message.role, text: message.text })),
      });

      const updatedMessages = [
        ...nextMessages,
        {
          role: 'assistant' as const,
          text: response.reply,
          timestamp: new Date().toISOString(),
        },
      ];
      setMessages(updatedMessages);
      try {
        await updateConversationMessages(conversation.id, updatedMessages);
      } catch (persistError) {
        setError(formatFriendlyError(persistError, 'Reply received, but the conversation could not be saved.'));
      }
    } catch (err) {
      setMessages(messages);
      setInput(userMessage.text);
      setError(formatFriendlyError(err, 'Assistant request failed.'));
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void sendMessage(input);
  };

  if (!user) return null;

  return (
    <>
      {!open && location.pathname === '/assistant' && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open AI Tutor"
          aria-haspopup="dialog"
          className="fixed bottom-5 right-5 z-40 inline-flex h-12 w-12 items-center justify-center rounded-full bg-blue-700 text-white shadow-lg transition-colors hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          <Bot aria-hidden="true" className="h-5 w-5" />
        </button>
      )}
      {open && (
        <div className="fixed inset-0 z-[70] flex justify-end bg-slate-950/35">
          <button
            type="button"
            className="absolute inset-0 cursor-default"
            onClick={() => setOpen(false)}
            aria-label="Close AI Tutor drawer"
          />
          <section
            aria-label="PathCraft AI Tutor chat"
            aria-modal="true"
            role="dialog"
            tabIndex={-1}
            ref={drawerRef}
            className="relative flex h-dvh w-full flex-col overflow-hidden border-l border-slate-200 bg-white shadow-2xl shadow-slate-950/20 dark:border-slate-700 dark:bg-slate-900 sm:max-w-[430px]"
          >
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                <Bot className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">PathCraft AI Tutor</p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {context?.subtopicTitle
                    ? `Lesson: ${context.subtopicTitle}`
                    : activeTopic
                      ? `Learning: ${activeTopic.title}`
                      : 'Your personal learning assistant'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              ref={closeButtonRef}
              aria-label="Close AI Tutor"
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {loadingRoadmaps ? (
            <div className="flex flex-1 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading your learning context...
            </div>
          ) : roadmaps.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
              {error && (
                <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
                  {error}
                </div>
              )}
              <MessageSquare className="mb-3 h-9 w-9 text-blue-700 dark:text-blue-400" />
              <h2 className="font-bold text-slate-900 dark:text-slate-100">Create a roadmap first</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                The tutor uses your roadmap and topic to give focused help.
              </p>
              <Link
                to="/create-roadmap"
                onClick={() => setOpen(false)}
                className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
              >
                Create Roadmap
              </Link>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 border-b border-slate-200 p-3 dark:border-slate-800">
                <label className="min-w-0">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Roadmap
                  </span>
                  <select
                    value={selectedRoadmapId}
                    onChange={(event) => handleRoadmapChange(event.target.value)}
                    aria-label="Select roadmap for AI Tutor"
                    className="w-full truncate rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {roadmaps.map((roadmap) => (
                      <option key={roadmap.id} value={roadmap.id}>
                        {roadmap.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="min-w-0">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Topic
                  </span>
                  <select
                    value={selectedTopicId}
                    onChange={(event) => setSelectedTopicId(event.target.value)}
                    disabled={availableTopics.length === 0}
                    aria-label="Select topic for AI Tutor"
                    className="w-full truncate rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 disabled:opacity-60"
                  >
                    {availableTopics.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.title}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {error && (
                <div role="alert" className="mx-3 mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
                  {error}
                </div>
              )}

              {!activeTopic ? (
                <div className="flex flex-1 flex-col items-center justify-center px-5 text-center">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">Unlock a topic to start chatting</p>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    The tutor can help with unlocked or completed topics.
                  </p>
                </div>
              ) : (
                <>
                  <div
                    role="log"
                    aria-live="polite"
                    aria-relevant="additions text"
                    className="flex-1 space-y-3 overflow-y-auto p-3.5"
                  >
                    {!conversation ? (
                      <div className="flex h-full min-h-32 items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Loading conversation...
                      </div>
                    ) : messages.length === 0 ? (
                      <div className="py-2">
                        <div className="mb-4 rounded-xl bg-blue-50 p-3.5 text-sm text-slate-700 dark:bg-blue-950/30 dark:text-slate-300">
                          <p className="mb-1 font-semibold text-slate-900 dark:text-slate-100">
                            Hi! What are you learning today?
                          </p>
                          Ask me about <strong>{activeTopic.title}</strong>, or choose a quick prompt:
                        </div>
                        <div className="space-y-2">
                          {QUICK_PROMPTS.map((prompt) => (
                            <button
                              key={prompt}
                              type="button"
                              disabled={!conversation || sending}
                              onClick={() => void sendMessage(prompt)}
                              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-left text-xs leading-relaxed text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:border-blue-800 dark:hover:bg-blue-950/30 disabled:opacity-60"
                            >
                              {prompt}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      messages.map((message, index) => {
                        const isUser = message.role === 'user';
                        return (
                          <div key={`${message.timestamp}-${index}`} className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}>
                            {!isUser && (
                              <span className="mb-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
                                <Bot className="h-3.5 w-3.5" />
                              </span>
                            )}
                            <div className={`max-w-[88%] space-y-1 ${isUser ? 'text-right' : ''}`}>
                              <p className="px-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                {isUser ? 'You' : 'PathCraft AI'}
                              </p>
                              <div
                                className={`whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-[13px] leading-6 ${
                                  isUser
                                    ? 'rounded-br-sm bg-blue-700 text-white'
                                    : 'rounded-bl-sm bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                                }`}
                              >
                                {isUser ? message.text : renderAssistantText(message.text)}
                              </div>
                            </div>
                            {isUser && (
                              <span className="mb-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                                <UserRound className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </div>
                        );
                      })
                    )}
                    {sending && (
                      <div className="flex items-end gap-2">
                        <span className="mb-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
                          <Bot className="h-3.5 w-3.5" />
                        </span>
                        <div role="status" className="flex items-center gap-1 rounded-2xl rounded-bl-sm bg-slate-100 px-3.5 py-3 dark:bg-slate-800" aria-label="AI Tutor is thinking">
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-500" />
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-500 [animation-delay:120ms]" />
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-500 [animation-delay:240ms]" />
                        </div>
                      </div>
                    )}
                    <div ref={endRef} />
                  </div>

                  <form onSubmit={handleSubmit} className="border-t border-slate-200 p-3 dark:border-slate-800">
                    <div className="flex items-end gap-2">
                      <textarea
                        rows={1}
                        value={input}
                        onChange={(event) => setInput(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' && !event.shiftKey) {
                            event.preventDefault();
                            if (input.trim() && conversation && !sending) void sendMessage(input);
                          }
                        }}
                        placeholder={activeTopic ? `Message about ${activeTopic.title}...` : 'Unlock a topic first'}
                        aria-label="Message the AI Tutor"
                        disabled={!conversation || sending || !activeTopic}
                        className="min-h-10 max-h-24 flex-1 resize-y rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 disabled:opacity-60"
                      />
                      <button
                        type="submit"
                        aria-label="Send message"
                        disabled={!conversation || !input.trim() || sending || !activeTopic}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
                      >
                        {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      </button>
                    </div>
                    <p className="mt-1.5 px-1 text-[9px] text-slate-500 dark:text-slate-400">
                      Enter to send · Shift+Enter for a new line
                    </p>
                  </form>
                </>
              )}
            </>
          )}
          </section>
        </div>
      )}

    </>
  );
}
