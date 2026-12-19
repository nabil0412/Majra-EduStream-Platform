import axios from 'axios';
import { API_BASE } from './api';

const BASE = API_BASE;

const authHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem('accessToken')}` },
});

export interface ScheduleStreamData {
  title: string;
  description?: string;
  scheduledAt: string;
  topics?: string[];
  thumbnail?: string;
}

export const scheduleStream = async (data: ScheduleStreamData) => {
  const { data: res } = await axios.post(`${BASE}/educator/streams/schedule`, data, authHeaders());
  return res;
};

export interface GoLiveData {
  title: string;
  description?: string;
  topics?: string[];
  thumbnail?: string;
}

export const goLiveNow = async (data: GoLiveData): Promise<{ stream: { _id: string }; callId: string; streamToken: string }> => {
  const { data: res } = await axios.post(`${BASE}/educator/streams/go-live`, data, authHeaders());
  return res;
};

export const getMyStreams = async () => {
  const { data } = await axios.get(`${BASE}/educator/streams`, authHeaders());
  return data;
};

export const startStream = async (streamId: string) => {
  const { data } = await axios.post(`${BASE}/streams/${streamId}/start`, {}, authHeaders());
  return data as { callId: string; streamToken: string };
};

export const endStream = async (streamId: string) => {
  const { data } = await axios.post(`${BASE}/streams/${streamId}/end`, {}, authHeaders());
  return data;
};

export const getStreamToken = async (streamId: string) => {
  const { data } = await axios.get(`${BASE}/streams/${streamId}/token`, authHeaders());
  return data as { callId: string; streamToken: string; userName: string };
};

export interface FeedStream {
  _id: string;
  title: string;
  description?: string;
  thumbnail?: string;
  scheduledAt: string;
  isLive: boolean;
  isCompleted: boolean;
  viewers: number;
  educator: { _id: string; name: string; avatar?: string };
}

export interface Feed {
  live: FeedStream[];
  upcoming: FeedStream[];
  past: FeedStream[];
}

export const getFeed = async (): Promise<Feed> => {
  const { data } = await axios.get(`${BASE}/streams/feed`, authHeaders());
  return data;
};
