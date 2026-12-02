import { getTranslations } from 'next-intl/server';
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
    <div className="space-y-10">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-4">
          <h2 className="type-h2">{tHome('faqTitle')}</h2>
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

      <MedicalDisclaimer label={tDisclaimer('label')} text={disclaimer} surface="canvas" />
    </div>
  );
}
