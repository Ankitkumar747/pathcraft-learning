import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Bot, ChevronDown, Copy, UserRound } from 'lucide-react';
import type { ChatMessage } from '../types/models';
import { AssistantMessageContent } from './AssistantMessageContent';

export function TutorMessageList({
  conversationId,
  messages,
  sending,
  emptyState,
}: {
  conversationId: string | null;
  messages: ChatMessage[];
  sending: boolean;
  emptyState?: ReactNode;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const shouldFollowRef = useRef(true);
  const [showLatest, setShowLatest] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState<string | null>(null);

  const updateScrollState = () => {
    const element = scrollRef.current;
    if (!element) return;
    const distanceFromBottom = element.scrollHeight - element.scrollTop - element.clientHeight;
    shouldFollowRef.current = distanceFromBottom < 100;
    setShowLatest(distanceFromBottom >= 100);
  };

  useEffect(() => {
    const element = scrollRef.current;
    if (!element || !shouldFollowRef.current) return;
    element.scrollTop = element.scrollHeight;
    setShowLatest(false);
  }, [messages.length, sending]);

  useEffect(() => {
    shouldFollowRef.current = true;
    const element = scrollRef.current;
    if (!element) return;
    element.scrollTop = element.scrollHeight;
    setShowLatest(false);
  }, [conversationId]);

  const copyResponse = async (message: ChatMessage, id: string) => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopiedMessage(id);
      window.setTimeout(() => setCopiedMessage(null), 1600);
    } catch {
      setCopiedMessage(null);
    }
  };

  return (
    <div className="relative flex min-h-0 flex-1">
      <div
        ref={scrollRef}
        role="log"
        aria-live="polite"
        aria-relevant="additions text"
        onScroll={updateScrollState}
        className="tutor-message-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6"
      >
        <div className="mx-auto w-full max-w-[860px] space-y-6">
          {messages.length === 0 && !sending ? emptyState : null}
          {messages.map((message, index) => {
            const id = `${message.timestamp}-${index}`;
            const isUser = message.role === 'user';
            return (
              <article key={id} className={`flex min-w-0 gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
                {!isUser && (
                  <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
                    <Bot className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
                <div className={`min-w-0 max-w-[min(90%,760px)] ${isUser ? 'rounded-2xl rounded-br-md bg-indigo-50 px-4 py-3 text-zinc-900 dark:bg-indigo-950/50 dark:text-zinc-100' : 'flex-1 text-[15px] text-zinc-800 dark:text-zinc-200'}`}>
                  <div className="mb-1 flex items-center justify-between gap-3">
                    <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">{isUser ? 'You' : 'PathCraft AI'}</span>
                    {!isUser && (
                      <button
                        type="button"
                        onClick={() => void copyResponse(message, id)}
                        aria-label="Copy response"
                        className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        {copiedMessage === id ? 'Copied' : 'Copy'}
                      </button>
                    )}
                  </div>
                  {isUser
                    ? <p className="whitespace-pre-wrap break-words text-[15px] leading-7">{message.text}</p>
                    : <AssistantMessageContent text={message.text} />}
                </div>
                {isUser && (
                  <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200">
                    <UserRound className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
              </article>
            );
          })}
          {sending && (
            <div role="status" aria-label="AI Tutor is thinking" className="flex items-center gap-2 text-sm text-zinc-500">
              <Bot className="h-4 w-4 text-indigo-600" />
              <span className="animate-pulse">Thinking...</span>
            </div>
          )}
        </div>
      </div>
      {showLatest && (
        <button
          type="button"
          onClick={() => {
            const element = scrollRef.current;
            if (element) element.scrollTo({ top: element.scrollHeight, behavior: 'smooth' });
            shouldFollowRef.current = true;
            setShowLatest(false);
          }}
          className="absolute bottom-4 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 shadow-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
        >
          <ChevronDown className="h-4 w-4" /> Scroll to latest
        </button>
      )}
    </div>
  );
}
