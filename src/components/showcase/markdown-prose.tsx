import type { ReactNode } from 'react';

type MarkdownBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'ol'; items: string[] }
  | { kind: 'p'; text: string };

function renderInlineBold(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function parseClinicalMarkdown(content: string): MarkdownBlock[] {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i]!.trim();
    if (!trimmed) {
      i += 1;
      continue;
    }

    if (/^#{2,3}\s+/.test(trimmed)) {
      blocks.push({ kind: 'heading', text: trimmed.replace(/^#{2,3}\s+/, '').trim() });
      i += 1;
      continue;
    }

    if (trimmed.startsWith('- ')) {
      const items: string[] = [];
      while (i < lines.length && lines[i]!.trim().startsWith('- ')) {
        items.push(lines[i]!.trim().slice(2).trim());
        i += 1;
      }
      blocks.push({ kind: 'ul', items });
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i]!.trim())) {
        items.push(
          lines[i]!.trim()
            .replace(/^\d+\.\s+/, '')
            .trim()
        );
        i += 1;
      }
      blocks.push({ kind: 'ol', items });
      continue;
    }

    const paragraphLines: string[] = [];
    while (i < lines.length) {
      const next = lines[i]!.trim();
      if (!next || /^#{2,3}\s+/.test(next) || next.startsWith('- ') || /^\d+\.\s+/.test(next)) {
        break;
      }
      paragraphLines.push(next);
      i += 1;
    }
    blocks.push({ kind: 'p', text: paragraphLines.join(' ') });
  }

  return blocks;
}

/**
 * Safe, zero-dangerouslySetInnerHTML clinical markdown renderer supporting
 * paragraphs, ##/### subheadings, bullet lists, numbered lists, and **bold**.
 */
export function MarkdownProse({ content }: { content: string }) {
  const blocks = parseClinicalMarkdown(content);

  return (
    <div className="max-w-prose space-y-5 text-base leading-[1.7] text-ink-secondary">
      {blocks.map((block, index) => {
        if (block.kind === 'heading') {
          return (
            <h2 key={index} className="pt-3 font-serif text-2xl font-medium leading-snug text-ink">
              {renderInlineBold(block.text)}
            </h2>
          );
        }

        if (block.kind === 'ul') {
          return (
            <ul key={index} className="list-disc space-y-2.5 pl-5 marker:text-primary">
              {block.items.map((item, li) => (
                <li key={li}>{renderInlineBold(item)}</li>
              ))}
            </ul>
          );
        }

        if (block.kind === 'ol') {
          return (
            <ol
              key={index}
              className="list-decimal space-y-2.5 pl-5 marker:font-medium marker:text-primary"
            >
              {block.items.map((item, li) => (
                <li key={li}>{renderInlineBold(item)}</li>
              ))}
            </ol>
          );
        }

        return <p key={index}>{renderInlineBold(block.text)}</p>;
      })}
    </div>
  );
}
