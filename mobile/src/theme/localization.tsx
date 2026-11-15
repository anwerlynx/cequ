// ==============================================================================
// cequ AI Mobile Localization & Bidirectional Architecture (RTL / LTR)
// Clean in-memory dynamic switching between Arabic (RTL) & English (LTR)
// ==============================================================================

import React, { createContext, useContext, useState, useEffect, useMemo, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react-native';

export type AppLanguage = 'ar' | 'en';

interface LanguageContextType {
  language: AppLanguage;
  isRTL: boolean;
  dir: 'rtl' | 'ltr';
  setLanguage: (lang: AppLanguage) => void;
  toggleLanguage: () => void;
  t: (ar: string, en: string) => string;
}

const LANGUAGE_STORAGE_KEY = 'cequ_language';

const LanguageContext = createContext<LanguageContextType>({
  language: 'ar',
  isRTL: true,
  dir: 'rtl',
  setLanguage: () => {},
  toggleLanguage: () => {},
  t: (ar) => ar,
});

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<AppLanguage>('ar');

  useEffect(() => {
    AsyncStorage.getItem(LANGUAGE_STORAGE_KEY).then(saved => {
      if (saved === 'ar' || saved === 'en') {
        setLanguageState(saved);
      }
    }).catch(() => {});
  }, []);

  const isRTL = language === 'ar';
  const dir = isRTL ? 'rtl' : 'ltr';

  const setLanguage = (lang: AppLanguage) => {
    setLanguageState(lang);
    AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, lang).catch(() => {});
  };

  const toggleLanguage = () => {
    const next = language === 'ar' ? 'en' : 'ar';
    setLanguage(next);
  };

  const t = (ar: string, en: string) => {
    return language === 'ar' ? ar : en;
  };

  const value = useMemo(() => ({
    language,
    isRTL,
    dir: dir as 'rtl' | 'ltr',
    setLanguage,
    toggleLanguage,
    t,
  }), [language, isRTL, dir]);

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);

/**
 * Smart Back Icon:
 * Points right (ArrowRight) in RTL (Arabic), and left (ArrowLeft) in LTR (English).
 */
export const BackIcon: React.FC<{ size?: number; color?: string }> = ({ size = 20, color = '#ffffff' }) => {
  const { isRTL } = useLanguage();
  return isRTL ? <ArrowRight size={size} color={color} /> : <ArrowLeft size={size} color={color} />;
};

/**
 * Smart Chevron Back Icon
 */
export const ChevronBackIcon: React.FC<{ size?: number; color?: string }> = ({ size = 20, color = '#ffffff' }) => {
  const { isRTL } = useLanguage();
  return isRTL ? <ChevronRight size={size} color={color} /> : <ChevronLeft size={size} color={color} />;
};

/**
 * Smart Chevron Forward Icon
 */
export const ChevronForwardIcon: React.FC<{ size?: number; color?: string }> = ({ size = 20, color = '#ffffff' }) => {
  const { isRTL } = useLanguage();
  return isRTL ? <ChevronLeft size={size} color={color} /> : <ChevronRight size={size} color={color} />;
};
