'use client';

import { AlertTriangle, CalendarCheck, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/db/types';
import { formatHumanDate } from '@/lib/i18n/format-date';
import type { LetterheadAftercareDTO } from '@/modules/aftercare';

interface AftercareLetterheadProps {
  sheet: LetterheadAftercareDTO;
  locale?: Locale;
  backHref?: string;
}

const LABELS: Record<
  Locale,
  {
    eyebrow: string;
    printButton: string;
    backButton: string;
    dateLabel: string;
    patientLabel: string;
    planHeading: string;
    warningHeading: string;
    nextStepHeading: string;
    signatureLabel: string;
    footerNote: string;
  }
> = {
  az: {
    eyebrow: 'Baxım təlimatı',
    printButton: 'Çap et və ya yadda saxla',
    backButton: 'Həkim panelinə qayıt',
    dateLabel: 'Tarix',
    patientLabel: 'Pasiyent',
    planHeading: 'Gündəlik qulluq və tövsiyələr',
    warningHeading: 'Diqqət edilməli əlamətlər',
    nextStepHeading: 'Növbəti addım',
    signatureLabel: 'Həkim imzası',
    footerNote:
      'Bu təlimat fərdi müayinə nəticələrinə əsasən hazırlanmışdır. Əlavə sualınız olarsa klinika ilə əlaqə saxlayın.',
  },
  ru: {
    eyebrow: 'Рекомендации по уходу',
    printButton: 'Распечатать или сохранить',
    backButton: 'Вернуться в панель врача',
    dateLabel: 'Дата',
    patientLabel: 'Пациент',
    planHeading: 'Рекомендации после приёма',
    warningHeading: 'Признаки, требующие внимания',
    nextStepHeading: 'Следующий шаг',
    signatureLabel: 'Подпись врача',
    footerNote:
      'Памятка подготовлена по итогам очной консультации. При вопросах свяжитесь с клиникой.',
  },
  en: {
    eyebrow: 'Aftercare instructions',
    printButton: 'Print or save',
    backButton: 'Back to clinician studio',
    dateLabel: 'Date',
    patientLabel: 'Patient',
    planHeading: 'Care plan and recommendations',
    warningHeading: 'Warning signs',
    nextStepHeading: 'Next step',
    signatureLabel: 'Doctor signature',
    footerNote:
      'Prepared following your clinical visit. Please contact the clinic if you have any questions.',
  },
};

export function AftercareLetterhead({ sheet, locale = 'az', backHref }: AftercareLetterheadProps) {
  const labels = LABELS[locale] ?? LABELS.az;

  return (
    <div className="min-h-screen bg-surface-subtle py-6 sm:py-10 print:min-h-0 print:bg-canvas print:py-0">
      <div className="mx-auto w-full max-w-[794px] space-y-4 px-4 sm:px-6 print:max-w-none print:px-0">
        {/* Action Bar (hidden when printing) */}
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          {backHref ? (
            <a
              href={backHref}
              className="inline-flex min-h-[40px] items-center rounded-[var(--radius-md)] border border-hairline bg-canvas px-3.5 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
            >
              {labels.backButton}
            </a>
          ) : (
            <span className="text-xs font-medium text-ink-muted">{sheet.clinicName}</span>
          )}

          <Button type="button" onClick={() => window.print()} data-testid="aftercare-print-btn">
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>{labels.printButton}</span>
          </Button>
        </div>

        {/* Swiss Clinical A4 Letterhead */}
        <article
          data-testid="aftercare-letterhead"
          className="rounded-[var(--radius-lg)] border border-hairline bg-canvas p-6 sm:p-10 print:rounded-none print:border-0 print:p-0"
        >
          {/* Letterhead Header */}
          <header className="flex flex-col justify-between gap-4 border-b-2 border-primary pb-6 sm:flex-row sm:items-start">
            <div className="space-y-1">
              <p className="type-eyebrow text-primary">{labels.eyebrow}</p>
              <h1 className="font-serif text-2xl font-medium text-ink">{sheet.doctorName}</h1>
              <p className="text-sm text-ink-secondary">{sheet.doctorTitle}</p>
            </div>
            <div className="space-y-0.5 text-xs text-ink-secondary sm:text-right">
              <p className="font-medium text-ink">{sheet.clinicName}</p>
              <p>
                {sheet.addressLine}, {sheet.city}
              </p>
              <p className="font-mono tabular-nums">{sheet.phoneDisplay}</p>
            </div>
          </header>

          {/* Document Metadata Strip */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-hairline bg-surface-subtle px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              {sheet.patientName && (
                <div>
                  <span className="text-ink-muted">{labels.patientLabel}: </span>
                  <span className="font-medium text-ink">{sheet.patientName}</span>
                </div>
              )}
              {sheet.specialtyTitle && (
                <div>
                  <span className="font-medium text-primary">{sheet.specialtyTitle}</span>
                </div>
              )}
            </div>
            <div className="font-mono text-ink-secondary tabular-nums">
              {labels.dateLabel}: {formatHumanDate(sheet.issuedDate, locale, { includeYear: true })}
            </div>
          </div>

          {/* Care Plan Title & Bullets */}
          <section className="mt-7 space-y-4">
            <h2 className="font-serif text-xl font-medium text-ink sm:text-2xl">{sheet.title}</h2>
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                {labels.planHeading}
              </h3>
              <ul className="space-y-2.5">
                {sheet.instructions.map((line, index) => (
                  <li
                    key={index}
                    className="flex items-start gap-3 text-sm leading-relaxed text-ink"
                  >
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Warning Signs */}
          {sheet.warningSigns.trim().length > 0 && (
            <section className="mt-7 rounded-[var(--radius-md)] border border-warning-fg/25 bg-warning-bg p-4">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-warning-fg">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{labels.warningHeading}</span>
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink">{sheet.warningSigns}</p>
            </section>
          )}

          {/* Next Step Note */}
          {sheet.nextStepNote.trim().length > 0 && (
            <section className="mt-5 rounded-[var(--radius-md)] border border-primary-border bg-primary-subtle/60 p-4">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary">
                <CalendarCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{labels.nextStepHeading}</span>
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink">{sheet.nextStepNote}</p>
            </section>
          )}

          {/* Doctor Signature Block */}
          <footer className="mt-10 flex flex-col justify-between gap-6 border-t border-hairline pt-6 sm:flex-row sm:items-end">
            <p className="max-w-md text-xs leading-relaxed text-ink-muted">{labels.footerNote}</p>
            <div className="min-w-[180px] space-y-1 text-left sm:text-right">
              <p className="font-serif text-base font-medium text-ink">{sheet.doctorName}</p>
              <p className="text-xs text-ink-muted">{labels.signatureLabel}</p>
              <div className="mt-4 border-b border-border-strong" />
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
}
