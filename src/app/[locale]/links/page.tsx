import type { Metadata } from 'next';
import Image from 'next/image';
import {
  CalendarCheck,
  ChevronRight,
  Clock,
  ClipboardCheck,
  ExternalLink,
  Images,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { SocialLinks } from '@/components/layout/social-links';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { resolveLocalized } from '@/lib/i18n/localize';
import { getResolvedClinicConfig } from '@/modules/site-config';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const [config, tLinks] = await Promise.all([
    getResolvedClinicConfig(),
    getTranslations({ locale, namespace: 'links' }),
  ]);
  const doctorName = resolveLocalized(config.doctor.fullName, locale);
  const title = `${doctorName} — ${tLinks('pageTitle')}`;
  const description = resolveLocalized(config.doctor.title, locale);
  return {
    title,
    description,
  };
}

export default async function SocialLinksHubPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [config, tLinks] = await Promise.all([
    getResolvedClinicConfig(),
    getTranslations({ locale, namespace: 'links' }),
  ]);

  const doctorName = resolveLocalized(config.doctor.fullName, locale);
  const doctorTitle = resolveLocalized(config.doctor.title, locale);
  const clinicName = resolveLocalized(config.primaryClinic.name, locale);
  const addressLine = resolveLocalized(config.primaryClinic.addressLine, locale);
  const city = resolveLocalized(config.primaryClinic.city, locale);

  return (
    <section
      data-testid="social-links-page"
      className="min-h-[calc(100vh-140px)] bg-surface-subtle py-10 sm:py-14"
    >
      <div className="mx-auto w-full max-w-[460px] px-4">
        <div className="rounded-[var(--radius-lg)] border border-hairline bg-canvas p-6 shadow-xs sm:p-8">
          {/* Physician Header */}
          <div className="flex flex-col items-center text-center">
            <div className="relative h-24 w-24 overflow-hidden rounded-full border-2 border-primary-border bg-surface-subtle">
              <Image
                src={config.doctor.portraitUrl}
                alt={doctorName}
                fill
                sizes="96px"
                priority
                className="object-cover object-top"
              />
            </div>

            <h1 className="mt-4 font-serif text-2xl font-medium tracking-tight text-ink">
              {doctorName}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">{doctorTitle}</p>

            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-primary-border bg-primary-subtle px-3 py-1 text-xs font-medium text-primary">
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">
                {tLinks('hoursPill', { hours: config.primaryClinic.weekdayHours })}
              </span>
            </div>
          </div>

          {/* Primary Booking CTA */}
          <div className="mt-6">
            <Button asChild className="min-h-[48px] w-full text-sm font-semibold">
              <Link href="/book" data-testid="links-book-cta">
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                <span>{tLinks('bookPrimary')}</span>
              </Link>
            </Button>
          </div>

          {/* Stacked Action Links */}
          <nav aria-label={tLinks('pageTitle')} className="mt-4 space-y-2.5">
            <a
              href={config.socials.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[var(--radius-md)] border border-hairline bg-canvas px-4 py-3 text-sm font-medium text-ink transition-colors hover:border-primary hover:bg-primary-subtle/50 hover:text-primary"
            >
              <span className="flex items-center gap-3">
                <MessageCircle className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>{tLinks('whatsapp')}</span>
              </span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
            </a>

            <a
              href={config.primaryClinic.phoneHref}
              className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[var(--radius-md)] border border-hairline bg-canvas px-4 py-3 text-sm font-medium text-ink transition-colors hover:border-primary hover:bg-primary-subtle/50 hover:text-primary"
            >
              <span className="flex items-center gap-3">
                <Phone className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>{tLinks('callClinic')}</span>
              </span>
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                {config.primaryClinic.phoneDisplay}
              </span>
            </a>

            <a
              href={config.primaryClinic.mapDirectionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[var(--radius-md)] border border-hairline bg-canvas px-4 py-3 text-sm font-medium text-ink transition-colors hover:border-primary hover:bg-primary-subtle/50 hover:text-primary"
            >
              <span className="flex min-w-0 items-center gap-3">
                <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate">{tLinks('addressAndMap')}</span>
              </span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
            </a>

            <a
              href="/api/clinic/vcard"
              download="dr-perviz-dadasov.vcf"
              data-testid="links-vcard-btn"
              className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[var(--radius-md)] border border-primary-border bg-primary-subtle/50 px-4 py-3 text-sm font-medium text-primary transition-colors hover:border-primary hover:bg-primary-subtle"
            >
              <span className="flex items-center gap-3">
                <UserPlus className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>{tLinks('addToContacts')}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            </a>

            <Link
              href="/status"
              className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[var(--radius-md)] border border-hairline bg-canvas px-4 py-3 text-sm font-medium text-ink transition-colors hover:border-primary hover:bg-primary-subtle/50 hover:text-primary"
            >
              <span className="flex items-center gap-3">
                <ClipboardCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>{tLinks('checkStatus')}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
            </Link>

            {config.features.enableSelfCheckTools && (
              <Link
                href="/tools"
                data-testid="links-tools-btn"
                className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[var(--radius-md)] border border-hairline bg-canvas px-4 py-3 text-sm font-medium text-ink transition-colors hover:border-primary hover:bg-primary-subtle/50 hover:text-primary"
              >
                <span className="flex items-center gap-3">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{tLinks('selfCheckTools')}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
              </Link>
            )}

            {config.features.enableBeforeAfter && (
              <Link
                href="/results"
                data-testid="links-results-btn"
                className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[var(--radius-md)] border border-hairline bg-canvas px-4 py-3 text-sm font-medium text-ink transition-colors hover:border-primary hover:bg-primary-subtle/50 hover:text-primary"
              >
                <span className="flex items-center gap-3">
                  <Images className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{tLinks('beforeAfterResults')}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
              </Link>
            )}
          </nav>

          {/* Clinic Address Footer + Social Channels */}
          <div className="mt-6 border-t border-hairline pt-5 text-center">
            <p className="text-xs font-medium text-ink">{clinicName}</p>
            <p className="mt-0.5 text-xs text-ink-muted">
              {addressLine}, {city}
            </p>

            <SocialLinks socials={config.socials} size="sm" className="mt-4 justify-center" />
          </div>
        </div>
      </div>
    </section>
  );
}
