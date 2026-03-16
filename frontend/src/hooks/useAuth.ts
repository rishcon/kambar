import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuthStore } from "@/store/authStore";
import { authApi } from "@/api/auth";
import { usersApi } from "@/api/users";
import { getApiError } from "@/api/client";

export function useAuth() {
  const { setAuth, setUser, logout: storeLogout, user, isAuthenticated } = useAuthStore();
  const navigate = useNavigate();

  const login = useCallback(async (email: string, password: string) => {
    const tokens = await authApi.login(email, password);
    localStorage.setItem("access_token", tokens.access_token);
    localStorage.setItem("refresh_token", tokens.refresh_token);
    const profile = await usersApi.getMe();
    setAuth(profile, tokens.access_token, tokens.refresh_token);
    navigate("/app");
  }, [setAuth, navigate]);

  const register = useCallback(async (data: {
    username: string;
    email: string;
    nickname: string;
    password: string;
  }) => {
    await authApi.register(data);
    await login(data.email, data.password);
  }, [login]);

  const logout = useCallback(async () => {
    try {
      const rt = localStorage.getItem("refresh_token");
      if (rt) await authApi.logout(rt);
    } catch {}
    storeLogout();
    navigate("/login");
  }, [storeLogout, navigate]);

  const loadMe = useCallback(async () => {
    try {
      const profile = await usersApi.getMe();
      setUser(profile);
    } catch {}
  }, [setUser]);

  return { user, isAuthenticated, login, register, logout, loadMe };
}
