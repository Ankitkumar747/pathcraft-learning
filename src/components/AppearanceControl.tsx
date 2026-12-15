import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type ThemePreference } from '../context/ThemeContext';

interface AppearanceControlProps {
  collapsed: boolean;
  compact?: boolean;
}

const appearanceOptions: Array<{
  value: ThemePreference;
  label: string;
  Icon: typeof Sun;
}> = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'system', label: 'System', Icon: Monitor },
];

export function AppearanceControl({ collapsed, compact = false }: AppearanceControlProps) {
  const { preference, setTheme } = useTheme();

  return (
    <section className={compact ? 'flex items-center' : 'space-y-2'} aria-label="Appearance">
      <p
        className={`px-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 ${
          compact ? 'sr-only' : collapsed ? 'lg:sr-only' : ''
        }`}
      >
        Appearance
      </p>
      <div
        role="group"
        aria-label="Color theme"
        className={`grid grid-cols-3 gap-1 ${compact ? 'rounded-lg border border-zinc-200 bg-white p-0.5 dark:border-zinc-800 dark:bg-zinc-900' : ''} ${collapsed && !compact ? 'lg:grid-cols-1' : ''}`}
      >
        {appearanceOptions.map(({ value, label, Icon }) => (
          <button
            key={value}
            type="button"
            aria-label={`Use ${label.toLowerCase()} appearance`}
            aria-pressed={preference === value}
            title={compact || collapsed ? label : undefined}
            onClick={() => setTheme(value)}
            className={`inline-flex min-w-0 items-center justify-center gap-1.5 rounded-lg text-[11px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
              compact ? 'h-8 w-8 p-1' : 'px-1.5 py-2'
            } ${
              preference === value
                ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/50 dark:text-blue-200'
                : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900'
            }`}
          >
            <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            <span className={compact ? 'sr-only' : collapsed ? 'lg:sr-only' : ''}>{label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
