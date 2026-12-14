'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BarChart3,
  CalendarDays,
  ExternalLink,
  FileEdit,
  Inbox,
  LogOut,
  Settings,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { BlockedDateItem } from '@/lib/scheduling/clinic-dates';
import type {
  ClinicianArticleDTO,
  ClinicianCaseDTO,
  ClinicianDashboardDTO,
  ClinicianFaqDTO,
  ClinicianMediaItemDTO,
  ClinicianRegionalScheduleDTO,
  ClinicianReviewDTO,
  ClinicianWaitlistEntryDTO,
} from '@/modules/clinician';
import type { IntakeSchemaDefinition } from '@/modules/intake/schema-loader';
import type { ClinicSettingsDTO } from '@/modules/site-config';
import type { InspectedAiAssessment } from '../../../scripts/lib/clinic-ops';
import { AnalyticsTab } from './analytics-tab';
import { AppointmentsInboxTab } from './appointments-inbox-tab';
import { ArticlesManagerTab } from './articles-manager-tab';
import { CasesManagerTab } from './cases-manager-tab';
import { ClinicSettingsTab } from './clinic-settings-tab';
import { FaqsManagerTab } from './faqs-manager-tab';
import { MediaManagerTab } from './media-manager-tab';
import { RegionalSchedulesTab } from './regional-schedules-tab';
import { ReviewsManagerTab } from './reviews-manager-tab';

interface ClinicianStudioProps {
  initialData: ClinicianDashboardDTO;
  intakeSchema: IntakeSchemaDefinition;
}

type StudioTab = 'appointments' | 'content' | 'schedule' | 'analytics' | 'settings';
type ContentSubTab = 'articles' | 'reviews' | 'faqs' | 'cases' | 'media';

