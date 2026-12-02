import { ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/overlays';
import type { Locale } from '@/lib/db/types';
import type { FaqDTO } from '@/modules/clinical-cms';
import { MedicalDisclaimer } from './medical-disclaimer';

interface PrepFaqSectionProps {
  locale: Locale;
  faqs: FaqDTO[];
  disclaimer: string;
}

export async function PrepFaqSection({ locale, faqs, disclaimer }: PrepFaqSectionProps) {
  const tHome = await getTranslations({ locale, namespace: 'home' });
  const tDisclaimer = await getTranslations({ locale, namespace: 'disclaimer' });

  return (
    <div className="space-y-14">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-4">
          <h2 className="font-serif text-[1.625rem] font-medium leading-tight tracking-[-0.015em] text-ink md:text-[2.125rem]">
            {tHome('faqTitle')}
          </h2>
          <p className="text-sm leading-relaxed text-ink-secondary">{tHome('ctaBody')}</p>
        </div>

        <div className="lg:col-span-8">
          <Accordion type="single" collapsible className="border-t border-hairline">
            {faqs.map((faq, index) => (
              <AccordionItem key={index} value={`faq-${index}`}>
                <AccordionTrigger>{faq.question}</AccordionTrigger>
                <AccordionContent>{faq.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>

      <div className="flex flex-col justify-between gap-6 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-6 md:flex-row md:items-center md:p-8">
        <div className="max-w-xl space-y-2">
          <h3 className="font-serif text-2xl font-medium text-ink">{tHome('ctaTitle')}</h3>
          <p className="text-sm leading-relaxed text-ink-secondary">{tHome('ctaBody')}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button asChild size="lg">
            <Link href="/book">
              {tHome('ctaPrimary')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
          <Button asChild variant="secondary" size="lg">
            <Link href="/intake">{tHome('ctaSecondary')}</Link>
          </Button>
        </div>
      </div>

      <MedicalDisclaimer label={tDisclaimer('label')} text={disclaimer} />
    </div>
  );
}
