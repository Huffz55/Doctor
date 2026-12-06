'use client';

import { useState } from 'react';
import { Check, Copy, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ArticleShareActionsProps {
  title: string;
  labels: {
    shareWhatsapp: string;
    copyLink: string;
    copiedLink: string;
  };
}

export function ArticleShareActions({ title, labels }: ArticleShareActionsProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission denials cleanly
    }
  };

  const handleWhatsAppShare = () => {
    const shareUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(
      `${title} — ${window.location.href}`
    )}`;
    window.open(shareUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <Button type="button" variant="secondary" size="sm" onClick={handleWhatsAppShare}>
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        {labels.shareWhatsapp}
      </Button>
      <Button type="button" variant="secondary" size="sm" onClick={handleCopy}>
        {copied ? (
          <>
            <Check className="h-4 w-4 text-success-fg" aria-hidden="true" />
            {labels.copiedLink}
          </>
        ) : (
          <>
            <Copy className="h-4 w-4" aria-hidden="true" />
            {labels.copyLink}
          </>
        )}
      </Button>
    </div>
  );
}
