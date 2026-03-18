import { type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { DesktopDownloadEntry } from "@/components/ui/DesktopDownloadModal";
import { cn } from "@/utils/cn";

type AuthShellProps = {
  title: string;
  description: string;
  cardClassName?: string;
  children: ReactNode;
};

export function AuthShell({
  title,
  description,
  cardClassName,
  children,
}: AuthShellProps) {
  return (
    <div className="auth-steppe-shell">
      <div className="auth-steppe-shell__media" aria-hidden="true">
        <img
          className="auth-steppe-shell__gif"
          src="/auth/login-steppe.gif"
          alt=""
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      </div>

      <div className="auth-steppe-shell__overlay" aria-hidden="true" />
      <div className="auth-steppe-shell__vignette" aria-hidden="true" />
      <div className="auth-steppe-shell__grain" aria-hidden="true" />

      <div className="auth-download-entry-wrap">
        <DesktopDownloadEntry />
      </div>

      <div className="auth-steppe-layout">
        <section className={cn("auth-steppe-card animate-scale-in", cardClassName)}>
          <div className="auth-steppe-card__frame" aria-hidden="true" />
          <div className="auth-steppe-card__glow" aria-hidden="true" />

          <div className="auth-steppe-card__topbar">
            <Link to="/" className="auth-steppe-back">
              <ArrowLeft className="h-4 w-4" />
              На главную
            </Link>
            <div className="auth-steppe-card__pill">Kambar</div>
          </div>

          <div className="auth-steppe-card__header">
            <p className="auth-steppe-card__eyebrow">Добро пожаловать</p>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>

          {children}
        </section>
      </div>
    </div>
  );
}
