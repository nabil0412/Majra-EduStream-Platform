export interface User {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'educator';
  avatar?: string;
  interests?: string[];
  followedEducators?: ({ _id: string; name: string } | string)[];
  notificationPreferences?: {
    emailNotifications: boolean;
    streamStarted: boolean;
    streamScheduled: boolean;
  };
}

export interface AuthResponse {
  message: string;
  user: User;
  accessToken: string;
  refreshToken: string;
  streamUserId?: string;
  streamToken?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface StudentRegisterData {
  name: string;
  email: string;
  password: string;
  interests?: string[];
  avatar?: string;
}
