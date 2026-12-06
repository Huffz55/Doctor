import type { SiteConfig } from '@/modules/site-config';
import { cn } from '@/lib/utils';

interface SocialLinksProps {
  socials: SiteConfig['socials'];
  className?: string;
  size?: 'sm' | 'md';
  variant?: 'light' | 'dark';
}

export function SocialLinks({
  socials,
  className,
  size = 'md',
  variant = 'light',
}: SocialLinksProps) {
  const dimensionClass = size === 'sm' ? 'h-10 w-10' : 'h-11 w-11';
  const items = [
    {
      key: 'whatsapp',
      label: 'WhatsApp',
      href: socials.whatsapp,
      icon: (
        <svg
          viewBox="0 0 24 24"
          className="h-[18px] w-[18px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 11.5a8.5 8.5 0 0 1-12.56 7.47L3 20.5l1.53-5.22A8.5 8.5 0 1 1 21 11.5Z" />
          <path d="M9.5 9.2c.2-.5.5-.5.8-.5h.5c.2 0 .4.1.5.4l.7 1.6c.1.2.1.4 0 .6l-.4.5c-.1.2-.2.3 0 .6.4.7 1.1 1.4 1.9 1.8.2.1.4.1.6-.1l.5-.5c.2-.2.4-.2.6-.1l1.5.7c.2.1.4.3.4.5v.5c0 .4-.4.9-.9 1.1-.6.2-1.9.3-3.6-.5-1.9-.9-3.3-2.5-4.1-4.2-.7-1.4-.5-2.6-.3-3.1Z" />
        </svg>
      ),
    },
    {
      key: 'facebook',
      label: 'Facebook',
      href: socials.facebook,
      icon: (
        <svg
          viewBox="0 0 24 24"
          className="h-[18px] w-[18px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
        </svg>
      ),
    },
    {
      key: 'instagram',
      label: 'Instagram',
      href: socials.instagram,
      icon: (
        <svg
          viewBox="0 0 24 24"
          className="h-[18px] w-[18px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
        </svg>
      ),
    },
    {
      key: 'tiktok',
      label: 'TikTok',
      href: socials.tiktok,
      icon: (
        <svg
          viewBox="0 0 24 24"
          className="h-[18px] w-[18px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
        </svg>
      ),
    },
    {
      key: 'youtube',
      label: 'YouTube',
      href: socials.youtube,
      icon: (
        <svg
          viewBox="0 0 24 24"
          className="h-[18px] w-[18px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19.1c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.43z" />
          <polygon
            points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      ),
    },
  ];

  return (
    <div className={cn('flex flex-wrap items-center gap-2.5', className)}>
      {items.map((item) => (
        <a
          key={item.key}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={item.label}
          title={item.label}
          className={cn(
            'inline-flex items-center justify-center rounded-full border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2',
            variant === 'dark'
              ? 'border-on-anchor/20 bg-on-anchor/5 text-on-anchor-muted hover:border-on-anchor/50 hover:bg-on-anchor hover:text-anchor focus-visible:outline-on-anchor'
              : 'border-hairline bg-canvas text-ink-secondary hover:border-primary hover:bg-primary hover:text-on-primary focus-visible:outline-primary',
            dimensionClass
          )}
        >
          {item.icon}
        </a>
      ))}
    </div>
  );
}
