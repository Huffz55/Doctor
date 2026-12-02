import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-md)] text-sm font-medium transition-all duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:pointer-events-none disabled:bg-surface-muted disabled:text-ink-muted disabled:border-hairline cursor-pointer',
  {
    variants: {
      variant: {
        primary:
          'bg-primary text-on-primary hover:bg-primary-hover hover:-translate-y-[1px] active:bg-primary-active active:translate-y-0',
        secondary:
          'border border-border-strong bg-canvas text-primary hover:bg-primary-subtle hover:border-primary active:bg-primary-border',
        inverse:
          'bg-canvas text-primary hover:bg-surface-subtle hover:-translate-y-[1px] active:translate-y-0 focus-visible:outline-on-anchor',
        'inverse-outline':
          'border border-on-anchor/45 bg-transparent text-on-anchor hover:border-on-anchor hover:bg-on-anchor/10 active:bg-on-anchor/15 focus-visible:outline-on-anchor',
        link: 'text-primary underline-offset-4 hover:text-primary-hover hover:underline px-0 min-h-0 h-auto',
      },
      size: {
        default: 'min-h-[44px] px-5 py-2.5',
        sm: 'min-h-[40px] px-4 py-2 text-sm',
        lg: 'min-h-[48px] px-6 py-3 text-base',
        icon: 'min-h-[44px] min-w-[44px] p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp ref={ref} className={cn(buttonVariants({ variant, size, className }))} {...props} />
    );
  }
);
Button.displayName = 'Button';

export { buttonVariants };
