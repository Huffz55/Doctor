import type { ReactNode } from 'react';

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

/**
 * Safe, zero-dangerouslySetInnerHTML clinical markdown renderer supporting
 * paragraphs, ### subheadings, bullet lists, numbered lists, and **bold**.
 */
export function MarkdownProse({ content }: { content: string }) {
  const blocks = content
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="max-w-prose space-y-5 text-base leading-[1.7] text-ink-secondary">
      {blocks.map((block, index) => {
        if (block.startsWith('### ')) {
          return (
            <h2 key={index} className="pt-3 font-serif text-2xl font-medium leading-snug text-ink">
              {block.slice(4)}
            </h2>
          );
        }

        const lines = block.split('\n').map((l) => l.trim());
        if (lines.every((l) => l.startsWith('- '))) {
          return (
            <ul key={index} className="list-disc space-y-2 pl-5">
              {lines.map((line, li) => (
                <li key={li}>{renderInlineBold(line.slice(2))}</li>
              ))}
            </ul>
          );
        }

        if (lines.every((l) => /^\d+\.\s+/.test(l))) {
          return (
            <ol key={index} className="list-decimal space-y-2 pl-5">
              {lines.map((line, li) => (
                <li key={li}>{renderInlineBold(line.replace(/^\d+\.\s+/, ''))}</li>
              ))}
            </ol>
          );
        }

        return <p key={index}>{renderInlineBold(block)}</p>;
      })}
    </div>
  );
}
