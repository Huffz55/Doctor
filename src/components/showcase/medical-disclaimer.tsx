import { Info } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MedicalDisclaimerProps {
  label: string;
  text: string;
  surface?: 'subtle' | 'canvas';
  className?: string;
}

export function MedicalDisclaimer({
  label,
  text,
  surface = 'subtle',
  className,
}: MedicalDisclaimerProps) {
  return (
    <aside
      aria-label={label}
      className={cn(
        'flex items-start gap-3 rounded-[var(--radius-md)] border border-hairline p-4 text-sm leading-relaxed text-ink-secondary md:p-5',
        surface === 'canvas' ? 'bg-canvas' : 'bg-surface-subtle',
        className
      )}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <div className="max-w-prose space-y-1">
        <p className="text-xs font-semibold text-ink">{label}</p>
        <p>{text}</p>
      </div>
    </aside>
  );
}
