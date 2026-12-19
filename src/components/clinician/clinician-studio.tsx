'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import {
  BarChart3,
  CalendarDays,
  ExternalLink,
  FileEdit,
  Inbox,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  X,
} from 'lucide-react';
import type { BlockedDateItem } from '@/lib/scheduling/clinic-dates';
import { cn } from '@/lib/utils';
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

const VIEW_TITLES: Record<StudioTab, string> = {
  appointments: 'Qəbullar',
  content: 'Məzmun',
  schedule: 'Qəbul cədvəli',
  analytics: 'Statistika',
  settings: 'Klinika ayarları',
};

const SIDEBAR_COLLAPSED_STORAGE_KEY = 'clinician-sidebar-collapsed';
const SIDEBAR_STORAGE_EVENT = 'clinician-sidebar-change';
let sidebarCollapsedFallback = false;

function subscribeSidebarCollapsed(callback: () => void): () => void {
  const onChange = () => callback();
  window.addEventListener('storage', onChange);
  window.addEventListener(SIDEBAR_STORAGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(SIDEBAR_STORAGE_EVENT, onChange);
  };
}

function getSidebarCollapsedSnapshot(): boolean {
  try {
    const saved = window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY);
    if (saved === 'true' || saved === 'false') {
      return saved === 'true';
    }
  } catch {
    // Fallback to in-memory state when storage is unavailable
  }
  return sidebarCollapsedFallback;
}

function getSidebarCollapsedServerSnapshot(): boolean {
  return false;
}

