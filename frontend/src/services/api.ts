// Single place for the backend address.
// Production: the site and the API share one CloudFront domain, so requests go to
// the relative path /api and CloudFront forwards them to the load balancer.
// Local dev: Vite proxies /api to http://localhost:5000 (see vite.config.ts).
// Set VITE_API_URL only to point the build at a different backend. An empty value
// counts as unset, so a blank VITE_API_URL= line in .env cannot break the API calls.
export const API_BASE = (import.meta.env.VITE_API_URL?.trim() || '/api').replace(/\/+$/, '');

export const authHeader = (): Record<string, string> => {
  const token = localStorage.getItem('accessToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
};
