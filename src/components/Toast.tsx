import { Check } from 'lucide-react';

interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-1/2 z-[90] -translate-x-1/2 md:bottom-6 animate-toast-in pointer-events-none"
    >
      <div className="flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)]/95 px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] shadow-lg backdrop-blur-md whitespace-nowrap">
        <Check className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
        <span className="py-0.5">{message}</span>
      </div>
    </div>
  );
}
