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
  updateProfile: (data: Partial<AuthUser>) => void;
  requestPasswordReset: (identifier: string) => Promise<{ success: boolean; message?: string }>;
  verifyResetOtp: (otp: string) => Promise<{ success: boolean; message?: string }>;
  resetPassword: (newPassword: string) => Promise<{ success: boolean; message?: string }>;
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

  const updateProfile = (data: Partial<AuthUser>) => {
    setUser((prev) => (prev ? { ...prev, ...data } : null));
  };

  const requestPasswordReset = async (_identifier: string): Promise<{ success: boolean; message?: string }> => {
    return {
      success: false,
      message: 'Password reset is not yet available on the server.',
    };
  };

  const verifyResetOtp = async (_otp: string): Promise<{ success: boolean; message?: string }> => {
    return {
      success: false,
      message: 'OTP verification is not yet available on the server.',
    };
  };

  const resetPassword = async (_newPassword: string): Promise<{ success: boolean; message?: string }> => {
    return {
      success: false,
      message: 'Password reset is not yet available on the server.',
    };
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
