import React from 'react';
import {
  Cpu,
  Wifi,
  Brain,
  Code,
  BookOpen,
  Database,
  Layers,
  Zap,
  FlaskConical,
  Terminal,
  Globe,
  Server,
  Atom,
  GraduationCap,
  Folder,
  FileText,
  Activity,
  Sparkles,
  Shield,
  Workflow,
  LucideIcon
} from 'lucide-react';

export interface IconOption {
  name: string;
  label: string;
  labelAr: string;
  icon: LucideIcon;
}

export const AVAILABLE_ICONS: IconOption[] = [
  { name: 'Brain', label: 'AI & Psychology', labelAr: 'ذكاء اصطناعي ونفسي', icon: Brain },
  { name: 'Cpu', label: 'IoT & Hardware', labelAr: 'عتاد ومستشعرات', icon: Cpu },
  { name: 'Wifi', label: 'Networks & Comms', labelAr: 'شبكات واتصالات', icon: Wifi },
  { name: 'Layers', label: 'Operating Systems', labelAr: 'نظم تشغيل وطبقات', icon: Layers },
  { name: 'Code', label: 'Programming & Web', labelAr: 'برمجة وتطوير', icon: Code },
  { name: 'Database', label: 'Database & SQL', labelAr: 'قواعد بيانات', icon: Database },
  { name: 'Terminal', label: 'Linux & CLI', labelAr: 'طرفية وسكربتات', icon: Terminal },
  { name: 'FlaskConical', label: 'Science & Chemistry', labelAr: 'علوم وكيمياء', icon: FlaskConical },
  { name: 'Atom', label: 'Physics & Core', labelAr: 'فيزياء وذرة', icon: Atom },
  { name: 'Server', label: 'Backend & DevOps', labelAr: 'خوادم وبنية تحتية', icon: Server },
  { name: 'Globe', label: 'Web & Distributed', labelAr: 'ويب وتطبيقات', icon: Globe },
  { name: 'Shield', label: 'Security & Crypto', labelAr: 'أمان وتشفير', icon: Shield },
  { name: 'Workflow', label: 'Algorithms & Logic', labelAr: 'خوارزميات ومنطق', icon: Workflow },
  { name: 'Activity', label: 'Medical & Biology', labelAr: 'طب وأحياء', icon: Activity },
  { name: 'BookOpen', label: 'Literature & General', labelAr: 'دراسة وقراءة', icon: BookOpen },
  { name: 'GraduationCap', label: 'Academic & Course', labelAr: 'أكاديمي وامتحانات', icon: GraduationCap },
  { name: 'Zap', label: 'Electronics & Energy', labelAr: 'إلكترونيات وطاقة', icon: Zap },
  { name: 'Sparkles', label: 'Creative & Design', labelAr: 'تصميم وإبداع', icon: Sparkles },
  { name: 'FileText', label: 'Notes & Articles', labelAr: 'مقالات ونصوص', icon: FileText },
  { name: 'Folder', label: 'General Subject', labelAr: 'مجلد عام', icon: Folder },
];

const ICON_MAP: Record<string, LucideIcon> = {
  Brain,
  Cpu,
  Wifi,
  Layers,
  Code,
  Database,
  Terminal,
  FlaskConical,
  Atom,
  Server,
  Globe,
  Shield,
  Workflow,
  Activity,
  BookOpen,
  GraduationCap,
  Zap,
  Sparkles,
  FileText,
  Folder,
};

/**
 * Intelligent Keyword-Based Icon Matcher.
 * Inspects course/lecture title in Arabic & English to auto-assign the most relevant icon.
 */
export function matchIconFromTitle(title: string): string {
  const t = title.toLowerCase();

  // AI & ML
  if (
    t.includes('ai') ||
    t.includes('artificial') ||
    t.includes('machine learning') ||
    t.includes('deep learning') ||
    t.includes('neural') ||
    t.includes('ذكاء') ||
    t.includes('تعلم آلي') ||
    t.includes('أعصاب') ||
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
    t.includes('عتاد')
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

  // OS & Concurrency
  if (
    t.includes('operating') ||
    t.includes(' os') ||
    t.includes('os ') ||
    t.includes('concurrency') ||
    t.includes('process') ||
    t.includes('thread') ||
    t.includes('kernel') ||
    t.includes('نظم تشغيل') ||
    t.includes('نظام تشغيل') ||
    t.includes('تزامن') ||
    t.includes('عمليات')
  ) {
    return 'Layers';
  }

  // Databases & SQL
  if (
    t.includes('database') ||
    t.includes('sql') ||
    t.includes('nosql') ||
    t.includes('postgres') ||
    t.includes('mongo') ||
    t.includes('storage') ||
    t.includes('قواعد بيانات') ||
    t.includes('بيانات')
  ) {
    return 'Database';
  }

  // Programming & Web
  if (
    t.includes('code') ||
    t.includes('program') ||
    t.includes('javascript') ||
    t.includes('python') ||
    t.includes('c++') ||
    t.includes('java') ||
    t.includes('react') ||
    t.includes('html') ||
    t.includes('برمج') ||
    t.includes('تطوير')
  ) {
    return 'Code';
  }

  // Linux, CLI, Terminal
  if (
    t.includes('linux') ||
    t.includes('unix') ||
    t.includes('bash') ||
    t.includes('terminal') ||
    t.includes('cli') ||
    t.includes('shell') ||
    t.includes('طرفية') ||
    t.includes('أوامر')
  ) {
    return 'Terminal';
  }

  // Security & Crypto
  if (
    t.includes('security') ||
    t.includes('crypto') ||
    t.includes('cipher') ||
    t.includes('auth') ||
    t.includes('cyber') ||
    t.includes('أمان') ||
    t.includes('تشفير') ||
    t.includes('حماية')
  ) {
    return 'Shield';
  }

  // Physics, Science & Chemistry
  if (t.includes('physic') || t.includes('فيزياء') || t.includes('mechanic')) {
    return 'Atom';
  }
  if (t.includes('chem') || t.includes('كيمياء') || t.includes('lab') || t.includes('مختبر')) {
    return 'FlaskConical';
  }

  // Medical, Bio
  if (t.includes('med') || t.includes('bio') || t.includes('طب') || t.includes('صحة') || t.includes('أحياء')) {
    return 'Activity';
  }

  // Cloud & Servers
  if (t.includes('server') || t.includes('cloud') || t.includes('خادم') || t.includes('سحاب')) {
    return 'Server';
  }

  // Algorithms
  if (t.includes('algorithm') || t.includes('structure') || t.includes('خوارزم')) {
    return 'Workflow';
  }

  // Default fallback
  return 'BookOpen';
}

/**
 * Render dynamic Lucide Icon component by name with fallback
 */
export function DynamicIcon({
  name,
  className = 'w-4 h-4',
  style,
}: {
  name?: string;
  className?: string;
  style?: React.CSSProperties;
}): React.JSX.Element {
  const IconComponent = (name && ICON_MAP[name]) ? ICON_MAP[name] : BookOpen;
  return <IconComponent className={className} style={style} />;
}
