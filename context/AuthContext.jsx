/* eslint-disable react-refresh/only-export-components */
import { createContext, useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { io } from 'socket.io-client';

const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000';
const api = axios.create({ baseURL: backendUrl });
export const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(() => Boolean(localStorage.getItem('token')));
  const [authError, setAuthError] = useState('');
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [socket, setSocket] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');

  const clearSession = useCallback(() => {
    localStorage.removeItem('token');
    delete api.defaults.headers.common.token;
    setToken(null);
    setAuthUser(null);
    setOnlineUsers([]);
    setAuthError('');
  }, []);

  useEffect(() => {
    if (!token) { setAuthLoading(false); return; }
    const controller = new AbortController();
    api.defaults.headers.common.token = token;
    setAuthLoading(true);
    setAuthError('');
    api.get('/api/auth/check', { signal: controller.signal }).then(({ data }) => {
      if (!data.success) { clearSession(); return; }
      setAuthUser(data.user);
    }).catch(error => {
      if (axios.isCancel(error)) return;
      if (error.response?.status === 401) clearSession();
      else setAuthError('Cannot reach the chat server. Check your connection and try again.');
    }).finally(() => { if (!controller.signal.aborted) setAuthLoading(false); });
    return () => controller.abort();
  }, [token, clearSession]);

  const userId = authUser?._id;
  useEffect(() => {
    if (!userId || !token) return;
    setConnectionStatus('connecting');
    const connection = io(backendUrl, { auth: { token } });
    setSocket(connection);
    connection.on('connect', () => setConnectionStatus('connected'));
    connection.on('disconnect', () => { setConnectionStatus('disconnected'); setOnlineUsers([]); });
    connection.on('connect_error', () => { setConnectionStatus('disconnected'); setOnlineUsers([]); });
    connection.on('getOnlineUsers', setOnlineUsers);
    connection.on('sessionExpired', () => {
      clearSession();
      toast('Password changed. Please log in again.');
    });
    return () => { connection.disconnect(); setSocket(null); };
  }, [userId, token, clearSession]);

  useEffect(() => {
    const interceptor = api.interceptors.response.use(response => response, error => {
      if (error.response?.status === 401 && token) clearSession();
      return Promise.reject(error);
    });
    return () => api.interceptors.response.eject(interceptor);
  }, [token, clearSession]);

  const login = async (state, credentials) => {
    try {
      const { data } = await api.post(`/api/auth/${state}`, credentials);
      if (!data.success) throw new Error(data.message);
      api.defaults.headers.common.token = data.token;
      localStorage.setItem('token', data.token);
      setToken(data.token);
      setAuthUser(data.userData);
      toast.success(data.message);
      return true;
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
      return false;
    }
  };

  const logout = () => { socket?.disconnect(); clearSession(); };
  const updateProfile = async body => {
    try {
      const { data } = await api.put('/api/auth/update-profile', body);
      if (!data.success) throw new Error(data.message);
      setAuthUser(data.user);
      toast.success('Profile saved');
      return true;
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
      return false;
    }
  };

  return <AuthContext.Provider value={{ axios: api, authUser, authLoading, authError, onlineUsers, socket, connectionStatus, login, logout, updateProfile }}>{children}</AuthContext.Provider>;
}
