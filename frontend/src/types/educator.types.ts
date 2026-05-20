export interface Educator {
  _id: string;
  name: string;
  bio?: string;
  avatar?: string;
  cover?: string;
  followers: number;
  totalStreams: number;
  subject?: string;
  country?: string;
  verified?: boolean;
}
