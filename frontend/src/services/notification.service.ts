import axios from 'axios';
import { getAccessToken } from './auth.service';

const API_URL = 'http://localhost:5000/notifications';

const getAuthHeader = () => ({
  headers: {
    Authorization: `Bearer ${getAccessToken()}`,
  },
});

export const subscribeToEducator = async (educatorId: string) => {
  const response = await axios.post(`${API_URL}/subscribe/${educatorId}`, {}, getAuthHeader());
  return response.data;
};

export const unsubscribeFromEducator = async (educatorId: string) => {
  const response = await axios.delete(`${API_URL}/unsubscribe/${educatorId}`, getAuthHeader());
  return response.data;
};

export const getSubscribedEducators = async () => {
  const response = await axios.get(`${API_URL}/educators`, getAuthHeader());
  return response.data;
};

export const createNotificationStream = (): EventSource => {
  const token = getAccessToken();
  return new EventSource(`${API_URL}?token=${token}`);
};

export interface StoredNotification {
  _id: string;
  type: 'stream-started' | 'stream-scheduled';
  title: string;
  message: string;
  read: boolean;
  educator: { _id: string; name: string; avatar?: string };
  stream?: string;
  createdAt: string;
}

export const listNotifications = async (): Promise<StoredNotification[]> => {
  const response = await axios.get(`${API_URL}/list`, getAuthHeader());
  return response.data;
};

export const markAllNotificationsRead = async () => {
  const response = await axios.post(`${API_URL}/read-all`, {}, getAuthHeader());
  return response.data;
};
