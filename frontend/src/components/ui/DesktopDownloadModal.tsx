import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Download, MonitorDown, Apple, TerminalSquare, Lock, X } from "lucide-react";

function isDesktopShell() {
  return typeof window !== "undefined" && Boolean((window as Window & { kambarDesktop?: unknown }).kambarDesktop);
}

const WINDOWS_DOWNLOAD_URL = "/downloads/Kambar-Windows.zip";

export function DesktopDownloadEntry({ variant = "auth" }: { variant?: "auth" | "groupbar" | "panel" }) {
  const [open, setOpen] = useState(false);
  const hiddenInDesktop = useMemo(() => isDesktopShell(), []);

  if (hiddenInDesktop) return null;

  return (
    <>
      {variant === "auth" ? (
        <button type="button" onClick={() => setOpen(true)} className="auth-download-entry">
          <Download className="h-4 w-4" />
          <span>Скачать приложение</span>
        </button>
      ) : variant === "groupbar" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group-icon"
          title="Скачать приложение"
          style={{
            background: "rgba(123, 138, 255, 0.08)",
            color: "#aeb7ff",
            border: "1px solid rgba(174, 183, 255, 0.14)",
          }}
        >
          <Download className="w-5 h-5" />
        </button>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="btn-icon" title="Скачать приложение">
          <Download className="h-4 w-4" />
        </button>
      )}

      {open && <DesktopDownloadModal onClose={() => setOpen(false)} />}
    </>
  );
}

function DesktopDownloadModal({ onClose }: { onClose: () => void }) {
  return createPortal(
    <div className="modal-backdrop modal-backdrop--app" onClick={onClose}>
      <div className="modal-box modal-box-md animate-scale-in auth-download-modal" onClick={(event) => event.stopPropagation()}>
        <div className="auth-download-modal__header">
          <div>
            <p className="auth-download-modal__eyebrow">Desktop</p>
            <h3 className="auth-download-modal__title">Скачать Kambar</h3>
            <p className="auth-download-modal__text">
              Выберите платформу. Сейчас готова Windows-версия, а macOS и Linux добавим позже.
            </p>
          </div>
          <button type="button" onClick={onClose} className="btn-icon" title="Закрыть">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="auth-download-platforms">
          <a href={WINDOWS_DOWNLOAD_URL} className="auth-download-platform auth-download-platform--available">
            <div className="auth-download-platform__icon">
              <MonitorDown className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="auth-download-platform__name">Windows</p>
              <p className="auth-download-platform__meta">Доступно сейчас</p>
            </div>
            <span className="auth-download-platform__action">Скачать</span>
          </a>

          <button type="button" className="auth-download-platform auth-download-platform--disabled" disabled>
            <div className="auth-download-platform__icon">
              <Apple className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="auth-download-platform__name">macOS</p>
              <p className="auth-download-platform__meta">Скоро будет доступно</p>
            </div>
            <span className="auth-download-platform__lock">
              <Lock className="h-3.5 w-3.5" />
            </span>
          </button>

          <button type="button" className="auth-download-platform auth-download-platform--disabled" disabled>
            <div className="auth-download-platform__icon">
              <TerminalSquare className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="auth-download-platform__name">Linux</p>
              <p className="auth-download-platform__meta">Скоро будет доступно</p>
            </div>
            <span className="auth-download-platform__lock">
              <Lock className="h-3.5 w-3.5" />
            </span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
