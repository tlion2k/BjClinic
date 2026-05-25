import { create } from 'zustand';

interface AuthUser {
  correo: string;
  rol: 'ADMINISTRADOR' | 'EMPLEADO';
}

interface AuthState {
  user: AuthUser | null;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
}

const storedUser = typeof window !== 'undefined' ? localStorage.getItem('bjclinic_user') : null;

export const useAuthStore = create<AuthState>((set) => ({
  user: storedUser ? JSON.parse(storedUser) : null,

  login: async (email, password) => {
    const result = await window.api.auth.login(email, password);
    if (!result) return false;
    set({ user: result });
    localStorage.setItem('bjclinic_user', JSON.stringify(result));
    return true;
  },

  logout: () => {
    set({ user: null });
    localStorage.removeItem('bjclinic_user');
  },
}));
