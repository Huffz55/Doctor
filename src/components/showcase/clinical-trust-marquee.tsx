interface ClinicalTrustMarqueeProps {
  ariaLabel: string;
}

const TRUST_WORDMARKS = [
  {
    id: 'melhem',
    label: 'Məlhəm Beynəlxalq Hospital',
    className: 'font-serif text-[15px] font-medium tracking-[-0.01em] sm:text-base',
  },
  {
    id: 'eadv',
    label: 'EADV · European Academy of Dermatology',
    className: 'font-sans text-[11.5px] font-semibold tracking-[0.09em] uppercase sm:text-xs',
  },
  {
    id: 'adva',
    label: 'ADVA',
    className: 'font-sans text-[12.5px] font-semibold tracking-[0.22em] uppercase sm:text-[13px]',
  },
  {
    id: 'lutronic',
    label: 'LUTRONIC ULTRA',
    className: 'font-sans text-[12px] font-semibold tracking-[0.16em] uppercase sm:text-[12.5px]',
  },
  {
    id: 'inmode',
    label: 'INMODE MORPHEUS8',
    className: 'font-sans text-[12px] font-semibold tracking-[0.14em] uppercase sm:text-[12.5px]',
  },
  {
    id: 'fotofinder',
    label: 'FotoFinder',
    className: 'font-serif text-[15.5px] font-semibold tracking-[-0.015em] sm:text-[17px]',
  },
] as const;

function WordmarkList({ duplicate = false }: { duplicate?: boolean }) {
  return (
    <ul
      aria-hidden={duplicate || undefined}
      className={
        duplicate
          ? 'flex shrink-0 items-center motion-reduce:hidden'
          : 'flex shrink-0 items-center motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:gap-y-3'
      }
    >
      {TRUST_WORDMARKS.map((item) => (
        <li
          key={item.id}
          className="flex shrink-0 items-center whitespace-nowrap px-5 sm:px-7 lg:px-9"
        >
          <span
            className={`${item.className} text-ink-muted transition-colors duration-200 hover:text-cinema`}
          >
            {item.label}
          </span>
          <span
            aria-hidden="true"
            className="ml-10 h-1 w-1 rounded-full bg-border-strong sm:ml-14 lg:ml-16 motion-reduce:hidden"
          />
        </li>
      ))}
    </ul>
  );
}

export function ClinicalTrustMarquee({ ariaLabel }: ClinicalTrustMarqueeProps) {
  return (
    <div
      data-testid="clinical-trust-marquee"
      role="region"
      aria-label={ariaLabel}
      className="clinical-trust-strip relative w-full overflow-hidden bg-canvas pt-5 pb-2 sm:pt-6 sm:pb-2.5"
    >
      <div className="clinical-marquee-mask mx-auto w-full max-w-[1440px] overflow-hidden">
        <div className="clinical-marquee-track">
          <WordmarkList />
          <WordmarkList duplicate />
        </div>
      </div>
    </div>
  );
}
