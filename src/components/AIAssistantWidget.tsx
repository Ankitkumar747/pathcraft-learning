import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  Bot,
  CircleHelp,
  Code2,
  GraduationCap,
  Loader2,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/apiClient';
import {
  createConversation,
  getAllUserTopics,
  getOrCreateConversation,
  getUserConversations,
  getUserRoadmaps,
  updateConversationMessages,
} from '../services/firestoreService';
import type { ChatMessage, Conversation, Roadmap, Topic } from '../types/models';
import { formatFriendlyError } from '../utils/errorFormat';
import { TutorMessageList } from './TutorMessageList';

export const QUICK_PROMPTS = [
  'Explain this topic in simpler terms with a real-life analogy.',
  'Walk me through a practical example step by step.',
  'What common mistakes should I watch out for in assessments?',
  'Give me a quick practice question to test my intuition.',
];

type TutorPresentation = 'drawer' | 'workspace' | 'contextual';

interface AIAssistantWidgetProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  context?: {
    roadmapId: string;
    topicId: string;
    topicTitle: string;
    subtopicTitle: string;
  };
  presentation?: TutorPresentation;
}

function timestampValue(value: unknown): number {
  if (value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function') {
    return value.toMillis();
  }
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'string') return Date.parse(value) || 0;
  return 0;
}

function conversationTitle(conversation: Conversation) {
  return conversation.topicTitle || 'Learning conversation';
}

const promptSuggestions = [
  { title: 'Explain a concept', prompt: 'Explain this topic in simpler terms with a real-life analogy.', Icon: CircleHelp },
  { title: 'Show me an example', prompt: 'Walk me through a practical example step by step.', Icon: Code2 },
  { title: 'Revise weak concepts', prompt: 'Help me revise the concepts I find most difficult in this topic.', Icon: Sparkles },
  { title: 'Help me practice', prompt: 'Give me a quick practice question to test my intuition.', Icon: GraduationCap },
];

