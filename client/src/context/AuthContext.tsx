import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from '../api';
import { signOutFirebase, trackEvent } from '../firebase';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (fullName: string, password: string) => Promise<void>;
  register: (data: {
    email: string;
    password: string;
    fullName: string;
    collegeName: string;
    courseBranch: string;
    currentSemester: number;
    seedStarter: boolean;
  }) => Promise<void>;
  demoLogin: () => Promise<void>;
  googleLogin: (data: { email: string; fullName?: string; avatarUrl?: string }) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  updateProfile: (data: Partial<User>) => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const applyTheme = (theme?: string) => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  const refreshUser = async () => {
    try {
      const { user: fetched } = await api.auth.me();
      setUser(fetched);
      applyTheme(fetched.theme);
    } catch {
      setToken(null);
      setUser(null);
      applyTheme('light');
    }
  };

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    refreshUser().finally(() => setLoading(false));
  }, []);

  const login = async (fullName: string, password: string) => {
    const { token, user: loggedIn } = await api.auth.login({ fullName, password });
    setToken(token);
    setUser(loggedIn);
    applyTheme(loggedIn.theme);
    trackEvent('login', { method: 'password' });
  };

  const register = async (data: {
    email: string;
    password: string;
    fullName: string;
    collegeName: string;
    courseBranch: string;
    currentSemester: number;
    seedStarter: boolean;
  }) => {
    const { token, user: registered } = await api.auth.register(data);
    setToken(token);
    setUser(registered);
    applyTheme(registered.theme);
    trackEvent('sign_up', { method: 'email' });
  };

  const demoLogin = async () => {
    const { token, user: demoUser } = await api.auth.demo();
    setToken(token);
    setUser(demoUser);
    applyTheme(demoUser.theme);
  };

  const googleLogin = async (data: { email: string; fullName?: string; avatarUrl?: string }) => {
    const { token, user: googleUser } = await api.auth.google(data);
    setToken(token);
    setUser(googleUser);
    applyTheme(googleUser.theme);
    trackEvent('login', { method: 'google' });
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    applyTheme('light');
    signOutFirebase();
  };

  const updateProfile = async (data: Partial<User>) => {
    const { user: updated } = await api.auth.updateProfile(data);
    setUser(updated);
    applyTheme(updated.theme);
    return updated;
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, demoLogin, googleLogin, logout, refreshUser, updateProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
