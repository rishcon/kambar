import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, AlertCircle, UserX, ArrowLeft } from "lucide-react";
import { authApi } from "@/api/auth";
import { useAuthStore } from "@/store/authStore";
import { getApiError } from "@/api/client";
import { DesktopDownloadEntry } from "@/components/ui/DesktopDownloadModal";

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

  return (
    <div className="auth-kambar-shell auth-kambar-shell--simple">
      <div className="auth-kambar-shell__orb auth-kambar-shell__orb--left" />
      <div className="auth-kambar-shell__orb auth-kambar-shell__orb--right" />
      <div className="auth-kambar-shell__grid" />
      <div className="auth-download-entry-wrap">
        <DesktopDownloadEntry />
      </div>

      <div className="auth-kambar-simple-card animate-scale-in">
        <Link
          to="/"
          className="flex items-center gap-1.5 text-sm text-white/40 hover:text-white/80 transition-colors mb-4 w-fit"
        >
          <ArrowLeft className="h-4 w-4" />
          На главную
        </Link>

        <div className="auth-kambar-simple-brand">
          <div className="auth-kambar-brand__logo auth-kambar-brand__logo--small">
            <img
              src="/logo.png"
              alt="Kambar"
              className="h-7 w-7 object-contain"
              onError={(e) => {
                e.currentTarget.style.display = "none";
                (e.currentTarget.parentElement as HTMLElement).innerHTML = '<span style="font-size:20px;font-weight:900;color:#fff">K</span>';
              }}
            />
          </div>
        </div>

        <div className="auth-kambar-card__header auth-kambar-card__header--centered">
          <h2>С возвращением</h2>
          <p>Введите данные аккаунта, чтобы продолжить.</p>
        </div>

        <form onSubmit={handleSubmit} className="auth-kambar-form">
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
              {error.includes("не найден") || error.includes("Неверный") ? (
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

          <p className="auth-kambar-switch auth-kambar-switch--centered">
            Нет аккаунта? <Link to="/register">Зарегистрироваться</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
