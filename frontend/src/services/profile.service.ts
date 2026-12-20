import axios from 'axios';
import type { User } from '../types/user.types';
import { getAccessToken } from './auth.service';
import { API_BASE } from './api';

const API_URL = `${API_BASE}/profile`;

const getAuthHeader = () => ({
  headers: {
    Authorization: `Bearer ${getAccessToken()}`,
  },
});

export const getStudentProfile = async (id: string): Promise<User> => {
  const response = await axios.get(`${API_URL}/student/${id}`, getAuthHeader());
  return response.data;
};

export const updateStudentProfile = async (id: string, updates: Partial<User>): Promise<User> => {
  const response = await axios.put(`${API_URL}/student/${id}`, updates, getAuthHeader());
  return response.data.user;
};

export interface EducatorProfile {
  _id: string;
  name: string;
  email: string;
  bio?: string;
  avatar?: string;
  cover?: string;
  followers: number;
  totalStreams: number;
}

export interface EducatorProfileUpdates {
  name?: string;
  bio?: string;
  avatar?: string;
  cover?: string;
}

const EDUCATORS_URL = `${API_BASE}/educators`;

export const getEducatorProfile = async (id: string): Promise<EducatorProfile> => {
  const response = await axios.get(`${EDUCATORS_URL}/profile/${id}`, getAuthHeader());
  return response.data;
};

export const updateEducatorProfile = async (
  id: string,
  updates: EducatorProfileUpdates
): Promise<EducatorProfile> => {
  const response = await axios.put(`${EDUCATORS_URL}/profile/${id}`, updates, getAuthHeader());
  return response.data.educator;
};
