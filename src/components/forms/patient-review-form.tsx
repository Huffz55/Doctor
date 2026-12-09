'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/form-primitives';
import { Input, Textarea } from '@/components/ui/input';
import type { Locale } from '@/lib/db/types';

interface PatientReviewFormProps {
  locale: Locale;
  code: string;
}

interface InviteMeta {
  clinicName: string;
  specialtyLabel: string;
}

const COPY: Record<
  Locale,
  {
    eyebrow: string;
    title: string;
    subtitle: string;
    loading: string;
    invalidTitle: string;
    invalidBody: string;
    usedBody: string;
    ratingLabel: string;
    nameLabel: string;
    namePlaceholder: string;
    quoteLabel: string;
    quotePlaceholder: string;
    submit: string;
    submitting: string;
    successTitle: string;
    successBody: string;
    nameError: string;
    quoteError: string;
    networkError: string;
    starAria: (n: number) => string;
  }
> = {
  az: {
    eyebrow: 'Pasiyent rəyi',
    title: 'Müayinə təcrübənizi bölüşün',
    subtitle: 'Qısa rəyiniz digər pasiyentlərin doğru seçim etməsinə kömək edir.',
    loading: 'Dəvət yoxlanılır...',
    invalidTitle: 'Keçid etibarlı deyil',
    invalidBody: 'Bu rəy dəvəti tapılmadı və ya müddəti bitib.',
    usedBody: 'Bu rəy dəvəti artıq istifadə olunub.',
    ratingLabel: 'Qiymətləndirmə',
    nameLabel: 'Adınız və ya inisiallarınız',
    namePlaceholder: 'Məsələn: Leyla Ə.',
    quoteLabel: 'Qısa rəyiniz',
    quotePlaceholder: 'Müayinə və həkim yanaşması haqqında təəssüratlarınız...',
    submit: 'Rəyi göndər',
    submitting: 'Göndərilir...',
    successTitle: 'Rəyiniz qəbul olundu',
    successBody: 'Rəyiniz üçün təşəkkür edirik. Yoxlandıqdan sonra saytda yerləşdiriləcək.',
    nameError: 'Zəhmət olmasa adınızı və ya inisiallarınızı daxil edin.',
    quoteError: 'Rəy mətni ən azı 10 simvol olmalıdır.',
    networkError: 'Bağlantı xətası baş verdi. Zəhmət olmasa yenidən cəhd edin.',
    starAria: (n) => `${n} ulduz`,
  },
  ru: {
    eyebrow: 'Отзыв пациента',
    title: 'Поделитесь впечатлением о приёме',
    subtitle: 'Ваш короткий отзыв помогает другим пациентам сделать уверенный выбор.',
    loading: 'Проверка приглашения...',
    invalidTitle: 'Ссылка недействительна',
    invalidBody: 'Приглашение не найдено или срок его действия истёк.',
    usedBody: 'Это приглашение уже использовано.',
    ratingLabel: 'Оценка',
    nameLabel: 'Ваше имя или инициалы',
    namePlaceholder: 'Например: Лейла А.',
    quoteLabel: 'Ваш отзыв',
    quotePlaceholder: 'Поделитесь впечатлением о консультации и отношении врача...',
    submit: 'Отправить отзыв',
    submitting: 'Отправка...',
    successTitle: 'Отзыв принят',
    successBody: 'Спасибо за ваш отзыв. После проверки он будет опубликован на сайте.',
    nameError: 'Пожалуйста, укажите имя или инициалы.',
    quoteError: 'Текст отзыва должен содержать не менее 10 символов.',
    networkError: 'Ошибка соединения. Пожалуйста, попробуйте снова.',
    starAria: (n) => `${n} из 5`,
  },
  en: {
    eyebrow: 'Patient review',
    title: 'Share your visit experience',
    subtitle: 'Your brief feedback helps other patients make an informed decision.',
    loading: 'Checking invitation...',
    invalidTitle: 'Invitation unavailable',
    invalidBody: 'This review invitation could not be found or has expired.',
    usedBody: 'This review invitation has already been used.',
    ratingLabel: 'Rating',
    nameLabel: 'Your name or initials',
    namePlaceholder: 'Example: Leyla A.',
    quoteLabel: 'Your review',
    quotePlaceholder: 'Share your impressions of the consultation and care...',
    submit: 'Submit review',
    submitting: 'Submitting...',
    successTitle: 'Review received',
    successBody: 'Thank you for your review. It will be published on the site after approval.',
    nameError: 'Please enter your name or initials.',
    quoteError: 'Please write at least 10 characters.',
    networkError: 'Connection error. Please try again.',
    starAria: (n) => `${n} out of 5 stars`,
  },
};

