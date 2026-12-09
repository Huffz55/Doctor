'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Printer, QrCode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { generateLocalQrSvg } from '@/lib/clinic/qr';

interface ClinicQrCardDef {
  id: 'intake' | 'links' | 'tools';
  title: string;
  subtitle: string;
  deskHint: string;
  path: string;
  filename: string;
}

const QR_CARDS: readonly ClinicQrCardDef[] = [
  {
    id: 'intake',
    title: 'Gözləmə zalı ön hazırlıq kartı',
    subtitle: 'Müayinədən əvvəl qısa məlumat və ya şəkil göndərmək üçün kameranı yönəldin.',
    deskHint: 'Gözləmə zalı və qəbul masası üçün',
    path: '/az/intake',
    filename: 'dr-perviz-on-hazirliq-qr.svg',
  },
  {
    id: 'links',
    title: 'Sürətli qəbul və əlaqə kartı',
    subtitle:
      'Qəbula yazılmaq, WhatsApp ilə əlaqə saxlamaq və nömrəni yadda saxlamaq üçün skan edin.',
    deskHint: 'Qəbul masası və vizit kartı üçün',
    path: '/az/links',
    filename: 'dr-perviz-elaqe-qr.svg',
  },
  {
    id: 'tools',
    title: 'Dəri və xal öz-yoxlama kartı',
    subtitle: 'Dəri fototipi testi və xal öz-yoxlama bələdçisini telefonunuzda açın.',
    deskHint: 'Müayinə otağı və maarifləndirmə stendi üçün',
    path: '/az/tools',
    filename: 'dr-perviz-oz-yoxlama-qr.svg',
  },
];

interface ClinicQrKitProps {
  clinicName: string;
  phoneDisplay: string;
}

export function ClinicQrKit({ clinicName, phoneDisplay }: ClinicQrKitProps) {
  const [origin, setOrigin] = useState('https://dermatoloqparviz.az');
  const [svgs, setSvgs] = useState<Record<string, string>>({});
  const [printCardId, setPrintCardId] = useState<string | null>(null);
  const [copiedLinksUrl, setCopiedLinksUrl] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const resolvedOrigin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://dermatoloqparviz.az';

    Promise.all(
      QR_CARDS.map(async (card) => {
        const targetUrl = `${resolvedOrigin}${card.path}`;
        const svg = await generateLocalQrSvg(targetUrl);
        return [card.id, svg] as const;
      })
    )
      .then((entries) => {
        if (!cancelled) {
          setOrigin(resolvedOrigin);
          setSvgs(Object.fromEntries(entries));
        }
      })
      .catch(() => {
        // Local QR generation error ignored safely
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!printCardId) return;
    const handleAfterPrint = () => {
      setPrintCardId(null);
    };
    window.addEventListener('afterprint', handleAfterPrint);
    const timer = window.setTimeout(() => {
      window.print();
    }, 60);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, [printCardId]);

  const socialProfileUrl = useMemo(() => `${origin}/az/links`, [origin]);

  const handleCopySocialUrl = async () => {
    try {
      await navigator.clipboard.writeText(socialProfileUrl);
      setCopiedLinksUrl(true);
      window.setTimeout(() => setCopiedLinksUrl(false), 2500);
    } catch {
      // Clipboard optional
    }
  };

  const handleDownloadGraphic = (card: ClinicQrCardDef) => {
    const svg = svgs[card.id];
    if (!svg) return;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = card.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
  };

  return (
    <div data-testid="clinic-qr-kit" className="space-y-6">
      {/* Social Profile Quick Copy Strip */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-lg)] border border-primary-border bg-primary-subtle/50 p-4 sm:p-5">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-semibold text-primary">Sosial profil səhifəsi</p>
          <p className="text-sm text-ink-secondary">
            Instagram və TikTok profil bölməsi üçün vahid klinika keçidi:
          </p>
          <p className="truncate font-mono text-xs text-ink">{socialProfileUrl}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            data-testid="copy-social-links-btn"
            onClick={() => void handleCopySocialUrl()}
          >
            {copiedLinksUrl ? (
              <>
                <Check className="h-3.5 w-3.5 text-success-fg" aria-hidden="true" />
                <span>Kopyalandı</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Keçidi kopyala</span>
              </>
            )}
          </Button>

          <a
            href="/az/links"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[var(--radius-md)] border border-hairline bg-canvas px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-primary hover:text-primary"
          >
            <span>Səhifəyə bax</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* 3 Desk-Stand Printable QR Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {QR_CARDS.map((card) => {
          const svg = svgs[card.id];
          const targetUrl = `${origin}${card.path}`;
          const isPrintTarget = printCardId === card.id;

          return (
            <article
              key={card.id}
              data-testid={`qr-card-${card.id}`}
              className={[
                'qr-print-card flex flex-col justify-between rounded-[var(--radius-lg)] border border-hairline bg-canvas p-6',
                isPrintTarget ? 'qr-print-active' : '',
              ].join(' ')}
            >
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-hairline pb-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                    <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Dr. Pərviz Dadaşov</span>
                  </span>
                  <span className="text-[11px] font-medium text-ink-muted">{card.deskHint}</span>
                </div>

                <h3 className="mt-4 font-serif text-lg font-medium text-ink">{card.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">{card.subtitle}</p>

                {/* Locally Generated QR Graphic */}
                <div className="mt-5 flex flex-col items-center rounded-[var(--radius-md)] border border-hairline bg-surface-subtle/40 p-4">
                  {svg ? (
                    <div
                      data-testid={`qr-svg-${card.id}`}
                      className="h-44 w-44 rounded-[var(--radius-sm)] bg-canvas p-2 [&>svg]:h-full [&>svg]:w-full"
                      dangerouslySetInnerHTML={{ __html: svg }}
                    />
                  ) : (
                    <div className="clinical-shimmer h-44 w-44 rounded-[var(--radius-sm)]" />
                  )}
                  <p className="mt-3 text-center text-xs font-medium text-ink">{clinicName}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-ink-muted tabular-nums">
                    {phoneDisplay}
                  </p>
                  <p className="mt-1 max-w-full truncate font-mono text-[10px] text-ink-muted">
                    {targetUrl}
                  </p>
                </div>
              </div>

              {/* Card Actions (hidden in print) */}
              <div className="print:hidden mt-5 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  className="flex-1"
                  data-testid={`qr-print-${card.id}`}
                  onClick={() => setPrintCardId(card.id)}
                  disabled={!svg}
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Çap et</span>
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="flex-1"
                  data-testid={`qr-download-${card.id}`}
                  onClick={() => handleDownloadGraphic(card)}
                  disabled={!svg}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Şəkil kimi saxla</span>
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
