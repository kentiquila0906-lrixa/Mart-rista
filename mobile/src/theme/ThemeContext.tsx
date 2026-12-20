import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface AppColors {
  primary: string;
  primaryDark: string;
  primarySoft: string;
  gold: string;
  goldBright: string;
  goldSoft: string;
  goldBorder: string;
  background: string;
  surface: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  white: string;
  warningBg: string;
  warningBorder: string;
  warningText: string;
  dangerBg: string;
  dangerBorder: string;
  dangerText: string;
  badgeRed: string;
}

export const LIGHT_COLORS: AppColors = {
  primary: '#1B4332',
  primaryDark: '#122E22',
  primarySoft: '#E8F3EC',
  gold: '#C99700',
  goldBright: '#D4AF37',
  goldSoft: '#FEF6DC',
  goldBorder: '#E9C46A',
  background: '#F6F8F7',
  surface: '#FFFFFF',
  border: '#DCE3DF',
  textPrimary: '#1E293B',
  textSecondary: '#5B6B63',
  textMuted: '#83918A',
  white: '#FFFFFF',
  warningBg: '#FFF7ED',
  warningBorder: '#F59E0B',
  warningText: '#9A3412',
  dangerBg: '#FEF2F2',
  dangerBorder: '#DC2626',
  dangerText: '#991B1B',
  badgeRed: '#EF4444',
};

export const DARK_COLORS: AppColors = {
  primary: '#2D6A4F',
  primaryDark: '#0D1914',
  primarySoft: '#1B3328',
  gold: '#E9C46A',
  goldBright: '#D4AF37',
  goldSoft: '#2E2614',
  goldBorder: '#8C6D1F',
  background: '#0F1713',
  surface: '#17231D',
  border: '#273A31',
  textPrimary: '#ECF4EF',
  textSecondary: '#A8BDB2',
  textMuted: '#789084',
  white: '#FFFFFF',
  warningBg: '#332210',
  warningBorder: '#F59E0B',
  warningText: '#FCD34D',
  dangerBg: '#361618',
  dangerBorder: '#EF4444',
  dangerText: '#FCA5A5',
  badgeRed: '#EF4444',
};

const THEME_STORAGE_KEY = 'mart_rista_theme_mode_v1';

interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  colors: AppColors;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'system',
  isDark: false,
  colors: LIGHT_COLORS,
  setMode: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (saved === 'system' || saved === 'light' || saved === 'dark') {
          setModeState(saved);
        }
      })
      .catch(() => {});
  }, []);

  const setMode = (next: ThemeMode) => {
    setModeState(next);
    AsyncStorage.setItem(THEME_STORAGE_KEY, next).catch(() => {});
  };

  const isDark = mode === 'dark' || (mode === 'system' && systemScheme === 'dark');

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      isDark,
      colors: isDark ? DARK_COLORS : LIGHT_COLORS,
      setMode,
    }),
    [mode, isDark]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