export function PatientReviewForm({ locale, code }: PatientReviewFormProps) {
  const copy = COPY[locale] ?? COPY.az;
  const [status, setStatus] = useState<'loading' | 'ready' | 'invalid' | 'used' | 'submitted'>(
    code ? 'loading' : 'invalid'
  );
  const [meta, setMeta] = useState<InviteMeta | null>(null);
  const [rating, setRating] = useState(5);
  const [authorDisplayName, setAuthorDisplayName] = useState('');
  const [quote, setQuote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!code) {
      return;
    }

    let cancelled = false;
    fetch(`/api/reviews/invite?code=${encodeURIComponent(code)}&locale=${locale}`)
      .then(async (res) => {
        const json = (await res.json()) as {
          ok: boolean;
          code?: string;
          data?: InviteMeta;
        };
        if (cancelled) return;
        if (res.ok && json.ok && json.data) {
          setMeta(json.data);
          setStatus('ready');
        } else if (json.code === 'ALREADY_USED') {
          setStatus('used');
        } else {
          setStatus('invalid');
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('invalid');
      });

    return () => {
      cancelled = true;
    };
  }, [code, locale]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (authorDisplayName.trim().length < 2) {
      setError(copy.nameError);
      return;
    }
    if (quote.trim().length < 10) {
      setError(copy.quoteError);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/reviews/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          rating,
          authorDisplayName: authorDisplayName.trim(),
          quote: quote.trim(),
          locale,
        }),
      });
      const json = (await res.json()) as { ok: boolean; code?: string; message?: string };
      if (!res.ok || !json.ok) {
        if (json.code === 'ALREADY_USED') {
          setStatus('used');
          return;
        }
        setError(json.message ?? copy.networkError);
        return;
      }
      setStatus('submitted');
    } catch {
      setError(copy.networkError);
    } finally {
      setSubmitting(false);
    }
  };

  if (status === 'loading') {
    return (
      <div className="rounded-[var(--radius-lg)] border border-hairline bg-canvas p-8 text-center text-sm text-ink-secondary">
        {copy.loading}
      </div>
    );
  }

  if (status === 'invalid' || status === 'used') {
    return (
      <div
        data-testid="review-invite-error"
        className="space-y-2 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-8 text-center"
      >
        <h2 className="font-serif text-2xl font-medium text-ink">{copy.invalidTitle}</h2>
        <p className="text-sm text-ink-secondary">
          {status === 'used' ? copy.usedBody : copy.invalidBody}
        </p>
      </div>
    );
  }

  if (status === 'submitted') {
    return (
      <div
        data-testid="review-submit-success"
        className="space-y-3 rounded-[var(--radius-lg)] border border-primary-border bg-canvas p-8 text-center"
      >
        <CheckCircle2 className="mx-auto h-10 w-10 text-success-fg" aria-hidden="true" />
        <h2 className="font-serif text-2xl font-medium text-ink">{copy.successTitle}</h2>
        <p className="mx-auto max-w-md text-sm leading-relaxed text-ink-secondary">
          {copy.successBody}
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      data-testid="patient-review-form"
      className="space-y-5 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-6 sm:p-8"
    >
      <div className="space-y-1 border-b border-hairline pb-4">
        <p className="type-eyebrow text-primary">{copy.eyebrow}</p>
        <h1 className="font-serif text-2xl font-medium text-ink sm:text-3xl">{copy.title}</h1>
        <p className="text-sm text-ink-secondary">{copy.subtitle}</p>
        {meta && (
          <p className="pt-1 text-xs font-medium text-ink-muted">
            {meta.clinicName} · {meta.specialtyLabel}
          </p>
        )}
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-ink">{copy.ratingLabel}</legend>
        <div className="flex items-center gap-2">
          {[1, 2, 3, 4, 5].map((value) => {
            const active = value <= rating;
            return (
              <button
                key={value}
                type="button"
                data-testid={`review-star-${value}`}
                aria-label={copy.starAria(value)}
                aria-pressed={value === rating}
                onClick={() => setRating(value)}
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-[var(--radius-md)] border border-hairline bg-surface-subtle transition-colors hover:border-primary"
              >
                <Star
                  className={
                    active ? 'h-5 w-5 fill-primary text-primary' : 'h-5 w-5 text-ink-muted'
                  }
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <Label htmlFor="patient-review-name">{copy.nameLabel}</Label>
        <Input
          id="patient-review-name"
          data-testid="patient-review-name"
          value={authorDisplayName}
          onChange={(e) => setAuthorDisplayName(e.target.value)}
          placeholder={copy.namePlaceholder}
          maxLength={80}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="patient-review-quote">{copy.quoteLabel}</Label>
        <Textarea
          id="patient-review-quote"
          data-testid="patient-review-quote"
          rows={4}
          value={quote}
          onChange={(e) => setQuote(e.target.value)}
          placeholder={copy.quotePlaceholder}
          maxLength={1000}
          required
        />
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border border-danger-fg/30 bg-danger-bg px-4 py-3 text-sm font-medium text-danger-fg"
        >
          {error}
        </div>
      )}

      <Button
        type="submit"
        size="lg"
        disabled={submitting}
        data-testid="patient-review-submit"
        className="w-full sm:w-auto"
      >
        {submitting ? copy.submitting : copy.submit}
      </Button>
    </form>
  );
}
