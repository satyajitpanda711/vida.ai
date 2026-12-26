'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  dailyCalorieGoal: number;
  macroGoals: {
    protein: number;
    carbs: number;
    fat: number;
  };
  dietaryPreferences: string[];
  dailyWaterGoalMl?: number;
  livingSetup?: 'hostel_mess' | 'hostel_self' | 'home_kitchen';
  biometrics?: {
    age?: number;
    gender?: 'male' | 'female';
    heightCm?: number;
    weightKg?: number;
    activityLevel?: 'sedentary' | 'light' | 'moderate' | 'active';
    fitnessGoal?: 'lose' | 'maintain' | 'gain';
  } | null;
  createdAt: string;
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  refreshUser: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<UserProfile | null>>;
  logout: () => Promise<void>;
  apiFetch: <T = unknown>(
    url: string,
    init?: RequestInit
  ) => Promise<{ ok: boolean; status: number; data?: T; error?: string }>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        if (localStorage.getItem('vida_sidebar_collapsed') === '1') {
          setSidebarCollapsed(true);
        }
      } catch {
        // ignore storage errors
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('vida_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const apiFetch = useCallback(
    async <T = unknown,>(
      url: string,
      init?: RequestInit
    ): Promise<{ ok: boolean; status: number; data?: T; error?: string }> => {
      const doRequest = () =>
        fetch(url, {
          ...init,
          credentials: 'include',
          headers: {
            ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
            ...(init?.headers ?? {}),
          },
        });

      let res = await doRequest();

      // If access token expired, try rotating via /api/auth/refresh once
      if (res.status === 401 && !url.includes('/api/auth/')) {
        const refreshRes = await fetch('/api/auth/refresh', {
          method: 'POST',
          credentials: 'include',
        });
        if (refreshRes.ok) {
          res = await doRequest();
        }
      }

      let json: { ok?: boolean; data?: T; error?: { message?: string } } | null = null;
      try {
        json = await res.json();
      } catch {
        json = null;
      }

      if (!res.ok || !json?.ok) {
        return {
          ok: false,
          status: res.status,
          error: json?.error?.message || `Request failed (${res.status})`,
        };
      }

      return { ok: true, status: res.status, data: json.data };
    },
    []
  );

  const refreshUser = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/me');
      if (res.ok && res.data?.user) {
        setUser(res.data.user);
      } else {
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshUser();
    }, 0);
    return () => clearTimeout(timer);
  }, [refreshUser]);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        sidebarCollapsed,
        toggleSidebar,
        refreshUser,
        setUser,
        logout,
        apiFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
