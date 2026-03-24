import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, AlertCircle, Mail, Lock, User, AtSign, X } from "lucide-react";
import { authApi } from "@/api/auth";
import { useAuthStore } from "@/store/authStore";
import { getApiError } from "@/api/client";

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
          {/* Close / back to login */}
          <Link to="/login" className="af-card__close" title="Назад" aria-label="Назад ко входу">
            <X className="h-4 w-4" />
          </Link>

          <h2 className="af-card__title">Регистрация</h2>

          <form onSubmit={handleSubmit} className="af-form">
            {/* Username + Nickname row */}
            <div className="af-form-grid">
              <div className="af-input-wrap">
                <input
                  className="af-input"
                  placeholder="Логин"
                  value={form.username}
                  onChange={update("username")}
                  autoFocus
                  autoComplete="username"
                />
                <User className="af-input-icon" />
              </div>

              <div className="af-input-wrap">
                <input
                  className="af-input"
                  placeholder="Имя"
                  value={form.nickname}
                  onChange={update("nickname")}
                  autoComplete="name"
                />
                <AtSign className="af-input-icon" />
              </div>
            </div>

            {/* Email */}
            <div className="af-input-wrap">
              <input
                type="email"
                className="af-input"
                placeholder="Email"
                value={form.email}
                onChange={update("email")}
                autoComplete="email"
              />
              <Mail className="af-input-icon" />
            </div>

            {/* Password */}
            <div className="af-input-wrap">
              <input
                type={showPw ? "text" : "password"}
                className="af-input"
                placeholder="Пароль (мин. 8 символов)"
                value={form.password}
                onChange={update("password")}
                autoComplete="new-password"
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

            {error && (
              <div className="af-error">
                <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" disabled={!valid || loading} className="af-submit">
              {loading ? "Создаём аккаунт..." : "Зарегистрироваться"}
            </button>

            <p className="af-switch">
              Уже есть аккаунт? <Link to="/login">Войти</Link>
            </p>
          </form>
        </section>
      </div>
    </div>
  );
}
