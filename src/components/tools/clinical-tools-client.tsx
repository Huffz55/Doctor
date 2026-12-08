'use client';

import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  RotateCcw,
  ScanEye,
  Sun,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  ABCDE_CRITERIA,
  calculateFitzpatrickResult,
  evaluateAbcdeChecklist,
  FITZPATRICK_QUESTIONS,
  type AbcdeCriterionKey,
} from '@/lib/clinical/self-check';
import { cn } from '@/lib/utils';

type ActiveTool = 'fitzpatrick' | 'abcde';

const ABCDE_LETTERS: Record<AbcdeCriterionKey, string> = {
  asymmetry: 'A',
  border: 'B',
  color: 'C',
  diameter: 'D',
  evolving: 'E',
};

export function ClinicalToolsClient() {
  const t = useTranslations('tools');
  const [activeTool, setActiveTool] = useState<ActiveTool>('fitzpatrick');

  // Fitzpatrick 6-question quiz state
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Array<number | null>>(
    () => Array(FITZPATRICK_QUESTIONS.length).fill(null) as Array<number | null>
  );
  const [showFitzResult, setShowFitzResult] = useState(false);

  // ABCDE checklist state
  const [abcdeChecked, setAbcdeChecked] = useState<Record<AbcdeCriterionKey, boolean>>({
    asymmetry: false,
    border: false,
    color: false,
    diameter: false,
    evolving: false,
  });

  const currentQuestion = FITZPATRICK_QUESTIONS[step] ?? FITZPATRICK_QUESTIONS[0]!;
  const currentAnswer = answers[step] ?? null;
  const allAnswered = answers.every((a) => a !== null);
  const fitzResult =
    showFitzResult && allAnswered ? calculateFitzpatrickResult(answers as number[]) : null;

  const abcdeEval = evaluateAbcdeChecklist(abcdeChecked);

  const handleSelectOption = (value: number) => {
    setAnswers((prev) => {
      const next = [...prev];
      next[step] = value;
      return next;
    });
  };

  const handleNextStep = () => {
    if (currentAnswer === null) return;
    if (step < FITZPATRICK_QUESTIONS.length - 1) {
      setStep((prev) => prev + 1);
    } else {
      setShowFitzResult(true);
    }
  };

  const handleResetFitz = () => {
    setAnswers(Array(FITZPATRICK_QUESTIONS.length).fill(null) as Array<number | null>);
    setStep(0);
    setShowFitzResult(false);
  };

  const toggleAbcde = (key: AbcdeCriterionKey) => {
    setAbcdeChecked((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const resetAbcde = () => {
    setAbcdeChecked({
      asymmetry: false,
      border: false,
      color: false,
      diameter: false,
      evolving: false,
    });
  };

  return (
    <div className="space-y-8">
      {/* Tool Selector */}
      <div
        role="tablist"
        aria-label={t('tabsAriaLabel')}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        <button
          type="button"
          role="tab"
          data-testid="tool-tab-fitzpatrick"
          aria-selected={activeTool === 'fitzpatrick'}
          onClick={() => setActiveTool('fitzpatrick')}
          className={cn(
            'flex min-h-[56px] cursor-pointer items-center gap-3 rounded-[var(--radius-lg)] border p-4 text-left transition-colors',
            activeTool === 'fitzpatrick'
              ? 'border-primary bg-primary-subtle text-primary'
              : 'border-hairline bg-canvas text-ink hover:border-border-strong'
          )}
        >
          <span
            className={cn(
              'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)]',
              activeTool === 'fitzpatrick'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-subtle text-primary'
            )}
          >
            <Sun className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold">{t('fitzpatrick.tabTitle')}</span>
            <span className="mt-0.5 block text-xs text-ink-secondary">
              {t('fitzpatrick.tabSubtitle')}
            </span>
          </span>
        </button>

        <button
          type="button"
          role="tab"
          data-testid="tool-tab-abcde"
          aria-selected={activeTool === 'abcde'}
          onClick={() => setActiveTool('abcde')}
          className={cn(
            'flex min-h-[56px] cursor-pointer items-center gap-3 rounded-[var(--radius-lg)] border p-4 text-left transition-colors',
            activeTool === 'abcde'
              ? 'border-primary bg-primary-subtle text-primary'
              : 'border-hairline bg-canvas text-ink hover:border-border-strong'
          )}
        >
          <span
            className={cn(
              'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)]',
              activeTool === 'abcde'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-subtle text-primary'
            )}
          >
            <ScanEye className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold">{t('abcde.tabTitle')}</span>
            <span className="mt-0.5 block text-xs text-ink-secondary">
              {t('abcde.tabSubtitle')}
            </span>
          </span>
        </button>
      </div>

      {/* Tool 1: Fitzpatrick I-VI Phototype Quiz */}
      {activeTool === 'fitzpatrick' && (
        <div
          data-testid="fitzpatrick-panel"
          className="rounded-[var(--radius-lg)] border border-hairline bg-canvas p-6 sm:p-8"
        >
          {!fitzResult ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="type-eyebrow text-primary">{t('fitzpatrick.eyebrow')}</p>
                  <h2 className="mt-1 font-serif text-2xl font-medium text-ink">
                    {t(`fitzpatrick.questions.${currentQuestion.key}.prompt`)}
                  </h2>
                </div>
                <span className="rounded-[var(--radius-sm)] border border-hairline bg-surface-subtle px-2.5 py-1 font-mono text-xs font-medium text-ink-secondary tabular-nums">
                  {step + 1} / {FITZPATRICK_QUESTIONS.length}
                </span>
              </div>

              {/* Progress bar */}
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full bg-primary transition-all duration-200"
                  style={{
                    width: `${Math.round(((step + 1) / FITZPATRICK_QUESTIONS.length) * 100)}%`,
                  }}
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {currentQuestion.options.map((opt) => {
                  const selected = currentAnswer === opt.value;
                  return (
                    <button
                      key={opt.labelKey}
                      type="button"
                      data-testid={`fitz-option-${opt.value}`}
                      aria-pressed={selected}
                      onClick={() => handleSelectOption(opt.value)}
                      className={cn(
                        'flex min-h-[48px] w-full cursor-pointer items-center justify-between gap-3 rounded-[var(--radius-md)] border px-4 py-3 text-left text-sm transition-colors',
                        selected
                          ? 'border-primary bg-primary-subtle font-semibold text-primary'
                          : 'border-hairline bg-canvas text-ink hover:border-border-strong hover:bg-surface-subtle'
                      )}
                    >
                      <span>{t(`fitzpatrick.options.${opt.labelKey}`)}</span>
                      <span
                        className={cn(
                          'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                          selected
                            ? 'border-primary bg-primary text-on-primary'
                            : 'border-border-strong bg-canvas'
                        )}
                      >
                        {selected && <Check className="h-3 w-3" aria-hidden="true" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={step === 0}
                  onClick={() => setStep((prev) => Math.max(0, prev - 1))}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>{t('fitzpatrick.prev')}</span>
                </Button>

                <Button
                  type="button"
                  size="sm"
                  data-testid="fitz-next-btn"
                  disabled={currentAnswer === null}
                  onClick={handleNextStep}
                >
                  <span>
                    {step === FITZPATRICK_QUESTIONS.length - 1
                      ? t('fitzpatrick.finish')
                      : t('fitzpatrick.next')}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : (
            <div data-testid="fitzpatrick-result" className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <Badge variant="primary">
                    {t('fitzpatrick.resultBadge', { type: fitzResult.phototype })}
                  </Badge>
                  <h2 className="font-serif text-2xl font-medium text-ink">
                    {t(`fitzpatrick.results.${fitzResult.phototype}.title`)}
                  </h2>
                  <p className="max-w-prose text-sm leading-relaxed text-ink-secondary">
                    {t(`fitzpatrick.results.${fitzResult.phototype}.summary`)}
                  </p>
                </div>
                <Button type="button" variant="secondary" size="sm" onClick={handleResetFitz}>
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('fitzpatrick.restart')}</span>
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-[var(--radius-md)] border border-hairline bg-surface-subtle p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    {t('fitzpatrick.spfTitle')}
                  </p>
                  <p className="mt-1 font-serif text-xl font-medium text-primary">
                    {fitzResult.spfRecommendation}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                    {t(`fitzpatrick.results.${fitzResult.phototype}.spfNote`)}
                  </p>
                </div>

                <div className="rounded-[var(--radius-md)] border border-hairline bg-surface-subtle p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    {t('fitzpatrick.laserTitle')}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-ink">
                    {t(`fitzpatrick.laserLevels.${fitzResult.laserSensitivityLevel}`)}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                    {t(`fitzpatrick.results.${fitzResult.phototype}.laserNote`)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-5">
                <p className="max-w-xl text-xs leading-relaxed text-ink-muted">{t('disclaimer')}</p>
                <Button asChild size="default" data-testid="fitz-book-cta">
                  <Link href="/book?specialty=lazer-dermatologiyasi">
                    <span>{t('bookCta')}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tool 2: ABCDE Mole Self-Check Guide */}
      {activeTool === 'abcde' && (
        <div
          data-testid="abcde-panel"
          className="space-y-6 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-6 sm:p-8"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <p className="type-eyebrow text-primary">{t('abcde.eyebrow')}</p>
              <h2 className="font-serif text-2xl font-medium text-ink">{t('abcde.heading')}</h2>
              <p className="max-w-prose text-sm leading-relaxed text-ink-secondary">
                {t('abcde.intro')}
              </p>
            </div>
            {abcdeEval.checkedCount > 0 && (
              <Button type="button" variant="secondary" size="sm" onClick={resetAbcde}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('abcde.reset')}</span>
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3">
            {ABCDE_CRITERIA.map((key) => {
              const checked = abcdeChecked[key];
              return (
                <button
                  key={key}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  data-testid={`abcde-item-${key}`}
                  onClick={() => toggleAbcde(key)}
                  className={cn(
                    'flex min-h-[60px] w-full cursor-pointer items-start gap-3.5 rounded-[var(--radius-md)] border p-4 text-left transition-colors',
                    checked
                      ? 'border-warning-fg/50 bg-warning-bg/50'
                      : 'border-hairline bg-canvas hover:border-border-strong hover:bg-surface-subtle'
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] font-mono text-sm font-semibold',
                      checked
                        ? 'bg-warning-fg text-canvas'
                        : 'border border-hairline bg-surface-subtle text-primary'
                    )}
                  >
                    {ABCDE_LETTERS[key]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink">
                      {t(`abcde.criteria.${key}.title`)}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-ink-secondary">
                      {t(`abcde.criteria.${key}.description`)}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'mt-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border',
                      checked
                        ? 'border-warning-fg bg-warning-fg text-canvas'
                        : 'border-border-strong bg-canvas'
                    )}
                  >
                    {checked && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  </span>
                </button>
              );
            })}
          </div>

          {abcdeEval.needsDermatologyCheck ? (
            <div
              data-testid="abcde-recommendation-card"
              role="status"
              className="space-y-4 rounded-[var(--radius-lg)] border border-warning-fg/40 bg-warning-bg p-5"
            >
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-warning-fg"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-ink">
                    {t('abcde.warningTitle', { count: abcdeEval.checkedCount })}
                  </h3>
                  <p className="max-w-prose text-sm leading-relaxed text-ink-secondary">
                    {t('abcde.warningBody')}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-ink-muted">{t('disclaimer')}</p>
                <Button asChild size="default" data-testid="abcde-book-cta">
                  <Link href="/book?specialty=dermatologiya">
                    <span>{t('abcde.bookDermoscopy')}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>
          ) : (
            <div
              data-testid="abcde-calm-card"
              className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-lg)] border border-hairline bg-surface-subtle p-5"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-success-fg"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-ink">{t('abcde.calmTitle')}</h3>
                  <p className="max-w-prose text-xs leading-relaxed text-ink-secondary">
                    {t('abcde.calmBody')}
                  </p>
                </div>
              </div>
              <Button asChild variant="secondary" size="sm">
                <Link href="/book?specialty=dermatologiya">
                  <span>{t('bookCta')}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
