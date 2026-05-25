import { create } from 'zustand';

interface ThemeState {
  mode: 'dark' | 'light';
  toggle: () => void;
}

const saved = typeof window !== 'undefined' ? (localStorage.getItem('bjclinic_theme') as 'dark' | 'light' | null) : null;

export const useThemeStore = create<ThemeState>((set) => ({
  mode: saved ?? 'dark',
  toggle: () =>
    set((state) => {
      const next = state.mode === 'dark' ? 'light' : 'dark';
      localStorage.setItem('bjclinic_theme', next);
      return { mode: next };
    }),
}));
