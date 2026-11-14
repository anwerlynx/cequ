import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../theme/colors';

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
    paddingVertical: 8,
  },
  spacer: {
    height: 10,
  },
  h1: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'right',
  },
  h2: {
    fontSize: 18,
    fontWeight: '700',
    color: '#818cf8',
    marginTop: 14,
    marginBottom: 6,
    textAlign: 'right',
  },
  h3: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginTop: 12,
    marginBottom: 6,
    textAlign: 'right',
  },
  h4: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textMuted,
    marginTop: 10,
    marginBottom: 4,
    textAlign: 'right',
  },
  paragraph: {
    fontSize: 14,
    lineHeight: 22,
    color: '#d4d4d8',
    marginBottom: 8,
    textAlign: 'right',
  },
  normalText: {
    fontSize: 14,
    lineHeight: 22,
    color: '#d4d4d8',
  },
  headerText: {
    color: colors.text,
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
    backgroundColor: '#27272a',
    color: '#a5b4fc',
    fontSize: 12,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  bulletRow: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    marginBottom: 6,
    paddingHorizontal: 4,
  },
  bulletDot: {
    fontSize: 16,
    color: '#6366f1',
    marginLeft: 8,
    lineHeight: 22,
  },
  numPrefix: {
    fontSize: 13,
    fontWeight: '700',
    color: '#818cf8',
    marginLeft: 6,
    lineHeight: 22,
  },
  bulletContent: {
    flex: 1,
    fontSize: 14,
    lineHeight: 22,
    color: '#d4d4d8',
    textAlign: 'right',
  },
  codeBlock: {
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: '#27272a',
    borderRadius: 8,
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
