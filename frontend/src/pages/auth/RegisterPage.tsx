import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, AlertCircle } from "lucide-react";
import { authApi } from "@/api/auth";
import { useAuthStore } from "@/store/authStore";
import { getApiError } from "@/api/client";
import { DesktopDownloadEntry } from "@/components/ui/DesktopDownloadModal";

export function RegisterPage() {
  const navigate = useNavigate();
  const { setTokens } = useAuthStore();
  const [form, setForm] = useState({ username: "", nickname: "", email: "", password: "" });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const update = (f: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((p) => ({ ...p, [f]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await authApi.register(form);
      const tokens = await authApi.login(form.email, form.password);
      setTokens(tokens.access_token, tokens.refresh_token);
      navigate("/app");
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const valid =
    form.username.length >= 3 &&
    form.nickname.length >= 1 &&
    form.email.includes("@") &&
    form.password.length >= 8;

  return (
    <div className="auth-kambar-shell auth-kambar-shell--simple">
      <div className="auth-kambar-shell__orb auth-kambar-shell__orb--left" />
      <div className="auth-kambar-shell__orb auth-kambar-shell__orb--right" />
      <div className="auth-kambar-shell__grid" />
      <div className="auth-download-entry-wrap">
        <DesktopDownloadEntry />
      </div>

      <div className="auth-kambar-simple-card auth-kambar-simple-card--wide animate-scale-in">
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
          <h2>Создать аккаунт</h2>
          <p>Заполните несколько полей и начните общение.</p>
        </div>

        <form onSubmit={handleSubmit} className="auth-kambar-form">
          <div className="auth-kambar-form-grid">
            <div className="auth-kambar-field">
              <label>Логин</label>
              <input className="auth-kambar-input" placeholder="username" value={form.username} onChange={update("username")} autoFocus />
            </div>

            <div className="auth-kambar-field">
              <label>Имя</label>
              <input className="auth-kambar-input" placeholder="Как вас звать?" value={form.nickname} onChange={update("nickname")} />
            </div>
          </div>

          <div className="auth-kambar-field">
            <label>Email</label>
            <input type="email" className="auth-kambar-input" placeholder="you@example.com" value={form.email} onChange={update("email")} />
          </div>

          <div className="auth-kambar-field">
            <label>Пароль</label>
            <div className="auth-kambar-password-wrap">
              <input
                type={showPw ? "text" : "password"}
                className="auth-kambar-input auth-kambar-input--password"
                placeholder="Минимум 8 символов"
                value={form.password}
                onChange={update("password")}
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
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <p>{error}</p>
            </div>
          )}

          <button type="submit" disabled={!valid || loading} className="auth-kambar-submit">
            {loading ? "Создаем аккаунт..." : "Продолжить"}
          </button>

          <p className="auth-kambar-switch auth-kambar-switch--centered">
            Уже есть аккаунт? <Link to="/login">Войти</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
