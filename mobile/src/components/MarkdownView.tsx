import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { theme } from '../theme/theme';

interface MarkdownViewProps {
  content: string;
}

export function MarkdownView({ content }: MarkdownViewProps) {
  if (!content) return null;

  const lines = content.split('\n');

  const renderInlineFormatted = (text: string, isHeader = false) => {
    // Split by bold (**bold**) and inline code (`code`)
    const parts = text.split(/(\*\*.*?\*\*|`.*?`)/g);

    return parts.map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        const inner = part.slice(2, -2);
        return (
          <Text
            key={index}
            style={[styles.boldText, isHeader && styles.headerBold]}
          >
            {inner}
          </Text>
        );
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        const inner = part.slice(1, -1);
        return (
          <Text key={index} style={styles.inlineCode}>
            {inner}
          </Text>
        );
      }
      return (
        <Text key={index} style={isHeader ? styles.headerText : styles.normalText}>
          {part}
        </Text>
      );
    });
  };

  let inCodeBlock = false;
  let codeBuffer: string[] = [];

  const elements: React.ReactNode[] = [];

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();

    // Check code blocks
    if (line.startsWith('```')) {
      if (inCodeBlock) {
        // Close code block
        elements.push(
          <View key={`code-${idx}`} style={styles.codeBlock}>
            <Text style={styles.codeText}>{codeBuffer.join('\n')}</Text>
          </View>
        );
        codeBuffer = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      return;
    }

    if (inCodeBlock) {
      codeBuffer.push(rawLine);
      return;
    }

    if (!line) {
      elements.push(<View key={`empty-${idx}`} style={styles.spacer} />);
      return;
    }

    // Callout / Blockquote (> ...)
    if (line.startsWith('>')) {
      elements.push(
        <View key={`callout-${idx}`} style={styles.calloutBox}>
          <Text style={styles.calloutIcon}>💡</Text>
          <Text style={styles.calloutText}>
            {renderInlineFormatted(line.replace(/^>\s*/, ''))}
          </Text>
        </View>
      );
      return;
    }

    // Headers
    if (line.startsWith('### ')) {
      elements.push(
        <Text key={`h3-${idx}`} style={styles.h3}>
          {renderInlineFormatted(line.slice(4), true)}
        </Text>
      );
      return;
    }
    if (line.startsWith('## ')) {
      elements.push(
        <Text key={`h2-${idx}`} style={styles.h2}>
          {renderInlineFormatted(line.slice(3), true)}
        </Text>
      );
      return;
    }
    if (line.startsWith('# ')) {
      elements.push(
        <Text key={`h1-${idx}`} style={styles.h1}>
          {renderInlineFormatted(line.slice(2), true)}
        </Text>
      );
      return;
    }
    if (line.startsWith('#### ')) {
      elements.push(
        <Text key={`h4-${idx}`} style={styles.h4}>
          {renderInlineFormatted(line.slice(5), true)}
        </Text>
      );
      return;
    }

    // Bullet points
    if (line.startsWith('- ') || line.startsWith('* ')) {
      elements.push(
        <View key={`bullet-${idx}`} style={styles.bulletRow}>
          <Text style={styles.bulletDot}>•</Text>
          <Text style={styles.bulletContent}>
            {renderInlineFormatted(line.slice(2))}
          </Text>
        </View>
      );
      return;
    }

    // Numbered lists e.g. 1. 2.
    const numMatch = line.match(/^(\d+)\.\s+(.*)/);
    if (numMatch) {
      elements.push(
        <View key={`num-${idx}`} style={styles.bulletRow}>
          <Text style={styles.numPrefix}>{numMatch[1]}.</Text>
          <Text style={styles.bulletContent}>
            {renderInlineFormatted(numMatch[2])}
          </Text>
        </View>
      );
      return;
    }

    // Standard paragraph
    elements.push(
      <Text key={`p-${idx}`} style={styles.paragraph}>
        {renderInlineFormatted(rawLine)}
      </Text>
    );
  });

  return <View style={styles.container}>{elements}</View>;
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 4,
  },
  spacer: {
    height: 10,
  },
  calloutBox: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: 'rgba(0, 188, 255, 0.25)',
    borderRadius: theme.radii.lg,
    padding: 12,
    marginVertical: 8,
    gap: 8,
  },
  calloutIcon: {
    fontSize: 16,
    marginLeft: 6,
  },
  calloutText: {
    flex: 1,
    fontSize: theme.fontSize.sm,
    color: theme.colors.textPrimary,
    lineHeight: 20,
    textAlign: 'auto',
  },
  h1: {
    fontSize: theme.fontSize.xl,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    marginTop: 14,
    marginBottom: 6,
    textAlign: 'auto',
  },
  h2: {
    fontSize: theme.fontSize.lg,
    fontWeight: '700',
    color: theme.colors.primary,
    marginTop: 12,
    marginBottom: 6,
    textAlign: 'auto',
  },
  h3: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginTop: 10,
    marginBottom: 4,
    textAlign: 'auto',
  },
  h4: {
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
    color: theme.colors.textMuted,
    marginTop: 8,
    marginBottom: 4,
    textAlign: 'auto',
  },
  paragraph: {
    fontSize: theme.fontSize.sm,
    lineHeight: 22,
    color: theme.colors.textSecondary,
    marginBottom: 8,
    textAlign: 'auto',
  },
  normalText: {
    fontSize: theme.fontSize.sm,
    lineHeight: 22,
    color: theme.colors.textSecondary,
  },
  headerText: {
    color: theme.colors.textPrimary,
  },
  boldText: {
    fontWeight: '700',
    color: '#ffffff',
  },
  headerBold: {
    fontWeight: '800',
  },
  inlineCode: {
    fontFamily: 'monospace',
    backgroundColor: theme.colors.cardElevated,
    color: '#7dd3fc',
    fontSize: 12,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  bulletRow: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    marginBottom: 6,
    paddingHorizontal: 2,
  },
  bulletDot: {
    fontSize: 15,
    color: theme.colors.primary,
    marginLeft: 8,
    lineHeight: 22,
  },
  numPrefix: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.primary,
    marginLeft: 6,
    lineHeight: 22,
  },
  bulletContent: {
    flex: 1,
    fontSize: theme.fontSize.sm,
    lineHeight: 22,
    color: theme.colors.textSecondary,
    textAlign: 'auto',
  },
  codeBlock: {
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.lg,
    padding: 12,
    marginVertical: 10,
  },
  codeText: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: '#34d399',
    lineHeight: 18,
  },
});
