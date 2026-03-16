import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

const API_URL = import.meta.env.VITE_API_URL ?? "";

export const apiClient = axios.create({
  baseURL: `${API_URL}/api/v1`,
  headers: { "Content-Type": "application/json" },
  withCredentials: true,
});

// Attach access token to every request
apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem("access_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auto-refresh on 401
let isRefreshing = false;
let failedQueue: Array<{ resolve: (v: string) => void; reject: (e: unknown) => void }> = [];

const processQueue = (error: unknown, token: string | null) => {
  failedQueue.forEach((p) => {
    if (error) p.reject(error);
    else p.resolve(token!);
  });
  failedQueue = [];
};

apiClient.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return apiClient(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = localStorage.getItem("refresh_token");
      if (!refreshToken) {
        localStorage.clear();
        window.location.href = "/login";
        return Promise.reject(error);
      }

      try {
        const response = await axios.post(`${API_URL}/api/v1/auth/refresh`, {
          refresh_token: refreshToken,
        });
        const { access_token, refresh_token: new_refresh } = response.data;
        localStorage.setItem("access_token", access_token);
        localStorage.setItem("refresh_token", new_refresh);
        // Sync new tokens into Zustand store so WS reconnects with fresh token
        const { useAuthStore } = await import("@/store/authStore");
        useAuthStore.getState().setTokens(access_token, new_refresh);
        processQueue(null, access_token);
        originalRequest.headers.Authorization = `Bearer ${access_token}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        localStorage.clear();
        const { useAuthStore } = await import("@/store/authStore");
        useAuthStore.getState().logout();
        window.location.href = "/login";
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

const ERROR_MAP: Record<string, string> = {
  "Invalid email or password": "Неверный email или пароль",
  "Account is disabled": "Аккаунт заблокирован",
  "Email already registered": "Этот email уже зарегистрирован",
  "Username already taken": "Это имя пользователя уже занято",
  "User not found": "Пользователь не найден",
  "Token expired": "Сессия истекла, войдите снова",
  "Not authenticated": "Необходима авторизация",
  "Too many requests": "Слишком много попыток, подождите немного",
};

export function getApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const d = error.response?.data?.detail;
    const raw =
      typeof d === "string" ? d
      : Array.isArray(d) && d.length > 0 ? (d[0]?.msg ?? String(d))
      : d && typeof d === "object" && "msg" in d ? String((d as { msg: unknown }).msg)
      : error.message || "Неизвестная ошибка";
    return ERROR_MAP[raw] ?? raw;
  }
  return "Неизвестная ошибка";
}
