import React from 'react';

/**
 * Highlights `keyword` inside `text` using a soft tinted background and colored underline.
 */
export function renderHighlightedText(
  text: string,
  keyword?: string,
  color = '#f59e0b'
): React.ReactNode {
  if (!keyword || !keyword.trim()) return text;
  const kw = keyword.trim();
  const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  if (parts.length === 1) return text;

  const safeColor = /^#[0-9A-Fa-f]{3,8}$/.test(color) ? color : '#f59e0b';

  return parts.map((part, idx) => {
    if (part.toLowerCase() === kw.toLowerCase()) {
      return (
        <mark
          key={idx}
          style={{
            backgroundColor: `${safeColor}26`,
            borderBottom: `2px solid ${safeColor}`,
            color: 'inherit',
          }}
          className="px-1 py-0.5 rounded-xs font-bold"
        >
          {part}
        </mark>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}
