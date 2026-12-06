'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarDays, ExternalLink, FileEdit, Inbox, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type {
  ClinicianArticleDTO,
  ClinicianDashboardDTO,
  ClinicianRegionalScheduleDTO,
} from '@/modules/clinician';
import type { IntakeSchemaDefinition } from '@/modules/intake/schema-loader';
import type { InspectedAiAssessment } from '../../../scripts/lib/clinic-ops';
import { AppointmentsInboxTab } from './appointments-inbox-tab';
import { ArticlesManagerTab } from './articles-manager-tab';
import { RegionalSchedulesTab } from './regional-schedules-tab';

interface ClinicianStudioProps {
  initialData: ClinicianDashboardDTO;
  intakeSchema: IntakeSchemaDefinition;
}

type StudioTab = 'appointments' | 'articles' | 'regional';

export function ClinicianStudio({ initialData, intakeSchema }: ClinicianStudioProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<StudioTab>('appointments');
  const [appointments, setAppointments] = useState(initialData.appointments);
  const [standaloneIntakes, setStandaloneIntakes] = useState(initialData.standaloneIntakes);
  const [articles, setArticles] = useState<ClinicianArticleDTO[]>(initialData.articles);
  const [regionalSchedules, setRegionalSchedules] = useState<ClinicianRegionalScheduleDTO[]>(
    initialData.regionalSchedules
  );
  const [loggingOut, setLoggingOut] = useState(false);

  const handleStatusUpdated = (appointmentId: string, nextStatus: string) => {
    setAppointments((prev) =>
      prev.map((a) => (a.id === appointmentId ? { ...a, status: nextStatus } : a))
    );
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

  const tabs: Array<{ id: StudioTab; label: string; icon: typeof Inbox; count: number }> = [
    {
      id: 'appointments',
      label: 'Qəbullar və Ön Anamnez',
      icon: Inbox,
      count: appointments.length,
    },
    {
      id: 'articles',
      label: 'Bloq və Məqalələr',
      icon: FileEdit,
      count: articles.length,
    },
    {
      id: 'regional',
      label: 'Regional Qəbul Tarixləri',
      icon: CalendarDays,
      count: regionalSchedules.length,
    },
  ];

  return (
    <div className="min-h-screen bg-surface-subtle">
      {/* Studio Top Bar */}
      <header className="sticky top-0 z-30 border-b border-hairline bg-canvas">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="font-serif text-lg font-medium text-ink">Dr. Pərviz Dadaşov</span>
            <span className="rounded-[var(--radius-sm)] border border-primary-border bg-primary-subtle px-2 py-0.5 text-xs font-semibold text-primary">
              Həkim Paneli
            </span>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--radius-md)] border border-hairline bg-canvas px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-primary"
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

        {/* 3-Tab Navigation */}
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <nav
            role="tablist"
            aria-label="Həkim paneli bölmələri"
            className="flex gap-2 overflow-x-auto border-t border-hairline pt-2"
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
                      ? 'inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 border-b-2 border-primary px-4 text-sm font-semibold text-primary'
                      : 'inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 border-b-2 border-transparent px-4 text-sm font-medium text-ink-secondary hover:text-ink'
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{tab.label}</span>
                  <span className="rounded-[var(--radius-sm)] bg-surface-muted px-1.5 py-0.5 font-mono text-xs text-ink-muted tabular-nums">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
        {activeTab === 'appointments' && (
          <AppointmentsInboxTab
            appointments={appointments}
            standaloneIntakes={standaloneIntakes}
            intakeSchema={intakeSchema}
            clinicianDisclaimer={initialData.clinicianDisclaimer}
            onStatusUpdated={handleStatusUpdated}
            onAssessmentUpdated={handleAssessmentUpdated}
          />
        )}

        {activeTab === 'articles' && (
          <ArticlesManagerTab
            articles={articles}
            specialties={initialData.specialties}
            onArticlesChanged={setArticles}
          />
        )}

        {activeTab === 'regional' && (
          <RegionalSchedulesTab
            schedules={regionalSchedules}
            locations={initialData.regionalLocations}
            onSchedulesChanged={setRegionalSchedules}
          />
        )}
      </main>
    </div>
  );
}
