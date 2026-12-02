import axios from 'axios';

export const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_WEATHER_API_URL || 'https://localhost:7008/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for logging or auth
apiClient.interceptors.request.use((config) => {
  return config;
});

// Response interceptor for generic error handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // The Analyst handles generation failures inline and offers a retry.
    if (error.config?.url !== '/AiSummary') {
      console.error('API Error:', error?.response?.data || error.message);
    }
    return Promise.reject(error);
  }
);
