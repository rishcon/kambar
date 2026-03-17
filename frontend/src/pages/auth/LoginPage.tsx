import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, AlertCircle, UserX } from "lucide-react";
import { authApi } from "@/api/auth";
import { useAuthStore } from "@/store/authStore";
import { getApiError } from "@/api/client";
import { AuthShell } from "@/components/auth/AuthShell";

export function LoginPage() {
  const navigate = useNavigate();
  const { setTokens } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await authApi.login(email, password);
      setTokens(data.access_token, data.refresh_token);
      navigate("/app");
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const canSubmit = email.trim() && password.length >= 1;
  const looksLikeCredentialError =
    error.toLowerCase().includes("не найден") || error.toLowerCase().includes("неверный");

  return (
    <AuthShell
      title="С возвращением"
      description="Введите данные аккаунта, чтобы продолжить общение и быстро вернуться в свои комнаты."
    >
      <form onSubmit={handleSubmit} className="auth-steppe-form">
        <div className="auth-kambar-field">
          <label>Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="auth-kambar-input"
            placeholder="you@example.com"
            autoComplete="email"
            autoFocus
          />
        </div>

        <div className="auth-kambar-field">
          <label>Пароль</label>
          <div className="auth-kambar-password-wrap">
            <input
              type={showPw ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="auth-kambar-input auth-kambar-input--password"
              placeholder="Введите пароль"
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              className="auth-kambar-password-toggle"
              title={showPw ? "Скрыть пароль" : "Показать пароль"}
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {error && (
          <div className="auth-kambar-error">
            {looksLikeCredentialError ? (
              <UserX className="mt-0.5 h-4 w-4 flex-shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
            )}
            <p>{error}</p>
          </div>
        )}

        <button type="submit" disabled={!canSubmit || loading} className="auth-kambar-submit">
          {loading ? "Входим..." : "Войти"}
        </button>

        <p className="auth-kambar-switch">
          Нет аккаунта? <Link to="/register">Зарегистрироваться</Link>
        </p>
      </form>
    </AuthShell>
  );
}
