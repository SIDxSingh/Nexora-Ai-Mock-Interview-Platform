import { create } from 'zustand';

export interface UserSession {
  id?: string;
  name: string;
  email: string;
  isGuest?: boolean;
}

interface AuthState {
  user: UserSession | null;
  isAuthenticated: boolean;
  login: (user: UserSession) => void;
  logout: () => void;
  setUser: (user: UserSession | null) => void;
}

// Load initial state from local storage safely
const loadSavedUser = (): UserSession | null => {
  try {
    const saved = localStorage.getItem('nexora_user_session');
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
};

const initialUser = loadSavedUser();

export const useAuthStore = create<AuthState>((set) => ({
  user: initialUser,
  isAuthenticated: !!initialUser,
  
  login: (user) => {
    localStorage.setItem('nexora_user_session', JSON.stringify(user));
    set({ user, isAuthenticated: true });
  },
  
  logout: () => {
    localStorage.removeItem('nexora_user_session');
    set({ user: null, isAuthenticated: false });
  },

  setUser: (user) => {
    if (user) {
      localStorage.setItem('nexora_user_session', JSON.stringify(user));
    }
    set({ user });
  },
}));
