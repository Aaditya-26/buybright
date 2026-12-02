/**
 * BuyBright Global Authentication Context.
 * Manages user session, customer and seller profiles, login, registration, and logout.
 */

import React, { createContext, useContext, useState, useEffect } from 'react';
import type { AuthUser, LoginCredentials, RegisterData } from '../types';
import { apiClient } from '../services/api';

interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: LoginCredentials) => Promise<{ success: boolean; message?: string }>;
  register: (data: RegisterData) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
  updateProfile: (data: Partial<AuthUser>) => Promise<{ success: boolean; message?: string }>;
  requestPasswordReset: (identifier: string) => Promise<{ success: boolean; message?: string }>;
  verifyResetOtp: (otp: string) => Promise<{ success: boolean; message?: string }>;
  resetPassword: (newPassword: string, tokenOverride?: string) => Promise<{ success: boolean; message?: string }>;
}

const STORAGE_KEY = 'buybright_auth_user';
const AUTH_BASE_URL = import.meta.env?.VITE_API_URL || '';

function extractApiError(err: any, fallbackMessage: string): string {
  const detail = err?.response?.data?.detail;
  if (typeof detail === 'string' && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0 && detail[0]?.msg) {
    return detail[0].msg;
  }
  if (err?.code === 'ERR_NETWORK' || !err?.response) {
    return 'Unable to reach the server. Please check that the backend is running.';
  }
  return err?.message || fallbackMessage;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
      return null;
    } catch {
      return null;
    }
  });

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [resetEmail, setResetEmail] = useState<string>('');
  const [resetToken, setResetToken] = useState<string>('');

  // Validate existing JWT session against GET /auth/me on initial mount
  useEffect(() => {
    const token = localStorage.getItem('buybright_token');
    if (!token) {
      if (user) {
        setUser(null);
      }
      return;
    }

    let active = true;
    apiClient
      .get<any>('/auth/me', { baseURL: AUTH_BASE_URL })
      .then((res) => {
        if (!active || !res.data) return;
        const rawUser = res.data;
        setUser((prev) => ({
          ...prev,
          id: String(rawUser.id),
          name: rawUser.full_name || rawUser.name || rawUser.email,
          email: rawUser.email,
          phone: rawUser.phone || '',
          role: String(rawUser.role || 'customer').toLowerCase() as AuthUser['role'],
          isVerified: rawUser.is_active ?? true,
        }));
      })
      .catch(() => {
        if (!active) return;
        localStorage.removeItem('buybright_token');
        localStorage.removeItem(STORAGE_KEY);
        setUser(null);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (user) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [user]);

  const login = async (credentials: LoginCredentials): Promise<{ success: boolean; message?: string }> => {
    setIsLoading(true);
    try {
      const formData = new URLSearchParams();
      formData.append('username', credentials.identifier.trim());
      formData.append('password', credentials.password);

      const res = await apiClient.post<{ access_token: string; token_type: string }>(
        '/auth/login',
        formData,
        {
          baseURL: AUTH_BASE_URL,
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        }
      );

      if (!res.data?.access_token) {
        setIsLoading(false);
        return { success: false, message: 'Server did not return an access token.' };
      }

      localStorage.setItem('buybright_token', res.data.access_token);

      const meRes = await apiClient.get<any>('/auth/me', { baseURL: AUTH_BASE_URL });
      if (!meRes.data) {
        localStorage.removeItem('buybright_token');
        setIsLoading(false);
        return { success: false, message: 'Failed to load user profile from server.' };
      }

      const rawUser = meRes.data;
      const mappedUser: AuthUser = {
        id: String(rawUser.id),
        name: rawUser.name || rawUser.full_name || rawUser.email,
        email: rawUser.email,
        phone: rawUser.phone || '',
        role: (String(rawUser.role || 'customer').toLowerCase() as AuthUser['role']),
        businessName: rawUser.business_name || rawUser.businessName,
        city: rawUser.city,
        state: rawUser.state,
        isVerified: rawUser.is_active ?? true,
      };

      setUser(mappedUser);
      setIsLoading(false);
      return { success: true, message: `Welcome back, ${mappedUser.name}!` };
    } catch (err: any) {
      localStorage.removeItem('buybright_token');
      setUser(null);
      setIsLoading(false);
      return {
        success: false,
        message: extractApiError(err, 'Invalid email address or password.'),
      };
    }
  };

  const register = async (data: RegisterData): Promise<{ success: boolean; message?: string }> => {
    setIsLoading(true);
    try {
      const res = await apiClient.post(
        '/auth/register',
        {
          email: data.email,
          password: data.password,
          full_name: data.name,
          phone: data.phone,
        },
        { baseURL: AUTH_BASE_URL }
      );
      setIsLoading(false);
      if (res.data) {
        return { success: true, message: 'Account registered successfully! You can now sign in.' };
      }
      return { success: false, message: 'Registration failed. Unexpected server response.' };
    } catch (err: any) {
      setIsLoading(false);
      return {
        success: false,
        message: extractApiError(err, 'Unable to register account. Please try again.'),
      };
    }
  };

  const logout = () => {
    setUser(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('buybright_token');
      localStorage.removeItem('buybright_admin_authenticated');
    } catch {
      // Ignore storage errors
    }
  };

  const updateProfile = async (
    data: Partial<AuthUser>
  ): Promise<{ success: boolean; message?: string }> => {
    if (!user) return { success: false, message: 'Not authenticated' };
    try {
      const res = await apiClient.patch<any>(
        '/auth/me',
        {
          full_name: (data.name ?? user.name).trim(),
          phone: data.phone !== undefined ? data.phone : user.phone || null,
        },
        { baseURL: AUTH_BASE_URL }
      );
      const rawUser = res.data;
      setUser((prev) =>
        prev
          ? {
              ...prev,
              ...data,
              name: rawUser?.full_name || data.name || prev.name,
              phone: rawUser?.phone ?? data.phone ?? prev.phone,
            }
          : null
      );
      return { success: true, message: 'Profile updated successfully.' };
    } catch (err: any) {
      return {
        success: false,
        message: extractApiError(err, 'Failed to update profile on server.'),
      };
    }
  };

  const requestPasswordReset = async (
    identifier: string
  ): Promise<{ success: boolean; message?: string }> => {
    setIsLoading(true);
    try {
      const cleaned = identifier.trim().toLowerCase();
      setResetEmail(cleaned);
      const res = await apiClient.post<{ message: string }>(
        '/auth/forgot-password',
        { email: cleaned },
        { baseURL: AUTH_BASE_URL }
      );
      setIsLoading(false);
      return {
        success: true,
        message: res.data?.message || 'Verification code requested.',
      };
    } catch (err: any) {
      setIsLoading(false);
      return {
        success: false,
        message: extractApiError(err, 'Unable to initiate password reset.'),
      };
    }
  };

  const verifyResetOtp = async (
    otp: string
  ): Promise<{ success: boolean; message?: string }> => {
    if (!resetEmail) {
      return { success: false, message: 'Please submit your email address first.' };
    }
    setIsLoading(true);
    try {
      const res = await apiClient.post<{ reset_token: string; message: string }>(
        '/auth/verify-reset-otp',
        { email: resetEmail, otp: otp.trim() },
        { baseURL: AUTH_BASE_URL }
      );
      setResetToken(res.data.reset_token);
      setIsLoading(false);
      return { success: true, message: res.data.message };
    } catch (err: any) {
      setIsLoading(false);
      return {
        success: false,
        message: extractApiError(err, 'Invalid or expired OTP code.'),
      };
    }
  };

  const resetPassword = async (
    newPassword: string,
    tokenOverride?: string
  ): Promise<{ success: boolean; message?: string }> => {
    const activeToken = (tokenOverride || resetToken || '').trim();
    if (!activeToken) {
      return {
        success: false,
        message: 'Reset session expired. Please verify your OTP again.',
      };
    }
    setIsLoading(true);
    try {
      const res = await apiClient.post<{ message: string }>(
        '/auth/reset-password',
        { reset_token: activeToken, new_password: newPassword },
        { baseURL: AUTH_BASE_URL }
      );
      setResetToken('');
      setResetEmail('');
      setIsLoading(false);
      return { success: true, message: res.data?.message || 'Password updated successfully.' };
    } catch (err: any) {
      setIsLoading(false);
      return {
        success: false,
        message: extractApiError(err, 'Could not reset password.'),
      };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
        updateProfile,
        requestPasswordReset,
        verifyResetOtp,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
