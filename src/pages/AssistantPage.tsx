import { Bot, MessageSquare, Sparkles } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { PageContainer, SurfaceCard } from '../components/PagePrimitives';

export function AssistantPage() {
  return (
    <DashboardLayout breadcrumb="AI Learning Assistant">
      <PageContainer className="max-w-3xl">
        <SurfaceCard className="rounded-3xl p-6 text-center shadow-sm sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white">
            <Bot className="h-8 w-8" />
          </div>
          <p className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
            <Sparkles className="h-3.5 w-3.5" />
            Your topic-aware learning companion
          </p>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Meet the PathCraft AI Tutor
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            The tutor is open in the bottom-right corner. Choose a roadmap and unlocked topic, then ask for explanations,
            examples, or practice questions.
          </p>
          <div className="mt-6 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
            <MessageSquare className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
            <span>If you close the chat, reopen it with the floating bot button at the bottom-right.</span>
          </div>
        </SurfaceCard>
      </PageContainer>
    </DashboardLayout>
  );
}