export function ClinicianStudio({ initialData, intakeSchema }: ClinicianStudioProps) {
  const router = useRouter();
  const isDoctor = initialData.role === 'doctor';
  const [activeTab, setActiveTab] = useState<StudioTab>('appointments');
  const [contentTab, setContentTab] = useState<ContentSubTab>('articles');
  const [appointments, setAppointments] = useState(initialData.appointments);
  const [standaloneIntakes, setStandaloneIntakes] = useState(initialData.standaloneIntakes);
  const [articles, setArticles] = useState<ClinicianArticleDTO[]>(initialData.articles);
  const [reviews, setReviews] = useState<ClinicianReviewDTO[]>(initialData.reviews);
  const [faqs, setFaqs] = useState<ClinicianFaqDTO[]>(initialData.faqs);
  const [cases, setCases] = useState<ClinicianCaseDTO[]>(initialData.cases);
  const [mediaItems, setMediaItems] = useState<ClinicianMediaItemDTO[]>(initialData.mediaItems);
  const [settings, setSettings] = useState<ClinicSettingsDTO | null>(initialData.settings);
  const [regionalSchedules, setRegionalSchedules] = useState<ClinicianRegionalScheduleDTO[]>(
    initialData.regionalSchedules
  );
  const [blockedDates, setBlockedDates] = useState<BlockedDateItem[]>(initialData.blockedDates);
  const [waitlist, setWaitlist] = useState<ClinicianWaitlistEntryDTO[]>(initialData.waitlist);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleStatusUpdated = (appointmentId: string, nextStatus: string) => {
    setAppointments((prev) =>
      prev.map((a) => (a.id === appointmentId ? { ...a, status: nextStatus } : a))
    );
  };

  const handleClinicianNoteUpdated = (appointmentId: string, nextNote: string | null) => {
    setAppointments((prev) =>
      prev.map((a) => (a.id === appointmentId ? { ...a, clinicianNote: nextNote } : a))
    );
  };

  const handleFollowUpUpdated = (
    appointmentId: string,
    next: {
      followUpDate: string | null;
      followUpReason: string | null;
      followUpStatus: 'pending' | 'contacted' | 'booked' | null;
    }
  ) => {
    setAppointments((prev) => prev.map((a) => (a.id === appointmentId ? { ...a, ...next } : a)));
  };

  const handleAssessmentUpdated = (intakeId: string, nextAssessment: InspectedAiAssessment) => {
    setAppointments((prev) =>
      prev.map((a) =>
        a.intake?.id === intakeId
          ? { ...a, intake: { ...a.intake, aiAssessment: nextAssessment } }
          : a
      )
    );
    setStandaloneIntakes((prev) =>
      prev.map((i) => (i.id === intakeId ? { ...i, aiAssessment: nextAssessment } : i))
    );
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch('/api/clinician/logout', { method: 'POST' });
      router.push('/clinician/login');
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  const contentCount =
    articles.length + reviews.length + faqs.length + cases.length + mediaItems.length;

  const tabs: Array<{ id: StudioTab; label: string; icon: typeof Inbox; count?: number }> = [
    {
      id: 'appointments',
      label: 'Qəbullar',
      icon: Inbox,
      count: appointments.length,
    },
    ...(isDoctor
      ? [
          {
            id: 'content' as const,
            label: 'Məzmun',
            icon: FileEdit,
            count: contentCount,
          },
        ]
      : []),
    {
      id: 'schedule',
      label: 'Qəbul cədvəli',
      icon: CalendarDays,
      count: regionalSchedules.length,
    },
    ...(isDoctor
      ? [
          {
            id: 'analytics' as const,
            label: 'Statistika',
            icon: BarChart3,
          },
          {
            id: 'settings' as const,
            label: 'Klinika ayarları',
            icon: Settings,
          },
        ]
      : []),
  ];

  const contentSubTabs: Array<{ id: ContentSubTab; label: string; count: number }> = [
    { id: 'articles', label: 'Məqalələr', count: articles.length },
    { id: 'reviews', label: 'Pasiyent rəyləri', count: reviews.length },
    { id: 'faqs', label: 'Çox verilən suallar', count: faqs.length },
    { id: 'cases', label: 'Müalicə nəticələri', count: cases.length },
    { id: 'media', label: 'Media və videolar', count: mediaItems.length },
  ];

  return (
    <div className="min-h-screen bg-surface-subtle">
      {/* Studio Top Bar */}
      <header className="print:hidden sticky top-0 z-30 border-b border-hairline bg-surface-elevated">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="font-serif text-lg font-medium tracking-tight text-ink">
              Dr. Pərviz Dadaşov
            </span>
            <span
              data-testid="studio-role-badge"
              className="rounded-[var(--radius-sm)] border border-primary-border bg-primary-subtle px-2.5 py-0.5 text-xs font-semibold text-primary"
            >
              {isDoctor ? 'Həkim paneli' : 'Koordinator paneli'}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[var(--radius-md)] border border-hairline bg-canvas px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-primary"
            >
              <span>Sayta bax</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{loggingOut ? 'Çıxılır...' : 'Çıxış'}</span>
            </Button>
          </div>
        </div>

        {/* Clean Single-Row Studio Navigation */}
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <nav
            role="tablist"
            aria-label="Həkim paneli bölmələri"
            className="flex gap-1.5 overflow-x-auto border-t border-hairline pt-1.5"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={
                    isActive
                      ? 'inline-flex min-h-[42px] shrink-0 cursor-pointer items-center gap-2 border-b-2 border-primary px-3.5 text-sm font-semibold text-primary whitespace-nowrap transition-colors'
                      : 'inline-flex min-h-[42px] shrink-0 cursor-pointer items-center gap-2 border-b-2 border-transparent px-3.5 text-sm font-medium text-ink-secondary whitespace-nowrap transition-colors hover:text-ink'
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span className="rounded-[var(--radius-sm)] bg-surface-muted px-1.5 py-0.5 font-mono text-xs text-ink-muted tabular-nums">
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
        {activeTab === 'appointments' && (
          <AppointmentsInboxTab
            role={initialData.role}
            appointments={appointments}
            standaloneIntakes={isDoctor ? standaloneIntakes : []}
            regionalSchedules={regionalSchedules}
            blockedDates={blockedDates}
            intakeSchema={intakeSchema}
            clinicianDisclaimer={initialData.clinicianDisclaimer}
            onStatusUpdated={handleStatusUpdated}
            onClinicianNoteUpdated={handleClinicianNoteUpdated}
            onFollowUpUpdated={handleFollowUpUpdated}
            onAssessmentUpdated={handleAssessmentUpdated}
          />
        )}

        {isDoctor && activeTab === 'content' && (
          <div className="space-y-6">
            <div
              role="tablist"
              aria-label="Məzmun bölmələri"
              className="inline-flex max-w-full flex-wrap gap-1 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-1"
            >
              {contentSubTabs.map((sub) => {
                const isSelected = contentTab === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setContentTab(sub.id)}
                    className={
                      isSelected
                        ? 'inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[var(--radius-md)] bg-primary-subtle px-3.5 text-sm font-semibold text-primary'
                        : 'inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[var(--radius-md)] px-3.5 text-sm font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                    }
                  >
                    <span>{sub.label}</span>
                    <span className="font-mono text-xs opacity-80 tabular-nums">{sub.count}</span>
                  </button>
                );
              })}
            </div>

            {contentTab === 'articles' && (
              <ArticlesManagerTab
                articles={articles}
                specialties={initialData.specialties}
                onArticlesChanged={setArticles}
              />
            )}

            {contentTab === 'reviews' && (
              <ReviewsManagerTab
                reviews={reviews}
                specialties={initialData.specialties}
                onReviewsChanged={setReviews}
              />
            )}

            {contentTab === 'faqs' && <FaqsManagerTab faqs={faqs} onFaqsChanged={setFaqs} />}

            {contentTab === 'cases' && (
              <CasesManagerTab
                cases={cases}
                specialties={initialData.specialties}
                onCasesChanged={setCases}
              />
            )}

            {contentTab === 'media' && (
              <MediaManagerTab mediaItems={mediaItems} onMediaChanged={setMediaItems} />
            )}
          </div>
        )}

        {activeTab === 'schedule' && (
          <RegionalSchedulesTab
            schedules={regionalSchedules}
            locations={initialData.regionalLocations}
            blockedDates={blockedDates}
            waitlist={waitlist}
            onSchedulesChanged={setRegionalSchedules}
            onBlockedDatesChanged={setBlockedDates}
            onWaitlistChanged={setWaitlist}
          />
        )}

        {isDoctor && activeTab === 'analytics' && <AnalyticsTab />}

        {isDoctor && activeTab === 'settings' && settings && (
          <ClinicSettingsTab initialSettings={settings} onSettingsSaved={setSettings} />
        )}
      </main>
    </div>
  );
}
