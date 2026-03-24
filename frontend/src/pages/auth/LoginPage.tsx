import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, UserX, Mail, Lock, EyeOff, Eye, X } from "lucide-react";
import { authApi } from "@/api/auth";
import { useAuthStore } from "@/store/authStore";
import { getApiError } from "@/api/client";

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
    <div className="af-root">
      {/* Animated background */}
      <div className="af-bg" aria-hidden="true">
        <img
          className="af-bg__img"
          src="/auth/login-steppe.gif"
          alt=""
          onError={(e) => { e.currentTarget.style.display = "none"; }}
        />
        <div className="af-bg__overlay" />
      </div>

      {/* Logo top-left */}
      <Link to="/" className="af-logo">
        <div className="af-logo__icon">
          <span className="af-logo__letter">K</span>
        </div>
        <span className="af-logo__name">Kambar</span>
      </Link>

      {/* Centered card */}
      <div className="af-center">
        <section className="af-card animate-scale-in">
          {/* Close / back to landing */}
          <Link to="/" className="af-card__close" title="На главную" aria-label="На главную">
            <X className="h-4 w-4" />
          </Link>

          <h2 className="af-card__title">Вход</h2>

          <form onSubmit={handleSubmit} className="af-form">
            {/* Email */}
            <div className="af-input-wrap">
              <input
                type="email"
                className="af-input"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                autoFocus
              />
              <Mail className="af-input-icon" />
            </div>

            {/* Password */}
            <div className="af-input-wrap">
              <input
                type={showPw ? "text" : "password"}
                className="af-input"
                placeholder="Пароль"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="af-pw-toggle"
                title={showPw ? "Скрыть пароль" : "Показать пароль"}
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              </button>
            </div>

            {/* Remember me + Forgot password row */}
            <div className="af-login-row">
              <label className="af-remember">
                <input type="checkbox" className="af-remember__check" defaultChecked />
                <span>Запомнить меня</span>
              </label>
              <span className="af-forgot">Забыли пароль?</span>
            </div>

            {error && (
              <div className="af-error">
                {looksLikeCredentialError ? (
                  <UserX className="h-4 w-4 flex-shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                )}
                <span>{error}</span>
              </div>
            )}

            <button type="submit" disabled={!canSubmit || loading} className="af-submit">
              {loading ? "Входим..." : "Войти"}
            </button>

            <p className="af-switch">
              Нет аккаунта? <Link to="/register">Зарегистрироваться</Link>
            </p>
          </form>
        </section>
      </div>
    </div>
  );
}
