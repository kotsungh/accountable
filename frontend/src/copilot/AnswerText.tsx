import type { ReactNode } from 'react';

/**
 * The Copilot's answer, drawn as React elements, never as HTML: paragraphs, bulleted and numbered
 * lists, and **bold**. Everything else, links, images and HTML included, shows as the characters
 * the model wrote, so nothing can load from another site.
 */

type Block =
  { kind: 'paragraph'; lines: string[] } | { kind: 'bullets' | 'numbers'; items: string[] };

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBER = /^\s*\d+[.)]\s+(.*)$/;

function lineKind(line: string): { kind: Block['kind']; text: string } {
  const bullet = BULLET.exec(line);
  if (bullet) return { kind: 'bullets', text: bullet[1] };
  const number = NUMBER.exec(line);
  if (number) return { kind: 'numbers', text: number[1] };
  return { kind: 'paragraph', text: line };
}

/** Groups the lines into blocks: a blank line, or a change of kind, starts a new one. */
export function blocksOf(text: string): Block[] {
  const blocks: Block[] = [];
  let previous: Block | undefined;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) {
      previous = undefined;
      continue;
    }
    const { kind, text: content } = lineKind(line);
    if (previous && previous.kind === kind) {
      if (previous.kind === 'paragraph') previous.lines.push(content);
      else previous.items.push(content);
      continue;
    }
    previous = kind === 'paragraph' ? { kind, lines: [content] } : { kind, items: [content] };
    blocks.push(previous);
  }
  return blocks;
}

// Bold text starts and ends with a character that isn't a space, as in Markdown.
const BOLD = /(\*\*[^*\s](?:[^*\n]*[^*\s])?\*\*)/g;

/** Text with **bold** parts as <strong>, and every other character as it is. */
function Inline({ text }: { text: string }) {
  const parts: ReactNode[] = text.split(BOLD).map((part, index) => {
    const bold = /^\*\*(.+)\*\*$/.exec(part);
    return bold ? <strong key={index}>{bold[1]}</strong> : part;
  });
  return <>{parts}</>;
}

function Paragraph({ lines }: { lines: string[] }) {
  return (
    <p>
      {lines.map((line, index) => (
        <span key={index}>
          {index > 0 && <br />}
          <Inline text={line} />
        </span>
      ))}
    </p>
  );
}

export function AnswerText({ text }: { text: string }) {
  return (
    <div className="answer-text">
      {blocksOf(text).map((block, index) => {
        if (block.kind === 'paragraph') return <Paragraph key={index} lines={block.lines} />;
        const List = block.kind === 'bullets' ? 'ul' : 'ol';
        return (
          <List key={index}>
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>
                <Inline text={item} />
              </li>
            ))}
          </List>
        );
      })}
    </div>
  );
}
