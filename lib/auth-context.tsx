import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import type { User } from './api';
import { api, setAuthFailureHandler } from './api';
import { getStoredPushToken } from './notifications';

const TOKEN_KEY = 'nepali_homestays_token';
const USER_KEY = 'nepali_homestays_user';

type AuthContextType = {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<{ requireOtp?: boolean; email?: string } | void>;
  verifyOtp: (email: string, otp: string) => Promise<void>;
  signup: (body: { email: string; password: string; name: string; phone: string; role?: 'guest' | 'host' }) => Promise<void>;
  logout: () => Promise<void>;
  setUserAndToken: (user: User, token: string) => Promise<void>;
  /** Re-fetch profile and merge role/name into stored user (e.g. after become-host). */
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [storedToken, storedUser] = await Promise.all([
          AsyncStorage.getItem(TOKEN_KEY),
          AsyncStorage.getItem(USER_KEY),
        ]);
        if (storedToken && storedUser) {
          setToken(storedToken);
          try {
            setUser(JSON.parse(storedUser));
          } catch {
            await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
          }
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const setUserAndToken = useCallback(async (u: User, t: string) => {
    setUser(u);
    setToken(t);
    await Promise.all([
      AsyncStorage.setItem(TOKEN_KEY, t),
      AsyncStorage.setItem(USER_KEY, JSON.stringify(u)),
    ]);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login(email, password);
      if (res.requireOtp) {
        return { requireOtp: true, email: res.email ?? email };
      }
      if (res.token && res.user) {
        await setUserAndToken(res.user, res.token);
      }
    },
    [setUserAndToken]
  );

  const verifyOtp = useCallback(
    async (email: string, otp: string) => {
      const res = await api.verify({ email, otp });
      if (res.token && res.user) {
        await setUserAndToken(res.user, res.token);
      }
    },
    [setUserAndToken]
  );

  const signup = useCallback(
    async (body: { email: string; password: string; name: string; phone: string; role?: 'guest' | 'host' }) => {
      await api.signup(body);
    },
    []
  );

  const tokenRef = useRef<string | null>(null);
  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  const logout = useCallback(async () => {
    // Stop pushes for this account on this phone before forgetting the session.
    const current = tokenRef.current;
    if (current) {
      const pushToken = await getStoredPushToken().catch(() => null);
      if (pushToken) await api.unregisterPushToken(current, pushToken);
    }
    setUser(null);
    setToken(null);
    await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
  }, []);

  // One place to react when the API refuses a signed-in session. Each notice is shown once,
  // because several screens may fail at the same moment.
  const noticeShown = useRef(false);
  useEffect(() => {
    noticeShown.current = false;
  }, [token]);
  useEffect(() => {
    setAuthFailureHandler((kind) => {
      if (noticeShown.current) return;
      noticeShown.current = true;
      if (kind === 'must_change_password') {
        Alert.alert(
          'Set a new password',
          'Your password was reset by an administrator. Please set a new password to continue.'
        );
        router.push({ pathname: '/(tabs)/profile', params: { changePassword: '1' } });
        return;
      }
      logout().finally(() => {
        Alert.alert(
          kind === 'blocked' ? 'Account blocked' : 'Session expired',
          kind === 'blocked'
            ? 'Your account has been blocked. Please contact support.'
            : 'Please log in again.'
        );
        router.replace('/(auth)/login');
      });
    });
    return () => setAuthFailureHandler(null);
  }, [logout]);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    try {
      const p = await api.getProfile(token);
      setUser((prev) => {
        if (!prev) return prev;
        const next: User = {
          ...prev,
          id: p.id ?? prev.id,
          email: (p.email as string) ?? prev.email,
          role: (p.role as string) ?? prev.role,
          name: typeof p.name === 'string' ? p.name : prev.name,
          phone: typeof p.phone === 'string' ? p.phone : prev.phone,
        };
        AsyncStorage.setItem(USER_KEY, JSON.stringify(next)).catch(() => {});
        return next;
      });
    } catch {
      /* ignore */
    }
  }, [token]);

  return (
    <AuthContext.Provider value={{ user, token, loading, login, verifyOtp, signup, logout, setUserAndToken, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
