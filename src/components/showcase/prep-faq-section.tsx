import { ArrowRight, Clock, MessageCircle, Phone } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import { Button } from '@/components/ui/button';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/overlays';
import type { Locale } from '@/lib/db/types';
import type { FaqDTO } from '@/modules/clinical-cms';
import type { SiteConfig } from '@/modules/site-config';

interface PrepFaqSectionProps {
  locale: Locale;
  faqs: FaqDTO[];
  config: SiteConfig;
}

export async function PrepFaqSection({ locale, faqs, config }: PrepFaqSectionProps) {
  const [tHome, tBooking] = await Promise.all([
    getTranslations({ locale, namespace: 'home' }),
    getTranslations({ locale, namespace: 'booking.reassurance' }),
  ]);

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
      <EditorialReveal direction="fromLeft" className="space-y-6 lg:col-span-8">
        <div className="space-y-2.5">
          <h2 className="type-h2">{tHome('faqTitle')}</h2>
        </div>

        <Accordion type="single" collapsible className="border-t border-hairline">
          {faqs.map((faq, index) => {
            const num = String(index + 1).padStart(2, '0');
            return (
              <AccordionItem key={index} value={`faq-${index}`}>
                <AccordionTrigger>
                  <span className="flex items-baseline gap-3.5 text-left">
                    <span className="font-mono text-xs font-medium text-primary tabular-nums">
                      {num}
                    </span>
                    <span>{faq.question}</span>
                  </span>
                </AccordionTrigger>
                <AccordionContent className="pl-8">{faq.answer}</AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      </EditorialReveal>

      <EditorialReveal direction="fromRight" delay={0.1} className="lg:col-span-4">
        <aside>
          <div className="space-y-5 rounded-[var(--radius-lg)] border border-accent-warm-border bg-surface-elevated p-6 lg:sticky lg:top-24">
            <div className="space-y-2">
              <h3 className="font-serif text-xl font-medium text-ink">{tHome('faqCardTitle')}</h3>
              <p className="text-sm leading-relaxed text-ink-secondary">{tHome('faqCardBody')}</p>
            </div>

            <div className="space-y-2.5 border-t border-hairline pt-4 text-sm text-ink-secondary">
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="font-mono text-xs text-ink tabular-nums">
                  {config.primaryClinic.weekdayHours}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <a
                  href={config.primaryClinic.phoneHref}
                  className="font-mono text-sm font-medium text-ink transition-colors hover:text-primary tabular-nums"
                >
                  {config.primaryClinic.phoneDisplay}
                </a>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 pt-1">
              <Button asChild className="w-full">
                <Link href="/book">
                  {tHome('ctaPrimary')}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="secondary" className="w-full">
                <a href={config.socials.whatsapp} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  {tBooking('whatsapp')}
                </a>
              </Button>
            </div>
          </div>
        </aside>
      </EditorialReveal>
    </div>
  );
}
