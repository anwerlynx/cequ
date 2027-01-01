import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

if (import.meta.env.DEV && typeof window !== 'undefined' && window.location.search.includes('audit=1')) {
  const userId = 'local-audit-user';
  if (!localStorage.getItem('cequ_auth_user')) {
    localStorage.setItem('cequ_auth_user', JSON.stringify({
      id: userId,
      email: 'audit@cequ.local',
      fullName: 'طالب تجريبي',
    }));
  }
  const subjId = 'subj-iot-audit';
  const quizId = 'quiz-iot-audit';
  if (!localStorage.getItem(`smartquiz_subjects_${userId}`)) {
    localStorage.setItem(`smartquiz_subjects_${userId}`, JSON.stringify([{
      id: subjId,
      name: 'إنترنت الأشياء (IoT)',
      description: 'مادة تجريبية لفحص الواجهة والريسبونسف',
      icon: 'Cpu',
      color: '#00bcff',
      createdAt: Date.now(),
    }]));
  }
  if (!localStorage.getItem(`smartquiz_quizzes_${userId}`)) {
    localStorage.setItem(`smartquiz_quizzes_${userId}`, JSON.stringify([{
      id: quizId,
      subjectId: subjId,
      title: 'Chapter 1: IoT Architecture & Protocols',
      createdAt: Date.now(),
      questions: [
        {
          id: 'q1',
          question_text: 'Which cloud platform integrates directly with MATLAB for IoT sensor analytics?',
          options: ['ThingSpeak', 'Blynk', 'AWS Lambda', 'Firebase'],
          correct_index: 0,
          explanation: 'ThingSpeak يدعم MATLAB مباشرة لتحليل بيانات الحساسات.',
          keyword_hint: { question_keyword: 'MATLAB', answer_keyword: 'ThingSpeak', link_ar: 'ماتلاب يعني ThingSpeak', color: '#f59e0b' },
        },
        {
          id: 'q2',
          question_text: 'Which lightweight publish-subscribe protocol runs over TCP for constrained IoT devices?',
          options: ['HTTP', 'MQTT', 'FTP', 'SMTP'],
          correct_index: 1,
          explanation: 'بروتوكول MQTT خفيف ويعمل بنظام Publish/Subscribe فوق TCP.',
          keyword_hint: { question_keyword: 'publish-subscribe', answer_keyword: 'MQTT', link_ar: 'نشر واشتراك يعني MQTT', color: '#10b981' },
        },
        {
          id: 'q3',
          question_text: 'Which layer in the IoT reference model handles data accumulation and storage?',
          options: ['Edge Computing', 'Data Accumulation', 'Application', 'Physical'],
          correct_index: 1,
          explanation: 'طبقة Data Accumulation تحول البيانات المتدفقة إلى بيانات مخزنة.',
          keyword_hint: { question_keyword: 'accumulation', answer_keyword: 'Data Accumulation', link_ar: 'تجميع البيانات مباشرة', color: '#00bcff' },
        },
      ],
    }]));
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
