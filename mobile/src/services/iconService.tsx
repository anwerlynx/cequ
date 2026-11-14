import React from 'react';
import {
  Brain,
  Layers,
  Cpu,
  Code,
  BookOpen,
  GraduationCap,
  Database,
  Atom,
  Globe,
  Compass,
  Terminal,
  Shield,
  Sparkles,
  Folder,
  FileText,
  Activity,
  Award,
  Zap,
} from 'lucide-react-native';

export const AVAILABLE_ICONS = [
  'Brain',
  'Layers',
  'Cpu',
  'Code',
  'BookOpen',
  'GraduationCap',
  'Database',
  'Atom',
  'Globe',
  'Compass',
  'Terminal',
  'Shield',
  'Sparkles',
  'Folder',
  'Activity',
  'Award',
  'Zap',
] as const;

export type IconName = (typeof AVAILABLE_ICONS)[number] | string;

export function renderCourseIcon(name: string, size = 20, color = '#ffffff') {
  switch (name) {
    case 'Brain':
      return <Brain size={size} color={color} />;
    case 'Layers':
      return <Layers size={size} color={color} />;
    case 'Cpu':
      return <Cpu size={size} color={color} />;
    case 'Code':
      return <Code size={size} color={color} />;
    case 'BookOpen':
      return <BookOpen size={size} color={color} />;
    case 'GraduationCap':
      return <GraduationCap size={size} color={color} />;
    case 'Database':
      return <Database size={size} color={color} />;
    case 'Atom':
      return <Atom size={size} color={color} />;
    case 'Globe':
      return <Globe size={size} color={color} />;
    case 'Compass':
      return <Compass size={size} color={color} />;
    case 'Terminal':
      return <Terminal size={size} color={color} />;
    case 'Shield':
      return <Shield size={size} color={color} />;
    case 'Sparkles':
      return <Sparkles size={size} color={color} />;
    case 'Folder':
      return <Folder size={size} color={color} />;
    case 'Activity':
      return <Activity size={size} color={color} />;
    case 'Award':
      return <Award size={size} color={color} />;
    case 'Zap':
      return <Zap size={size} color={color} />;
    default:
      return <BookOpen size={size} color={color} />;
  }
}

export function autoMatchIcon(title: string): string {
  const lower = title.toLowerCase();
  if (lower.includes('ai') || lower.includes('ذكي') || lower.includes('ذكاء') || lower.includes('neural') || lower.includes('عصب')) {
    return 'Brain';
  }
  if (lower.includes('os') || lower.includes('تشغيل') || lower.includes('concurrency') || lower.includes('نظم')) {
    return 'Layers';
  }
  if (lower.includes('iot') || lower.includes('انترنت الأشياء') || lower.includes('مستشعر') || lower.includes('sensor') || lower.includes('embedded') || lower.includes('معالج')) {
    return 'Cpu';
  }
  if (lower.includes('code') || lower.includes('برمج') || lower.includes('web') || lower.includes('react') || lower.includes('python')) {
    return 'Code';
  }
  if (lower.includes('data') || lower.includes('قواعد') || lower.includes('sql')) {
    return 'Database';
  }
  if (lower.includes('sec') || lower.includes('أمن') || lower.includes('حماي')) {
    return 'Shield';
  }
  if (lower.includes('phys') || lower.includes('فيزياء') || lower.includes('كيمياء') || lower.includes('chem')) {
    return 'Atom';
  }
  return 'BookOpen';
}
