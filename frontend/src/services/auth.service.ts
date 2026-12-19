import axios from 'axios';
import type { AuthResponse, LoginCredentials, StudentRegisterData } from '../types/user.types';
import { API_BASE } from './api';
const API_URL = `${API_BASE}/auth`;

export interface EducatorRegisterData {
  name: string;
  email: string;
  password: string;
  bio?: string;
  avatar?: string;
  subject?: string;
}

export interface EducatorAuthResponse {
  message: string;
  educator: { id?: string; _id?: string; name: string; email: string };
  accessToken: string;
  refreshToken: string;
  streamUserId?: string;
  streamToken?: string;
}

export const loginStudent = async (credentials: LoginCredentials): Promise<AuthResponse> => {
  const response = await axios.post(`${API_URL}/login`, credentials);
  return response.data;
};

export const registerStudent = async (data: StudentRegisterData): Promise<AuthResponse> => {
  const response = await axios.post(`${API_URL}/register/student`, data);
  return response.data;
};

export const registerEducator = async (data: EducatorRegisterData): Promise<EducatorAuthResponse> => {
  const response = await axios.post(`${API_URL}/register/educator`, data);
  return response.data;
};

export const refreshToken = async (refreshToken: string): Promise<{ accessToken: string }> => {
  const response = await axios.post(`${API_URL}/refresh-token`, { refreshToken });
  return response.data;
};

export const saveTokens = (accessToken: string, refreshToken: string) => {
  localStorage.setItem('accessToken', accessToken);
  localStorage.setItem('refreshToken', refreshToken);
};

export const saveStreamCredentials = (streamUserId?: string, streamToken?: string) => {
  if (streamUserId) localStorage.setItem('streamUserId', streamUserId);
  if (streamToken)  localStorage.setItem('streamToken', streamToken);
};

export const getAccessToken = (): string | null => {
  return localStorage.getItem('accessToken');
};

export const logout = () => {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('streamUserId');
  localStorage.removeItem('streamToken');
};
