'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, HelpCircle, MapPin, Search, Stethoscope } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/overlays';
import type { GlobalSearchIndexDTO } from '@/modules/clinical-cms';

interface HeaderSearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  searchIndex: GlobalSearchIndexDTO;
}

export function HeaderSearchModal({ open, onOpenChange, searchIndex }: HeaderSearchModalProps) {
  const t = useTranslations('search');
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setQuery('');
    }
    onOpenChange(nextOpen);
  };

  const normalizedQuery = query.trim().toLocaleLowerCase();

  const results = useMemo(() => {
    if (!normalizedQuery) {
      return {
        specialties: searchIndex.specialties.slice(0, 6),
        articles: searchIndex.articles.slice(0, 3),
        conditions: [],
        faqs: [],
        locations: searchIndex.locations.slice(0, 5),
      };
    }

    const match = (...fields: string[]) =>
      fields.some((f) => f.toLocaleLowerCase().includes(normalizedQuery));

    return {
      specialties: searchIndex.specialties.filter((s) => match(s.title, s.summary)),
      articles: searchIndex.articles.filter((a) => match(a.title, a.excerpt)),
      conditions: searchIndex.conditions
        .filter((c) => match(c.title, c.summary, ...c.keywords))
        .slice(0, 8),
      faqs: searchIndex.faqs.filter((f) => match(f.question, f.answer)).slice(0, 4),
      locations: searchIndex.locations.filter((l) => match(l.city, l.name)),
    };
  }, [normalizedQuery, searchIndex]);

  const totalCount =
    results.specialties.length +
    results.articles.length +
    results.conditions.length +
    results.faqs.length +
    results.locations.length;

  const closeModal = () => handleOpenChange(false);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        closeLabel={t('modalTitle')}
        className="top-[12%] max-w-2xl translate-y-0 overflow-hidden p-0 shadow-[0_16px_40px_-12px_rgba(17,24,39,0.14)]"
      >
        <DialogTitle className="sr-only">{t('modalTitle')}</DialogTitle>

        <div className="flex items-center gap-3 border-b border-hairline px-4 pr-14">
          <Search className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('placeholder')}
            aria-label={t('placeholder')}
            className="h-14 w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <kbd className="hidden rounded-[var(--radius-sm)] border border-hairline bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] text-ink-muted sm:inline-block">
            ESC
          </kbd>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-4 sm:p-5">
          {!normalizedQuery && <p className="mb-4 text-xs text-ink-muted">{t('emptyHint')}</p>}

          {totalCount === 0 ? (
            <div className="py-10 text-center text-sm text-ink-secondary">{t('noResults')}</div>
          ) : (
            <div className="space-y-5">
              {results.specialties.length > 0 && (
                <section className="space-y-2">
                  <h3 className="type-eyebrow text-ink-muted">{t('groups.specialties')}</h3>
                  <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {results.specialties.map((item) => (
                      <li key={item.slug}>
                        <Link
                          href={`/specialties/${item.slug}`}
                          onClick={closeModal}
                          className="flex min-h-[44px] items-center justify-between gap-2 rounded-[var(--radius-md)] border border-hairline px-3 py-2 text-sm font-medium text-ink transition-colors hover:border-primary/40 hover:bg-primary-subtle hover:text-primary"
                        >
                          <span className="flex items-center gap-2">
                            <Stethoscope
                              className="h-4 w-4 shrink-0 text-primary"
                              aria-hidden="true"
                            />
                            <span>{item.title}</span>
                          </span>
                          <ArrowRight
                            className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                            aria-hidden="true"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {results.conditions.length > 0 && (
                <section className="space-y-2">
                  <h3 className="type-eyebrow text-ink-muted">{t('groups.conditions')}</h3>
                  <ul className="divide-y divide-hairline overflow-hidden rounded-[var(--radius-md)] border border-hairline">
                    {results.conditions.map((item) => (
                      <li key={item.slug}>
                        <Link
                          href={`/specialties/${item.specialtySlug}`}
                          onClick={closeModal}
                          className="flex min-h-[44px] items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-surface-subtle"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-ink">{item.title}</p>
                            <p className="truncate text-xs text-ink-secondary">{item.summary}</p>
                          </div>
                          <ArrowRight
                            className="h-3.5 w-3.5 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {results.articles.length > 0 && (
                <section className="space-y-2">
                  <h3 className="type-eyebrow text-ink-muted">{t('groups.articles')}</h3>
                  <ul className="divide-y divide-hairline overflow-hidden rounded-[var(--radius-md)] border border-hairline">
                    {results.articles.map((item) => (
                      <li key={item.slug}>
                        <Link
                          href={`/guides/${item.slug}`}
                          onClick={closeModal}
                          className="flex min-h-[44px] items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-surface-subtle"
                        >
                          <div className="flex min-w-0 items-start gap-2.5">
                            <BookOpen
                              className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-ink">{item.title}</p>
                              <p className="truncate text-xs text-ink-secondary">{item.excerpt}</p>
                            </div>
                          </div>
                          <ArrowRight
                            className="h-3.5 w-3.5 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {results.faqs.length > 0 && (
                <section className="space-y-2">
                  <h3 className="type-eyebrow text-ink-muted">{t('groups.faqs')}</h3>
                  <ul className="divide-y divide-hairline overflow-hidden rounded-[var(--radius-md)] border border-hairline">
                    {results.faqs.map((item) => (
                      <li key={item.slug}>
                        <Link
                          href="/#faq"
                          onClick={closeModal}
                          className="flex min-h-[44px] items-start gap-2.5 px-3.5 py-2.5 transition-colors hover:bg-surface-subtle"
                        >
                          <HelpCircle
                            className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-ink">{item.question}</p>
                            <p className="line-clamp-1 text-xs text-ink-secondary">{item.answer}</p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {results.locations.length > 0 && (
                <section className="space-y-2">
                  <h3 className="type-eyebrow text-ink-muted">{t('groups.locations')}</h3>
                  <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {results.locations.map((item) => (
                      <li key={item.slug}>
                        <Link
                          href={
                            item.kind === 'regional_clinic'
                              ? `/book?type=regional&location=${item.slug}`
                              : '/contact'
                          }
                          onClick={closeModal}
                          className="flex min-h-[44px] items-center justify-between gap-2 rounded-[var(--radius-md)] border border-hairline px-3 py-2 text-sm transition-colors hover:border-primary/40 hover:bg-surface-subtle"
                        >
                          <span className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                            <span className="font-medium text-ink">{item.city}</span>
                          </span>
                          <span className="font-mono text-xs text-ink-muted tabular-nums">
                            {item.hoursLabel}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