export function ClinicianStudio({ initialData, intakeSchema }: ClinicianStudioProps) {
  const router = useRouter();
  const isDoctor = initialData.role === 'doctor';
  const [activeTab, setActiveTab] = useState<StudioTab>('appointments');
  const [contentTab, setContentTab] = useState<ContentSubTab>('articles');
  const sidebarCollapsed = useSyncExternalStore(
    subscribeSidebarCollapsed,
    getSidebarCollapsedSnapshot,
    getSidebarCollapsedServerSnapshot
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  const handleToggleSidebar = () => {
    const next = !sidebarCollapsed;
    sidebarCollapsedFallback = next;
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage write errors in restricted environments
    }
    window.dispatchEvent(new Event(SIDEBAR_STORAGE_EVENT));
  };

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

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

  const handleSelectTab = (tabId: StudioTab) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  const renderSidebarBody = (isMobileDrawer = false) => {
    const isCollapsed = !isMobileDrawer && sidebarCollapsed;

    return (
      <div className="flex h-full flex-col overflow-hidden">
        {/* Top: Monogram + Doctor Name + Quiet Clinic Subtitle + Collapse Toggle */}
        <div
          className={cn(
            'flex shrink-0 items-center pb-4 pt-4',
            isCollapsed ? 'flex-col gap-2.5 px-2' : 'justify-between gap-2 px-4'
          )}
        >
          <div
            className={cn('flex min-w-0 items-center', isCollapsed ? 'justify-center' : 'gap-2.5')}
          >
            <div
              aria-hidden="true"
              title="Dr. Pərviz Dadaşov — Məlhəm Beynəlxalq Hospital"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border border-primary-border bg-primary font-serif text-xs font-medium tracking-wide text-on-primary"
            >
              PD
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <p className="truncate font-serif text-[14.5px] font-medium leading-tight text-ink">
                  Dr. Pərviz Dadaşov
                </p>
                <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                  Məlhəm Beynəlxalq Hospital
                </p>
              </div>
            )}
          </div>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Menyunu bağla"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl text-ink-secondary transition-colors hover:bg-surface-elevated hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleToggleSidebar}
              data-testid="studio-sidebar-toggle"
              aria-expanded={!isCollapsed}
              aria-label={isCollapsed ? 'Yan menyunu genişləndir' : 'Yan menyunu yığ'}
              title={isCollapsed ? 'Yan menyunu genişləndir' : 'Yan menyunu yığ'}
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-surface-elevated hover:text-ink"
            >
              {isCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        {!isDoctor && (
          <div className={cn('pb-3', isCollapsed ? 'flex justify-center px-2' : 'px-4')}>
            <span
              data-testid="studio-role-badge"
              title="Koordinator paneli"
              className={cn(
                'inline-flex items-center justify-center rounded-xl border border-primary-border bg-primary-subtle text-[11px] font-semibold text-primary',
                isCollapsed ? 'h-7 w-7' : 'px-2.5 py-1'
              )}
            >
              {isCollapsed ? (
                <>
                  <span aria-hidden="true">K</span>
                  <span className="sr-only">Koordinator paneli</span>
                </>
              ) : (
                'Koordinator paneli'
              )}
            </span>
          </div>
        )}

        {/* Primary Sidebar Navigation */}
        <nav
          role="tablist"
          aria-label="Həkim paneli bölmələri"
          data-testid={isMobileDrawer ? 'studio-mobile-nav' : 'studio-sidebar-nav'}
          className={cn('flex-1 space-y-1 overflow-y-auto py-1', isCollapsed ? 'px-2' : 'px-2.5')}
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
                data-active={isActive ? 'true' : 'false'}
                title={isCollapsed ? tab.label : undefined}
                onClick={() => handleSelectTab(tab.id)}
                className={cn(
                  'studio-nav-item relative flex min-h-[40px] w-full cursor-pointer items-center border border-transparent text-sm',
                  isCollapsed ? 'justify-center px-0' : 'justify-between gap-2 px-3'
                )}
              >
                <span
                  className={cn(
                    'flex min-w-0 items-center',
                    isCollapsed ? 'justify-center' : 'gap-2.5'
                  )}
                >
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0 transition-colors',
                      isActive ? 'text-primary' : 'text-ink-muted'
                    )}
                    aria-hidden="true"
                  />
                  <span
                    className={cn(
                      isCollapsed ? 'sr-only' : 'truncate',
                      isActive ? 'font-semibold' : 'font-medium'
                    )}
                  >
                    {tab.label}
                  </span>
                </span>

                {!isCollapsed && tab.count !== undefined && (
                  <span
                    className={cn(
                      'rounded-lg px-2 py-0.5 font-mono text-[11px] tabular-nums',
                      isActive ? 'bg-primary-subtle font-semibold text-primary' : 'text-ink-muted'
                    )}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Pinned: Public Site + Logout */}
        <div
          className={cn(
            'mt-auto space-y-1 border-t border-hairline py-3',
            isCollapsed ? 'px-2' : 'px-2.5'
          )}
        >
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            title={isCollapsed ? 'İctimai sayta bax' : undefined}
            className={cn(
              'studio-nav-item relative flex min-h-[38px] w-full items-center text-xs font-medium',
              isCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
            )}
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
            <span className={isCollapsed ? 'sr-only' : 'truncate'}>İctimai sayta bax</span>
          </a>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            title={isCollapsed ? 'Çıxış' : undefined}
            className={cn(
              'studio-nav-item relative flex min-h-[38px] w-full cursor-pointer items-center text-xs font-medium disabled:opacity-50',
              isCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
            )}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
            <span className={isCollapsed ? 'sr-only' : 'truncate'}>
              {loggingOut ? 'Çıxılır...' : 'Çıxış'}
            </span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="studio-shell flex min-h-screen w-full overflow-x-clip">
      {/* Collapsible Fixed Desktop Warm Porcelain Left Sidebar */}
      <aside
        aria-label="Həkim paneli yan menyu"
        data-testid="studio-sidebar"
        data-collapsed={sidebarCollapsed ? 'true' : 'false'}
        className="studio-sidebar studio-sidebar-shell print:hidden hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:flex-col lg:border-r"
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Slide-In Navigation Drawer (< lg) */}
      {mobileMenuOpen && (
        <div
          className="print:hidden fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Həkim paneli menyusu"
        >
          <div
            className="studio-backdrop-enter fixed inset-0"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="studio-mobile-nav-panel relative z-10 flex h-full w-[264px] max-w-[84vw] flex-col">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}

      {/* Main Workspace Column */}
      <div
        data-sidebar-collapsed={sidebarCollapsed ? 'true' : 'false'}
        className="studio-workspace-shell flex min-w-0 flex-1 flex-col"
      >
        {/* Slim Mobile-Only Top Bar (< lg) — Removed on Desktop to Reclaim Vertical Space */}
        <header className="studio-topbar print:hidden sticky top-0 z-20 flex h-12 shrink-0 items-center justify-between gap-3 border-b px-3.5 sm:px-5 lg:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Menyunu aç"
              data-testid="studio-mobile-menu-trigger"
              className="studio-control inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border bg-surface-elevated text-ink-secondary transition-colors hover:text-ink"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <h1 className="truncate font-serif text-lg font-medium tracking-tight text-ink">
              {VIEW_TITLES[activeTab]}
            </h1>
          </div>
        </header>

        {/* Full-Width Breathable Main Workspace Canvas */}
        <main
          className={cn(
            'w-full min-w-0 flex-1',
            activeTab === 'appointments'
              ? 'px-3 pb-4 pt-3 sm:px-5 lg:px-6'
              : 'px-4 py-5 sm:px-6 lg:px-8 lg:py-6'
          )}
        >
          <div key={activeTab} className="studio-view-enter">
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
                  className="studio-segmented inline-flex max-w-full flex-wrap gap-0.5"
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
                        className={cn(
                          'studio-segmented-btn inline-flex min-h-[38px] cursor-pointer items-center gap-2 px-3.5 text-xs whitespace-nowrap',
                          isSelected ? 'font-semibold' : 'font-medium'
                        )}
                      >
                        <span>{sub.label}</span>
                        <span className="font-mono text-[11px] opacity-75 tabular-nums">
                          {sub.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div key={contentTab} className="studio-view-enter">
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
          </div>
        </main>
      </div>
    </div>
  );
}
