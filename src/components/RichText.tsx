import { Fragment } from 'react';

function renderInline(line: string) {
  const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export function RichText({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
      {blocks.map((block, bIdx) => {
        const lines = block.split('\n').filter(Boolean);
        const allBullets = lines.length > 0 && lines.every((l) => /^[•\-*]\s+/.test(l.trim()));
        if (allBullets) {
          return (
            <ul key={bIdx} style={{ margin: 0, paddingLeft: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.32rem' }}>
              {lines.map((line, lIdx) => (
                <li key={lIdx}>{renderInline(line.trim().replace(/^[•\-*]\s+/, ''))}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={bIdx} style={{ margin: 0 }}>
            {lines.map((line, lIdx) => (
              <Fragment key={lIdx}>
                {renderInline(line)}
                {lIdx < lines.length - 1 && <br />}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