export function AIAssistantWidget({
  open: controlledOpen,
  onOpenChange,
  context,
  presentation = 'drawer',
}: AIAssistantWidgetProps) {
  const { user } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const isWorkspace = presentation === 'workspace';
  const isContextual = presentation === 'contextual';
  const initialRoadmapId = context?.roadmapId || searchParams.get('roadmapId') || '';
  const initialTopicId = context?.topicId || searchParams.get('topicId') || '';
  const initialPrompt = (searchParams.get('prompt') || '').slice(0, 500);

  const [internalOpen, setInternalOpen] = useState(location.pathname === '/assistant');
  const open = controlledOpen ?? internalOpen;
  const active = isWorkspace || open;
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selectedRoadmapId, setSelectedRoadmapId] = useState(initialRoadmapId);
  const [selectedTopicId, setSelectedTopicId] = useState(initialTopicId);
  const [hasLoadedContext, setHasLoadedContext] = useState(false);
  const [loadingRoadmaps, setLoadingRoadmaps] = useState(false);
  const [conversationHistory, setConversationHistory] = useState<Conversation[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(true);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [historySearch, setHistorySearch] = useState('');

  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [historicalReadOnly, setHistoricalReadOnly] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversationLoading, setConversationLoading] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const seededPromptRef = useRef<string | null>(null);
  const drawerRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const pendingConversationRef = useRef<Conversation | null>(null);

  useEffect(() => {
    if (location.pathname === '/assistant') setOpen(true);
    if (/\/assessment$/.test(location.pathname)) setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!context) return;
    setSelectedRoadmapId(context.roadmapId);
    setSelectedTopicId(context.topicId);
  }, [context?.roadmapId, context?.topicId]);

  useEffect(() => {
    if (!active || !user || hasLoadedContext) return;
    let cancelled = false;
    setLoadingRoadmaps(true);
    setLoadingHistory(true);

    Promise.all([getUserRoadmaps(user.uid), getAllUserTopics(user.uid), getUserConversations(user.uid)])
      .then(([userRoadmaps, userTopics, conversations]) => {
        if (cancelled) return;
        const sortedConversations = conversations.sort(
          (a, b) => timestampValue(b.updatedAt || b.createdAt) - timestampValue(a.updatedAt || a.createdAt)
        );
        setRoadmaps(userRoadmaps);
        setTopics(userTopics);
        setConversationHistory(sortedConversations);

        const roadmapId =
          initialRoadmapId && userRoadmaps.some((roadmap) => roadmap.id === initialRoadmapId)
            ? initialRoadmapId
            : userRoadmaps[0]?.id || '';
        const roadmapTopics = userTopics
          .filter((topic) => topic.roadmapId === roadmapId && topic.status !== 'locked')
          .sort((a, b) => a.orderIndex - b.orderIndex);
        const topicId =
          initialTopicId && roadmapTopics.some((topic) => topic.id === initialTopicId)
            ? initialTopicId
            : roadmapTopics[0]?.id || '';
        setSelectedRoadmapId(roadmapId);
        setSelectedTopicId(topicId);
        setHasLoadedContext(true);
      })
      .catch((err) => {
        if (!cancelled) setError(formatFriendlyError(err, 'Failed to load your learning context.'));
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingRoadmaps(false);
          setLoadingHistory(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [active, user?.uid, hasLoadedContext, initialRoadmapId, initialTopicId]);

  const availableTopics = useMemo(
    () =>
      topics
        .filter((topic) => topic.roadmapId === selectedRoadmapId && topic.status !== 'locked')
        .sort((a, b) => a.orderIndex - b.orderIndex),
    [topics, selectedRoadmapId]
  );
  const activeRoadmap = roadmaps.find((roadmap) => roadmap.id === selectedRoadmapId) || null;
  const activeTopic = availableTopics.find((topic) => topic.id === selectedTopicId) || null;
  const conversationMatchesContext =
    conversation !== null &&
    conversation.topicId === selectedTopicId &&
    (conversation.roadmapId === selectedRoadmapId || activeTopic?.id === conversation.topicId);
  const getConversationRoadmapTitle = (item: Conversation) => {
    const topic = topics.find((candidate) => candidate.id === item.topicId);
    return (
      roadmaps.find((roadmap) => roadmap.id === item.roadmapId)?.title ||
      roadmaps.find((roadmap) => roadmap.id === topic?.roadmapId)?.title ||
      conversationTitle(item)
    );
  };

  useEffect(() => {
    if (!active && isContextual) return;
    const pendingConversation = pendingConversationRef.current;
    if (active && user && pendingConversation) {
      pendingConversationRef.current = null;
      setConversation(pendingConversation);
      setMessages(pendingConversation.messages || []);
      setConversationLoading(false);
      return;
    }

    if (historicalReadOnly) return;

    if (!active || !user || !activeRoadmap || !activeTopic) {
      setConversation(null);
      setMessages([]);
      return;
    }

    pendingConversationRef.current = null;

    let cancelled = false;
    setConversation(null);
    setMessages([]);
    setError(null);
    setConversationLoading(true);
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
        setConversationHistory((previous) => {
          const withoutCurrent = previous.filter((item) => item.id !== loadedConversation.id);
          return [loadedConversation, ...withoutCurrent].sort(
            (a, b) => timestampValue(b.updatedAt || b.createdAt) - timestampValue(a.updatedAt || a.createdAt)
          );
        });
      })
      .catch((err) => {
        if (!cancelled) setError(formatFriendlyError(err, 'Unable to load conversation.'));
      })
      .finally(() => {
        if (!cancelled) setConversationLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [active, isContextual, user?.uid, activeRoadmap?.id, activeTopic?.id, historicalReadOnly]);

  useEffect(() => {
    if (!active || location.pathname !== '/assistant') return;
    const promptKey = `${location.key}:${initialPrompt}`;
    if (initialPrompt && seededPromptRef.current !== promptKey) {
      seededPromptRef.current = promptKey;
      setInput(initialPrompt);
    }
  }, [active, initialPrompt, location.key, location.pathname]);

  useEffect(() => {
    if (!open || isWorkspace || isContextual) return;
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
  }, [open, isWorkspace, isContextual]);

  const handleRoadmapChange = (nextRoadmapId: string) => {
    setHistoricalReadOnly(false);
    setSelectedRoadmapId(nextRoadmapId);
    const nextTopics = topics
      .filter((topic) => topic.roadmapId === nextRoadmapId && topic.status !== 'locked')
      .sort((a, b) => a.orderIndex - b.orderIndex);
    setSelectedTopicId(nextTopics[0]?.id || '');
  };

  const startNewConversation = async () => {
    if (!user || !activeRoadmap || !activeTopic || conversationLoading) {
      if (!activeTopic) setSelectedTopicId(availableTopics[0]?.id || '');
      return;
    }
    setError(null);
    setConversationLoading(true);
    try {
      const newConversation = await createConversation({
        userId: user.uid,
        roadmapId: activeRoadmap.id,
        topicId: activeTopic.id,
        topicTitle: activeTopic.title,
      });
      setConversation(newConversation);
      setMessages([]);
      setHistoricalReadOnly(false);
      setInput('');
      setConversationHistory((previous) =>
        [newConversation, ...previous].sort(
          (a, b) => timestampValue(b.updatedAt || b.createdAt) - timestampValue(a.updatedAt || a.createdAt)
        )
      );
      setMobileHistoryOpen(false);
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to start a new conversation.'));
    } finally {
      setConversationLoading(false);
    }
  };

  const sendMessage = async (textToSend: string) => {
    const cleanText = textToSend.trim();
    if (!user || !cleanText || !activeRoadmap || !activeTopic || !conversationMatchesContext || !conversation || sending) return;
    setError(null);
    const userMessage: ChatMessage = {
      role: 'user',
      text: cleanText,
      timestamp: new Date().toISOString(),
    };
    const previousMessages = messages;
    const nextMessages = [...previousMessages, userMessage];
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
        history: previousMessages.map((message) => ({ role: message.role, text: message.text })),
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
        return;
      }
      try {
        const refreshedHistory = await getUserConversations(user.uid);
        setConversationHistory(
          refreshedHistory.sort(
            (a, b) => timestampValue(b.updatedAt || b.createdAt) - timestampValue(a.updatedAt || a.createdAt)
          )
        );
      } catch (historyError) {
        setError(formatFriendlyError(historyError, 'Reply saved, but conversation history could not be refreshed.'));
      }
    } catch (err) {
      setMessages(previousMessages);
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

  const filteredConversations = useMemo(() => {
    const search = historySearch.trim().toLocaleLowerCase();
    if (!search) return conversationHistory;
    return conversationHistory.filter((item) =>
      `${item.topicTitle} ${getConversationRoadmapTitle(item)} ${item.messages.map((message) => message.text).join(' ')}`
        .toLocaleLowerCase()
        .includes(search)
    );
  }, [conversationHistory, historySearch, roadmaps, topics]);

  const historyList = (
    <div className="tutor-history-content">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">Conversations</h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void startNewConversation()}
            disabled={conversationLoading || availableTopics.length === 0}
            title="Start or open a conversation for an unlocked topic"
            aria-label="New Conversation"
            className="rounded-lg p-2 text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950/40"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setHistoryOpen(false)}
            aria-label="Collapse conversation history"
            className="hidden rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 lg:inline-flex"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setMobileHistoryOpen(false)}
            aria-label="Close conversation history"
            className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>
      <div className="shrink-0 p-3">
        <label className="flex h-10 items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 dark:border-zinc-800 dark:bg-zinc-950">
          <Search className="h-4 w-4 text-zinc-400" />
          <input
            type="search"
            value={historySearch}
            onChange={(event) => setHistorySearch(event.target.value)}
            placeholder="Search conversations"
            aria-label="Search conversations"
            className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-zinc-400"
          />
        </label>
      </div>
      <div className="tutor-history-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {loadingHistory ? (
          <div className="flex items-center justify-center gap-2 px-3 py-8 text-xs text-zinc-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading conversations...
          </div>
        ) : filteredConversations.length > 0 ? (
          <ul className="space-y-1">
            {filteredConversations.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    const topicForConversation = topics.find((topic) => topic.id === item.topicId);
                    const roadmapForConversation =
                      roadmaps.find((roadmap) => roadmap.id === item.roadmapId) ||
                      roadmaps.find((roadmap) => roadmap.id === topicForConversation?.roadmapId);
                    const nextRoadmapId = roadmapForConversation?.id || '';
                    const nextTopicId = topicForConversation?.id || '';
                    const canResumeConversation =
                      Boolean(roadmapForConversation && topicForConversation) &&
                      topicForConversation?.status !== 'locked';
                    const contextWillChange =
                      nextRoadmapId !== selectedRoadmapId || nextTopicId !== selectedTopicId;
                    pendingConversationRef.current =
                      canResumeConversation && (contextWillChange || historicalReadOnly) ? item : null;
                    setHistoricalReadOnly(!canResumeConversation);
                    setSelectedRoadmapId(nextRoadmapId);
                    setSelectedTopicId(nextTopicId);
                    setConversation(item);
                    setMessages(item.messages || []);
                    setMobileHistoryOpen(false);
                  }}
                  aria-current={conversation?.id === item.id ? 'page' : undefined}
                  className={`w-full rounded-lg px-3 py-2.5 text-left transition-colors ${
                    conversation?.id === item.id
                      ? 'bg-indigo-50 text-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-100'
                      : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  <span className="block truncate text-xs font-medium">
                    {getConversationRoadmapTitle(item)}
                  </span>
                  <span className="mt-1 block truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                    {conversationTitle(item)} · {item.messages[item.messages.length - 1]?.text || 'No messages yet'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="px-4 py-8 text-center">
            <MessageSquare className="mx-auto h-6 w-6 text-zinc-400" />
            <p className="mt-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
              {historySearch ? 'No matching conversations' : 'No conversations yet'}
            </p>
            <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
              {historySearch ? 'Try another search.' : 'Choose an unlocked topic to get started.'}
            </p>
          </div>
        )}
      </div>
      <div className="shrink-0 border-t border-zinc-200 p-3 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => void startNewConversation()}
          disabled={conversationLoading || availableTopics.length === 0}
          className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" /> New Conversation
        </button>
      </div>
    </div>
  );

  const welcome = (
    <div className="flex min-h-[260px] flex-col items-center justify-center py-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
        <Bot className="h-6 w-6" />
      </div>
      <h2 className="mt-4 text-xl font-semibold text-zinc-950 dark:text-white">What would you like to learn?</h2>
      <p className="mt-2 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
        {activeTopic ? `Ask a question about ${activeTopic.title}, or choose a starting point.` : 'Select an unlocked topic to start a focused learning conversation.'}
      </p>
      {activeTopic && (
        <div className="mt-5 grid w-full max-w-xl grid-cols-1 gap-2 sm:grid-cols-2">
          {promptSuggestions.map(({ title, prompt, Icon }) => (
            <button
              key={title}
              type="button"
              onClick={() => {
                setInput(prompt);
                textareaRef.current?.focus();
              }}
              className="flex min-h-12 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-left text-xs font-medium text-zinc-700 hover:border-indigo-300 hover:bg-indigo-50/60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-indigo-800 dark:hover:bg-indigo-950/30"
            >
              <Icon className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-300" />
              {title}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const contextSelectors = (
    <div className={`grid gap-2 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800 ${isContextual ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'}`}>
      <label className="min-w-0">
        <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Roadmap</span>
        <select
          value={selectedRoadmapId}
          onChange={(event) => handleRoadmapChange(event.target.value)}
          aria-label="Select roadmap for AI Tutor"
          disabled={loadingRoadmaps || roadmaps.length === 0}
          className="h-10 w-full truncate rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
        >
          <option value="">Select a roadmap</option>
          {roadmaps.map((roadmap) => <option key={roadmap.id} value={roadmap.id}>{roadmap.title}</option>)}
        </select>
      </label>
      <label className="min-w-0">
        <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Topic</span>
        <select
          value={selectedTopicId}
          onChange={(event) => {
            setHistoricalReadOnly(false);
            setSelectedTopicId(event.target.value);
          }}
          disabled={loadingRoadmaps || availableTopics.length === 0}
          aria-label="Select topic for AI Tutor"
          className="h-10 w-full truncate rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 disabled:opacity-60"
        >
          {selectedTopicId === '' && <option value="">Select a topic</option>}
          {availableTopics.map((topic) => <option key={topic.id} value={topic.id}>{topic.title}</option>)}
        </select>
      </label>
    </div>
  );

  const chatBody = (
    <>
      {error && (
        <div role="alert" className={`mx-4 mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300 ${isWorkspace ? 'mx-auto w-full max-w-[860px]' : ''}`}>
          {error}
        </div>
      )}
      {loadingRoadmaps ? (
        <div className="flex min-h-0 flex-1 items-center justify-center text-sm text-zinc-500 dark:text-zinc-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading your learning context...
        </div>
      ) : roadmaps.length === 0 ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 text-center">
          <MessageSquare className="mb-3 h-9 w-9 text-indigo-600 dark:text-indigo-400" />
          <h2 className="font-semibold text-zinc-950 dark:text-white">Create a roadmap first</h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">The tutor uses your roadmap and topic to give focused help.</p>
          <Link to="/create-roadmap" onClick={() => setOpen(false)} className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">Create Roadmap</Link>
        </div>
      ) : (
        <>
          {contextSelectors}
          {historicalReadOnly && conversation ? (
            <>
              <p className="mx-4 mt-3 rounded-lg bg-zinc-100 px-3 py-2 text-xs text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
                This saved conversation is available to review, but its original topic is not currently available for new messages.
              </p>
              <TutorMessageList conversationId={conversation.id} messages={messages} sending={false} />
            </>
          ) : !activeTopic ? (
            conversation && messages.length > 0 ? (
              <>
                <p className="mx-4 mt-3 rounded-lg bg-zinc-100 px-3 py-2 text-xs text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
                  This saved conversation is available to review, but its original topic is not currently available for new messages.
                </p>
                <TutorMessageList conversationId={conversation.id} messages={messages} sending={false} />
              </>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-5 text-center">
                <p className="font-semibold text-zinc-950 dark:text-white">Unlock a topic to start chatting</p>
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">The tutor can help with unlocked or completed topics.</p>
              </div>
            )
          ) : conversationLoading && !conversationMatchesContext ? (
            <div className="flex min-h-0 flex-1 items-center justify-center text-xs text-zinc-500 dark:text-zinc-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading conversation...
            </div>
          ) : (
            <>
              <TutorMessageList
                conversationId={conversation?.id || null}
                messages={messages}
                sending={sending}
                emptyState={welcome}
              />
              <form onSubmit={handleSubmit} className="tutor-composer shrink-0 border-t border-zinc-200 bg-white p-3 sm:px-5 sm:py-4 dark:border-zinc-800 dark:bg-zinc-950">
                <div className={`mx-auto flex w-full max-w-[860px] items-end gap-2 rounded-xl border border-zinc-300 bg-zinc-50 p-2 focus-within:ring-2 focus-within:ring-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 ${isContextual ? 'max-w-none' : ''}`}>
                  <textarea
                    ref={textareaRef}
                    rows={1}
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                        event.preventDefault();
                        if (input.trim() && conversation && !sending) void sendMessage(input);
                      }
                    }}
                    placeholder={activeTopic ? `Message about ${activeTopic.title}...` : 'Unlock a topic first'}
                    aria-label="Message the AI Tutor"
                    disabled={!conversationMatchesContext || conversationLoading || sending || !activeTopic}
                    className="max-h-36 min-h-10 min-w-0 flex-1 resize-y bg-transparent px-2 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-zinc-100 disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    aria-label="Send message"
                    disabled={!conversationMatchesContext || conversationLoading || !input.trim() || sending || !activeTopic}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mx-auto mt-1.5 w-full max-w-[860px] px-1 text-[10px] text-zinc-500 dark:text-zinc-400">
                  Enter to send · Shift+Enter for a new line
                </p>
              </form>
            </>
          )}
        </>
      )}
    </>
  );

  if (!user) return null;

  if (isWorkspace) {
    return (
      <div className="tutor-workspace h-full min-h-0 min-w-0">
        <aside className={`tutor-history hidden min-h-0 flex-col border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 ${historyOpen ? 'tutor-history-open' : 'tutor-history-closed'}`}>
          {historyList}
        </aside>
        {!historyOpen && (
          <button type="button" onClick={() => setHistoryOpen(true)} aria-label="Expand conversation history" className="hidden h-full w-9 shrink-0 items-center justify-center border-r border-zinc-200 text-zinc-500 hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-900 lg:flex">
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        )}
        <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-white dark:bg-zinc-950" aria-label="AI Tutor conversation workspace">
          <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-200 px-4 dark:border-zinc-800 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <button type="button" onClick={() => setMobileHistoryOpen(true)} aria-label="Open conversation history" className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 lg:hidden">
                <PanelLeftOpen className="h-4 w-4" />
              </button>
              {!historyOpen && (
                <button type="button" onClick={() => setHistoryOpen(true)} aria-label="Expand conversation history" className="hidden rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 lg:inline-flex">
                  <PanelLeftOpen className="h-4 w-4" />
                </button>
              )}
              <Bot className="h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-300" />
              <h1 className="truncate text-sm font-semibold text-zinc-950 dark:text-white">
                {conversation
                  ? conversationTitle(conversation)
                  : activeTopic?.title || 'Choose a learning context'}
              </h1>
            </div>
            {context?.subtopicTitle && <p className="hidden max-w-[40%] truncate text-xs text-zinc-500 dark:text-zinc-400 sm:block">{context.subtopicTitle}</p>}
          </header>
          {chatBody}
        </section>
        {mobileHistoryOpen && (
          <div className="fixed inset-0 z-[80] flex lg:hidden">
            <button type="button" aria-label="Close conversation history" onClick={() => setMobileHistoryOpen(false)} className="absolute inset-0 bg-zinc-950/40" />
            <aside className="relative z-10 flex h-full w-[min(300px,85vw)] flex-col border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
              {historyList}
            </aside>
          </div>
        )}
      </div>
    );
  }

  if (isContextual) {
    return (
      <section ref={drawerRef} className="tutor-context-panel flex h-full min-h-0 min-w-0 flex-col bg-white dark:bg-zinc-950" aria-label="Contextual AI Tutor">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-zinc-200 px-3 py-3 dark:border-zinc-800">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white"><Bot className="h-4 w-4" /></span>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">AI Tutor</h2>
              <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">{context?.subtopicTitle || activeTopic?.title || 'Learning context'}</p>
            </div>
          </div>
          <button ref={closeButtonRef} type="button" onClick={() => setOpen(false)} aria-label="Close AI Tutor" className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="h-4 w-4" />
          </button>
        </header>
        {chatBody}
      </section>
    );
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-zinc-950/35">
      <button type="button" className="absolute inset-0 cursor-default" onClick={() => setOpen(false)} aria-label="Close AI Tutor drawer" />
      <section
        aria-label="PathCraft AI Tutor chat"
        aria-modal="true"
        role="dialog"
        tabIndex={-1}
        ref={drawerRef}
        className="relative flex h-dvh w-full flex-col overflow-hidden border-l border-zinc-200 bg-white shadow-2xl shadow-zinc-950/20 dark:border-zinc-700 dark:bg-zinc-950 sm:max-w-[430px]"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white"><Bot className="h-5 w-5" /></div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-zinc-950 dark:text-white">PathCraft AI Tutor</p>
              <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{context?.subtopicTitle ? `Lesson: ${context.subtopicTitle}` : activeTopic ? `Learning: ${activeTopic.title}` : 'Your personal learning assistant'}</p>
            </div>
          </div>
          <button ref={closeButtonRef} type="button" onClick={() => setOpen(false)} aria-label="Close AI Tutor" className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="h-4 w-4" />
          </button>
        </header>
        {chatBody}
      </section>
    </div>
  );
}
