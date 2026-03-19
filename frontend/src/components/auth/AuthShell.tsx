import { type ReactNode } from "react";
import { ArrowLeft, MessageSquare, Mic, Users, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import { DesktopDownloadEntry } from "@/components/ui/DesktopDownloadModal";
import { cn } from "@/utils/cn";

type AuthShellProps = {
  title: string;
  description: string;
  cardClassName?: string;
  children: ReactNode;
};

const FEATURES = [
  { icon: Mic,            label: "Голосовые комнаты"      },
  { icon: MessageSquare,  label: "Личные сообщения"        },
  { icon: Users,          label: "Группы и сообщества"     },
  { icon: Zap,            label: "Быстро и надёжно"        },
] as const;

export function AuthShell({ title, description, cardClassName, children }: AuthShellProps) {
  return (
    <div className="auth-shell">
      {/* ── Download badge ── */}
      <div className="auth-download-entry-wrap">
        <DesktopDownloadEntry />
      </div>

      <div className="auth-shell__frame">
        {/* ════════════ LEFT: Brand panel ════════════ */}
        <div className="auth-shell__brand">
          {/* Background GIF */}
          <div className="auth-shell__brand-media" aria-hidden="true">
            <img
              className="auth-shell__brand-gif"
              src="/auth/login-steppe.gif"
              alt=""
              onError={(e) => { e.currentTarget.style.display = "none"; }}
            />
          </div>
          <div className="auth-shell__brand-overlay" aria-hidden="true" />

          <div className="auth-shell__brand-content">
            {/* Back link */}
            <Link to="/" className="auth-steppe-back">
              <ArrowLeft className="h-4 w-4" />
              На главную
            </Link>

            {/* Big title + features */}
            <div className="auth-shell__brand-center">
              <p className="auth-shell__brand-eyebrow">Добро пожаловать в</p>
              <h1 className="auth-shell__brand-title">Kambar</h1>
              <p className="auth-shell__brand-sub">
                Голосовые комнаты, личные сообщения и группы —<br />всё в одном пространстве.
              </p>
              <div className="auth-shell__features">
                {FEATURES.map(({ icon: Icon, label }) => (
                  <div key={label} className="auth-shell__feature">
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ════════════ RIGHT: Form panel ════════════ */}
        <div className="auth-shell__form-side">
          <section className={cn("auth-shell__card animate-scale-in", cardClassName)}>
            <div className="auth-shell__card-glow" aria-hidden="true" />

            <div className="auth-steppe-card__header">
              <p className="auth-steppe-card__eyebrow">Kambar</p>
              <h2>{title}</h2>
              <p>{description}</p>
            </div>

            {children}
          </section>
        </div>
      </div>
    </div>
  );
}
