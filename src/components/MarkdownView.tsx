import React from 'react';

interface MarkdownViewProps {
  text: string;
  compact?: boolean;
}

function renderInline(line: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-[#4DF5FF]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={`${keyPrefix}-i-${idx}`} className="italic text-[#FFAA7A]">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${idx}`}
          className="font-mono text-[0.88em] px-1.5 py-0.5 rounded bg-black text-[#00F0FF] border border-[#00F0FF]/35"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
    idx++;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }

  return nodes.length > 0 ? nodes : [line];
}

export const MarkdownView: React.FC<MarkdownViewProps> = ({ text, compact = false }) => {
  const lines = text.split('\n');
  const displayLines = compact ? lines.slice(0, 10) : lines;
  const truncated = compact && lines.length > 10;

  return (
    <div
      className={`space-y-1.5 break-words ${
        compact ? 'text-[14px] leading-relaxed' : 'text-[15px] leading-relaxed'
      } text-[#E2FDFF]`}
    >
      {displayLines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={`sp-${i}`} className={compact ? 'h-1' : 'h-2'} />;
        }

        if (trimmed.startsWith('### ')) {
          return (
            <h4
              key={`h3-${i}`}
              className="font-display font-semibold text-[#FF8C52] text-sm tracking-wide pt-1"
            >
              {renderInline(trimmed.slice(4), `h3-${i}`)}
            </h4>
          );
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h3
              key={`h2-${i}`}
              className="font-display font-semibold text-[#00F0FF] text-base tracking-tight pt-1"
            >
              {renderInline(trimmed.slice(3), `h2-${i}`)}
            </h3>
          );
        }
        if (trimmed.startsWith('# ')) {
          return (
            <h2
              key={`h1-${i}`}
              className="font-display font-bold text-[#00F0FF] text-lg tracking-tight pt-1"
            >
              {renderInline(trimmed.slice(2), `h1-${i}`)}
            </h2>
          );
        }

        if (trimmed.startsWith('> ')) {
          return (
            <blockquote
              key={`q-${i}`}
              className="pl-3 py-0.5 border-l border-[#FF8C52]/70 text-[#FFC6A6] italic"
            >
              {renderInline(trimmed.slice(2), `q-${i}`)}
            </blockquote>
          );
        }

        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={`ul-${i}`} className="flex items-start gap-2">
              <span className="text-[#00F0FF] select-none leading-relaxed">•</span>
              <span className="flex-1">{renderInline(trimmed.slice(2), `ul-${i}`)}</span>
            </div>
          );
        }

        const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={`ol-${i}`} className="flex items-start gap-2">
              <span className="font-mono tabular-nums text-xs text-[#FF8C52] pt-1 select-none">
                {numMatch[1]}.
              </span>
              <span className="flex-1">{renderInline(numMatch[2], `ol-${i}`)}</span>
            </div>
          );
        }

        return <p key={`p-${i}`}>{renderInline(line, `p-${i}`)}</p>;
      })}
      {truncated && (
        <p className="text-xs font-medium text-[#FF9B66] pt-1">Continua nella nota…</p>
      )}
    </div>
  );
};
