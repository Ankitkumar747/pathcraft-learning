interface CreationStep {
  label: string;
}

export function CreationStepIndicator({
  steps,
  currentStep,
}: {
  steps: CreationStep[];
  currentStep: number;
}) {
  return (
    <ol
      aria-label="Roadmap creation progress"
      className="flex w-full items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900"
    >
      {steps.map((step, index) => (
        <li
          key={step.label}
          aria-current={index === currentStep ? 'step' : undefined}
          className="flex min-w-0 flex-1 items-center gap-2"
        >
          <span
            className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
              index === currentStep
                ? 'bg-indigo-600 text-white'
                : index < currentStep
                  ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                  : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
            }`}
          >
            {index + 1}
          </span>
          <span
            className={`min-w-0 text-[11px] font-medium sm:text-xs ${
              index === currentStep
                ? 'text-zinc-950 dark:text-white'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            {step.label}
          </span>
          {index < steps.length - 1 && (
            <span
              aria-hidden="true"
              className="h-px min-w-2 flex-1 bg-zinc-200 dark:bg-zinc-700"
            />
          )}
        </li>
      ))}
    </ol>
  );
}
