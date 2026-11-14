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
  Wifi,
  Server,
  FlaskConical,
  Workflow,
} from 'lucide-react-native';

export interface IconOption {
  name: string;
  label: string;
  labelAr: string;
}

export const AVAILABLE_ICON_DETAILS: IconOption[] = [
  { name: 'Brain', label: 'AI & Psychology', labelAr: 'ذكاء اصطناعي ونفسي' },
  { name: 'Cpu', label: 'IoT & Hardware', labelAr: 'عتاد ومستشعرات' },
  { name: 'Wifi', label: 'Networks & Comms', labelAr: 'شبكات واتصالات' },
  { name: 'Layers', label: 'Operating Systems', labelAr: 'نظم تشغيل وطبقات' },
  { name: 'Code', label: 'Programming & Web', labelAr: 'برمجة وتطوير' },
  { name: 'Database', label: 'Database & SQL', labelAr: 'قواعد بيانات' },
  { name: 'Terminal', label: 'Linux & CLI', labelAr: 'طرفية وسكربتات' },
  { name: 'FlaskConical', label: 'Science & Chemistry', labelAr: 'علوم وكيمياء' },
  { name: 'Atom', label: 'Physics & Core', labelAr: 'فيزياء وذرة' },
  { name: 'Server', label: 'Backend & DevOps', labelAr: 'خوادم وبنية تحتية' },
  { name: 'Globe', label: 'Web & Distributed', labelAr: 'ويب وتطبيقات' },
  { name: 'Shield', label: 'Security & Crypto', labelAr: 'أمان وتشفير' },
  { name: 'Workflow', label: 'Algorithms & Logic', labelAr: 'خوارزميات ومنطق' },
  { name: 'Activity', label: 'Medical & Biology', labelAr: 'طب وأحياء' },
  { name: 'BookOpen', label: 'Literature & General', labelAr: 'دراسة وقراءة' },
  { name: 'GraduationCap', label: 'Academic & Exam', labelAr: 'أكاديمي وامتحانات' },
  { name: 'Zap', label: 'Electronics & Energy', labelAr: 'إلكترونيات وطاقة' },
  { name: 'Sparkles', label: 'Creative & Design', labelAr: 'تصميم وإبداع' },
  { name: 'FileText', label: 'Notes & Articles', labelAr: 'مقالات ونصوص' },
  { name: 'Folder', label: 'General Subject', labelAr: 'مجلد عام' },
];

export const AVAILABLE_ICONS = AVAILABLE_ICON_DETAILS.map(i => i.name);

export type IconName = string;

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
    case 'FileText':
      return <FileText size={size} color={color} />;
    case 'Activity':
      return <Activity size={size} color={color} />;
    case 'Award':
      return <Award size={size} color={color} />;
    case 'Zap':
      return <Zap size={size} color={color} />;
    case 'Wifi':
      return <Wifi size={size} color={color} />;
    case 'Server':
      return <Server size={size} color={color} />;
    case 'FlaskConical':
      return <FlaskConical size={size} color={color} />;
    case 'Workflow':
      return <Workflow size={size} color={color} />;
    default:
      return <BookOpen size={size} color={color} />;
  }
}

/**
 * Intelligent Keyword-Based Icon Matcher.
 * Matches Arabic & English keywords from course/lecture titles.
 */
export function autoMatchIcon(title: string): string {
  const t = title.toLowerCase();

  // AI & Machine Learning
  if (
    t.includes('ai') ||
    t.includes('artificial') ||
    t.includes('machine learning') ||
    t.includes('deep learning') ||
    t.includes('neural') ||
    t.includes('ذكاء') ||
    t.includes('تعلم آلي') ||
    t.includes('عصب') ||
    t.includes('nlp') ||
    t.includes('vision')
  ) {
    return 'Brain';
  }

  // IoT & Embedded
  if (
    t.includes('iot') ||
    t.includes('embedded') ||
    t.includes('sensor') ||
    t.includes('microcontroller') ||
    t.includes('hardware') ||
    t.includes('arduino') ||
    t.includes('raspberry') ||
    t.includes('مستشعر') ||
    t.includes('إنترنت الأشياء') ||
    t.includes('عتاد') ||
    t.includes('معالج')
  ) {
    return 'Cpu';
  }

  // Networks & Communications
  if (
    t.includes('network') ||
    t.includes('wifi') ||
    t.includes('wireless') ||
    t.includes('protocol') ||
    t.includes('routing') ||
    t.includes('ip') ||
    t.includes('tcp') ||
    t.includes('udp') ||
    t.includes('شبك') ||
    t.includes('اتصال') ||
    t.includes('بروتوكول')
  ) {
    return 'Wifi';
  }

  // Operating Systems
  if (
    t.includes('os') ||
    t.includes('operating system') ||
    t.includes('kernel') ||
    t.includes('process') ||
    t.includes('thread') ||
    t.includes('memory') ||
    t.includes('paging') ||
    t.includes('تشغيل') ||
    t.includes('نظم') ||
    t.includes('concurrency') ||
    t.includes('تزامن')
  ) {
    return 'Layers';
  }

  // Programming & Web
  if (
    t.includes('code') ||
    t.includes('program') ||
    t.includes('python') ||
    t.includes('java') ||
    t.includes('c++') ||
    t.includes('c#') ||
    t.includes('react') ||
    t.includes('javascript') ||
    t.includes('typescript') ||
    t.includes('html') ||
    t.includes('css') ||
    t.includes('برمج') ||
    t.includes('تطوير')
  ) {
    return 'Code';
  }

  // Database
  if (
    t.includes('database') ||
    t.includes('sql') ||
    t.includes('dbms') ||
    t.includes('postgres') ||
    t.includes('mysql') ||
    t.includes('mongo') ||
    t.includes('قواعد بيانات') ||
    t.includes('بيانات')
  ) {
    return 'Database';
  }

  // Security
  if (
    t.includes('security') ||
    t.includes('crypto') ||
    t.includes('cyber') ||
    t.includes('firewall') ||
    t.includes('أمان') ||
    t.includes('حماي') ||
    t.includes('تشفير')
  ) {
    return 'Shield';
  }

  // Physics & Chemistry
  if (
    t.includes('physics') ||
    t.includes('quantum') ||
    t.includes('atom') ||
    t.includes('فيزياء') ||
    t.includes('ذرة')
  ) {
    return 'Atom';
  }
  if (
    t.includes('chemistry') ||
    t.includes('lab') ||
    t.includes('chem') ||
    t.includes('كيمياء') ||
    t.includes('مختبر')
  ) {
    return 'FlaskConical';
  }

  // Linux & Terminal
  if (t.includes('linux') || t.includes('bash') || t.includes('terminal') || t.includes('shell') || t.includes('طرفية')) {
    return 'Terminal';
  }

  // Web & Distributed
  if (t.includes('web') || t.includes('cloud') || t.includes('سحاب') || t.includes('انترنت')) {
    return 'Globe';
  }

  return 'BookOpen';
}
