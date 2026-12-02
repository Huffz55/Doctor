import { describe, expect, it } from 'vitest';
import { parseClinicalMarkdown } from '@/components/showcase/markdown-prose';

describe('parseClinicalMarkdown', () => {
  it('separates headings immediately followed by single-newline bullet lists', () => {
    const md =
      'Intro paragraph.\n\n### ABCDE meyarları\n- **A (Asimmetriya):** Birinci bənd.\n- **B (Sərhədlər):** İkinci bənd.\n\nClosing paragraph.';
    const blocks = parseClinicalMarkdown(md);

    expect(blocks).toEqual([
      { kind: 'p', text: 'Intro paragraph.' },
      { kind: 'heading', text: 'ABCDE meyarları' },
      {
        kind: 'ul',
        items: ['**A (Asimmetriya):** Birinci bənd.', '**B (Sərhədlər):** İkinci bənd.'],
      },
      { kind: 'p', text: 'Closing paragraph.' },
    ]);
  });

  it('parses ordered lists cleanly without swallowing neighboring paragraphs', () => {
    const md = 'Header note.\n\n1. First item\n2. Second item';
    const blocks = parseClinicalMarkdown(md);

    expect(blocks).toEqual([
      { kind: 'p', text: 'Header note.' },
      { kind: 'ol', items: ['First item', 'Second item'] },
    ]);
  });
});
