import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('mtaafix_user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(() => localStorage.getItem('mtaafix_token') || null);
  const [loading, setLoading] = useState(true);

  // Synchronize user from server on initial load if token exists
  useEffect(() => {
    async function verifyAuth() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const response = await authService.getMe();
        if (response.success && response.data?.user) {
          setUser(response.data.user);
          localStorage.setItem('mtaafix_user', JSON.stringify(response.data.user));
        }
      } catch (err) {
        console.warn('Authentication token invalid or expired:', err.message);
        logout();
      } finally {
        setLoading(false);
      }
    }

    verifyAuth();
  }, [token]);

  const login = useCallback(async (identifier, password) => {
    const res = await authService.login(identifier, password);
    if (res.success && res.data?.token) {
      const { token: newToken, user: newUser } = res.data;
      localStorage.setItem('mtaafix_token', newToken);
      localStorage.setItem('mtaafix_user', JSON.stringify(newUser));
      setUser(newUser);
      setToken(newToken);
      return { success: true, user: newUser };
    }
    return { success: false, message: res.message || 'Login failed' };
  }, []);

  const adminLogin = useCallback(async (email, password) => {
    localStorage.removeItem('mtaafix_token');
    localStorage.removeItem('mtaafix_user');
    const res = await authService.adminLogin(email, password);
    if (res.success && res.data?.token) {
      const { token: newToken, user: newUser } = res.data;
      localStorage.setItem('mtaafix_token', newToken);
      localStorage.setItem('mtaafix_user', JSON.stringify(newUser));
      setUser(newUser);
      setToken(newToken);
      return { success: true, user: newUser };
    }
    return { success: false, message: res.message || 'Admin login failed' };
  }, []);

  const register = useCallback(async (userData) => {
    const res = await authService.register(userData);
    if (res.success && res.data?.token) {
      const { token: newToken, user: newUser } = res.data;
      localStorage.setItem('mtaafix_token', newToken);
      localStorage.setItem('mtaafix_user', JSON.stringify(newUser));
      setUser(newUser);
      setToken(newToken);
      return { success: true, user: newUser };
    }
    return { success: false, message: res.message || 'Registration failed' };
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('mtaafix_token');
    localStorage.removeItem('mtaafix_user');
  }, []);

  const value = {
    user,
    token,
    loading,
    isAuthenticated: !!token && !!user,
    isAdmin: user?.role === 'ADMIN',
    isCitizen: user?.role === 'USER',
    login,
    adminLogin,
    register,
    logout
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
