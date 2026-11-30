import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

const api = axios.create({
  baseURL: API_URL,
});

// Request interceptor to add auth token
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Response interceptor for auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth
export const login = async (email: string, password: string) => {
  const { data } = await api.post('/auth/login', { email, password });
  localStorage.setItem('accessToken', data.accessToken);
  localStorage.setItem('user', JSON.stringify(data.user));
  return data;
};

export const register = async (email: string, password: string) => {
  const { data } = await api.post('/auth/register', { email, password });
  localStorage.setItem('accessToken', data.accessToken);
  localStorage.setItem('user', JSON.stringify(data.user));
  return data;
};

export const logout = () => {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('user');
  window.location.href = '/login';
};

export const getToken = () => {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('accessToken');
  }
  return null;
};

// Chains
export const uploadChain = async (formData: FormData) => {
  const { data } = await api.post('/chains/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
};

export const getChains = async () => {
  const { data } = await api.get('/chains');
  return data;
};

export const getChain = async (id: string) => {
  const { data } = await api.get(`/chains/${id}`);
  return data;
};

// Strategies
export interface StrategyLeg {
  side: 'BUY' | 'SELL';
  optionType: 'CE' | 'PE';
  strike: number;
  lots: number;
  premium: number;
}

export const createStrategy = async (payload: {
  name: string;
  chainId: string;
  legs: StrategyLeg[];
}) => {
  const { data } = await api.post('/strategies', payload);
  return data;
};

export const getStrategies = async () => {
  const { data } = await api.get('/strategies');
  return data;
};

export const getStrategyResults = async (id: string) => {
  const { data } = await api.get(`/strategies/${id}/results`);
  return data;
};

export const getPresets = async () => {
  const { data } = await api.get('/strategies/presets');
  return data;
};

export const deleteStrategy = async (id: string) => {
  const { data } = await api.delete(`/strategies/${id}`);
  return data;
};

// Explain
export const explainStrategy = async (payload: {
  strategyName: string;
  symbol: string;
  spot: number;
  expiry: string;
  legs: StrategyLeg[];
  lotSize: number;
  netPremium: number;
  maxProfit: number | string;
  maxLoss: number | string;
  breakevens: number[];
  netDelta: number;
  netTheta: number;
  netVega: number;
}) => {
  const { data } = await api.post('/explain', payload);
  return data;
};

export default api;
