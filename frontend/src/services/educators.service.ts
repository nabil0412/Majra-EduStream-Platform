import axios from 'axios';
import type { Educator } from '../types/educator.types';
import { API_BASE } from './api';

const BASE = API_BASE;

const authHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem('accessToken')}` },
});

export const discoverEducators = async (search?: string): Promise<Educator[]> => {
  const params = search ? { search } : {};
  const { data } = await axios.get<Educator[]>(`${BASE}/educators/discover`, {
    ...authHeaders(),
    params,
  });
  return data;
};

export const followEducator = async (educatorId: string): Promise<void> => {
  await axios.post(`${BASE}/educators/${educatorId}/follow`, {}, authHeaders());
};

export const unfollowEducator = async (educatorId: string): Promise<void> => {
  await axios.delete(`${BASE}/educators/${educatorId}/unfollow`, authHeaders());
};
