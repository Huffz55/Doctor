import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-[var(--radius-sm)] border px-2.5 py-0.5 text-xs font-medium tracking-wide',
  {
    variants: {
      variant: {
        neutral: 'border-hairline bg-surface-subtle text-ink-secondary',
        primary: 'border-primary-border bg-primary-subtle text-primary',
        success: 'border-success-fg/20 bg-success-bg text-success-fg',
        warning: 'border-warning-fg/20 bg-warning-bg text-warning-fg',
        danger: 'border-danger-fg/20 bg-danger-bg text-danger-fg',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
