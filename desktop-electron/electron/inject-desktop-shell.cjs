function buildShellScript(appName) {
  const safeAppName = JSON.stringify(appName);

  return `
    (() => {
      if (document.getElementById("kambar-desktop-chrome")) return;
      if (!window.kambarDesktop?.window) return;

      const style = document.createElement("style");
      style.id = "kambar-desktop-shell-style";
      style.textContent = \`
        #kambar-desktop-chrome {
          position: fixed;
          inset: 0 0 auto 0;
          height: 52px;
          z-index: 2147483644;
          pointer-events: none;
          font-family: "Noto Sans", "Manrope", system-ui, sans-serif;
        }

        #kambar-desktop-chrome .desktop-drag-layer {
          position: absolute;
          inset: 0;
          -webkit-app-region: drag;
          pointer-events: none;
        }

        #kambar-desktop-chrome .desktop-brand,
        #kambar-desktop-chrome .desktop-controls {
          position: absolute;
          top: 12px;
          display: flex;
          align-items: center;
          gap: 10px;
          pointer-events: auto;
          -webkit-app-region: no-drag;
        }

        #kambar-desktop-chrome .desktop-brand {
          left: 14px;
          padding: 8px 14px 8px 10px;
          border-radius: 18px;
          border: 1px solid rgba(255,255,255,0.08);
          background: linear-gradient(180deg, rgba(31,32,38,0.88), rgba(24,25,31,0.92));
          box-shadow: 0 14px 30px rgba(0,0,0,0.3);
          backdrop-filter: blur(18px);
        }

        #kambar-desktop-chrome .desktop-brand__logo {
          width: 26px;
          height: 26px;
          border-radius: 9px;
          object-fit: contain;
        }

        #kambar-desktop-chrome .desktop-brand__title {
          font-size: 12px;
          font-weight: 700;
          color: rgba(243,244,255,0.92);
          letter-spacing: -0.01em;
        }

        #kambar-desktop-chrome .desktop-brand__meta {
          font-size: 10px;
          line-height: 1;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: rgba(229,232,255,0.36);
          margin-bottom: 3px;
        }

        #kambar-desktop-chrome .desktop-controls {
          right: 14px;
        }

        #kambar-desktop-chrome .desktop-control {
          display: inline-flex;
          width: 38px;
          height: 38px;
          align-items: center;
          justify-content: center;
          border-radius: 14px;
          border: 1px solid rgba(255,255,255,0.08);
          background: linear-gradient(180deg, rgba(31,32,38,0.88), rgba(24,25,31,0.92));
          color: rgba(243,244,255,0.82);
          box-shadow: 0 10px 24px rgba(0,0,0,0.24);
          backdrop-filter: blur(18px);
          cursor: pointer;
          transition: transform .14s ease, background .14s ease, color .14s ease;
          -webkit-app-region: no-drag;
        }

        #kambar-desktop-chrome .desktop-control:hover {
          transform: translateY(-1px);
          background: linear-gradient(180deg, rgba(45,47,58,0.95), rgba(32,34,44,0.96));
          color: #fff;
        }

        #kambar-desktop-chrome .desktop-control--close:hover {
          background: linear-gradient(180deg, rgba(131,45,58,0.95), rgba(103,33,44,0.96));
          color: #fff;
        }

        #kambar-desktop-chrome .desktop-control svg {
          width: 16px;
          height: 16px;
          display: block;
        }
      \`;
      document.head.appendChild(style);

      const root = document.createElement("div");
      root.id = "kambar-desktop-chrome";
      root.innerHTML = \`
        <div class="desktop-drag-layer"></div>
        <div class="desktop-brand">
          <img class="desktop-brand__logo" src="/logo.png" alt="Kambar" />
          <div>
            <div class="desktop-brand__meta">Desktop</div>
            <div class="desktop-brand__title">\${${safeAppName}}</div>
          </div>
        </div>
        <div class="desktop-controls">
          <button class="desktop-control" data-action="minimize" title="Свернуть">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 12h14"/></svg>
          </button>
          <button class="desktop-control" data-action="maximize" title="Развернуть">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="5" width="14" height="14" rx="2"/></svg>
          </button>
          <button class="desktop-control desktop-control--close" data-action="close" title="Закрыть">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        </div>
      \`;

      root.querySelector('[data-action="minimize"]').addEventListener("click", () => window.kambarDesktop.window.minimize());
      root.querySelector('[data-action="maximize"]').addEventListener("click", () => window.kambarDesktop.window.maximize());
      root.querySelector('[data-action="close"]').addEventListener("click", () => window.kambarDesktop.window.close());

      document.body.appendChild(root);
    })();
  `;
}

module.exports = { buildShellScript };
