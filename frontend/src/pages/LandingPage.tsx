import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";
import {
  MessageCircle, Mic, Video, Users, Shield, Zap,
  ArrowRight, ChevronRight, Star, Menu, X,
  Hash, Volume2, AtSign, Bell
} from "lucide-react";

const FEATURES = [
  {
    icon: MessageCircle,
    title: "Мгновенный чат",
    desc: "Общайтесь в реальном времени. Текст, медиа, файлы — доставка в миллисекунды через WebSocket.",
    color: "#8996ff",
    bg: "rgba(137,150,255,0.12)",
    glow: "rgba(137,150,255,0.25)",
  },
  {
    icon: Mic,
    title: "Голосовые звонки",
    desc: "Кристально чистый голос на технологии WebRTC. Приватные звонки и голосовые каналы.",
    color: "#56e4ff",
    bg: "rgba(86,228,255,0.12)",
    glow: "rgba(86,228,255,0.25)",
  },
  {
    icon: Video,
    title: "Видеозвонки",
    desc: "Видеоконференции в HD качестве прямо в браузере — без установки приложений.",
    color: "#a78bfa",
    bg: "rgba(167,139,250,0.12)",
    glow: "rgba(167,139,250,0.25)",
  },
  {
    icon: Users,
    title: "Группы и каналы",
    desc: "Создавайте сообщества с текстовыми и голосовыми каналами. Организуйте общение удобно.",
    color: "#3ff2a4",
    bg: "rgba(63,242,164,0.12)",
    glow: "rgba(63,242,164,0.25)",
  },
  {
    icon: Shield,
    title: "Безопасность",
    desc: "JWT-авторизация, bcrypt-пароли, шифрование трафика. Ваши данные полностью защищены.",
    color: "#f3c96b",
    bg: "rgba(243,201,107,0.12)",
    glow: "rgba(243,201,107,0.25)",
  },
  {
    icon: Zap,
    title: "Высокая скорость",
    desc: "Оптимизированная SFU-архитектура с mediasoup. Минимальные задержки при любой нагрузке.",
    color: "#ff6b77",
    bg: "rgba(255,107,119,0.12)",
    glow: "rgba(255,107,119,0.25)",
  },
];

const STEPS = [
  {
    num: "01",
    title: "Создайте аккаунт",
    desc: "Быстрая регистрация за пару секунд. Только email и пароль — никаких лишних данных.",
    color: "#8996ff",
  },
  {
    num: "02",
    title: "Создайте группу",
    desc: "Создайте свой сервер с каналами или присоединитесь к существующему по ссылке.",
    color: "#56e4ff",
  },
  {
    num: "03",
    title: "Общайтесь!",
    desc: "Пишите сообщения, созванивайтесь голосом и видео, делитесь файлами — всё в одном месте.",
    color: "#a78bfa",
  },
];

const MOCKUP_CHANNELS = [
  { icon: Hash, label: "общий", active: true },
  { icon: Hash, label: "разработка", active: false },
  { icon: Hash, label: "медиа", active: false },
  { icon: Volume2, label: "Голос 1", active: false },
];

const MOCKUP_MESSAGES = [
  { name: "Алия", text: "Привет! Как дела с проектом? 👋", own: false, grad: "linear-gradient(135deg,#8996ff,#56e4ff)" },
  { name: "Мухамед", text: "Всё отлично! Уже почти готово 🚀", own: true, grad: "linear-gradient(135deg,#a78bfa,#f3c96b)" },
  { name: "Даурен", text: "Ребята, созвонимся в голосовом? 🎙️", own: false, grad: "linear-gradient(135deg,#3ff2a4,#56e4ff)" },
  { name: "Алия", text: "Да, через 5 минут буду 👌", own: false, grad: "linear-gradient(135deg,#8996ff,#56e4ff)" },
];

export function LandingPage() {
  const { isAuthenticated } = useAuthStore();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Allow page scrolling while landing is mounted
  useEffect(() => {
    document.documentElement.style.overflow = "auto";
    document.body.style.overflow = "auto";
    return () => {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    };
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleOpenApp = () => navigate(isAuthenticated ? "/app" : "/login");

  return (
    <div className="lp-root">
      {/* ─── HEADER ─── */}
      <header className={`lp-header${scrolled ? " lp-header--scrolled" : ""}`}>
        <div className="lp-container lp-header__inner">
          <Link to="/" className="lp-brand">
            <div className="lp-brand__logo">
              <img
                src="/logo.png"
                alt="Kambar"
                className="h-full w-full object-contain"
                onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
              />
              <span className="lp-brand__letter">K</span>
            </div>
            <span className="lp-brand__name">Kambar</span>
          </Link>

          <nav className="lp-nav">
            <a href="#features" className="lp-nav__link">Возможности</a>
            <a href="#how-it-works" className="lp-nav__link">Как это работает</a>
          </nav>

          <div className="lp-header__actions">
            {isAuthenticated ? (
              <button onClick={() => navigate("/app")} className="lp-btn lp-btn--primary">
                Открыть приложение <ArrowRight size={15} />
              </button>
            ) : (
              <>
                <Link to="/login" className="lp-btn lp-btn--ghost">Войти</Link>
                <Link to="/register" className="lp-btn lp-btn--primary">
                  Начать бесплатно
                </Link>
              </>
            )}
          </div>

          <button
            className="lp-menu-toggle"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Меню"
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {menuOpen && (
          <div className="lp-mobile-menu">
            <a href="#features" className="lp-mobile-menu__link" onClick={() => setMenuOpen(false)}>Возможности</a>
            <a href="#how-it-works" className="lp-mobile-menu__link" onClick={() => setMenuOpen(false)}>Как это работает</a>
            <div className="lp-mobile-menu__divider" />
            <Link to="/login" className="lp-mobile-menu__link" onClick={() => setMenuOpen(false)}>Войти</Link>
            <Link to="/register" className="lp-btn lp-btn--primary lp-btn--full" onClick={() => setMenuOpen(false)}>
              Начать бесплатно
            </Link>
          </div>
        )}
      </header>

      {/* ─── HERO ─── */}
      <section className="lp-hero">
        <div className="lp-hero__orb lp-hero__orb--1" />
        <div className="lp-hero__orb lp-hero__orb--2" />
        <div className="lp-hero__orb lp-hero__orb--3" />
        <div className="lp-hero__grid" />

        <div className="lp-container lp-hero__content">
          <div className="lp-hero__badge">
            <Star size={11} strokeWidth={2.5} />
            Новое коммуникационное пространство
          </div>

          <h1 className="lp-hero__h1">
            Общайтесь без
            <br />
            <span className="lp-gradient-text">ограничений</span>
          </h1>

          <p className="lp-hero__subtitle">
            Kambar — платформа для мгновенного общения. Голос, видео, текст и файлы.
            <br className="hidden-xs" />
            Всё что нужно для работы и личного общения — в одном месте.
          </p>

          <div className="lp-hero__actions">
            <button onClick={handleOpenApp} className="lp-btn lp-btn--hero">
              {isAuthenticated ? "Открыть приложение" : "Начать бесплатно"}
              <ArrowRight size={18} />
            </button>
            <a href="#features" className="lp-btn lp-btn--outline lp-btn--outline-hero">
              Узнать больше
              <ChevronRight size={16} />
            </a>
          </div>

          <div className="lp-hero__badges-row">
            <span className="lp-hero__tag"><Mic size={12} /> Голос в WebRTC</span>
            <span className="lp-hero__tag"><Video size={12} /> HD видео</span>
            <span className="lp-hero__tag"><Shield size={12} /> Шифрование</span>
            <span className="lp-hero__tag"><Zap size={12} /> Мгновенно</span>
          </div>
        </div>

        {/* App mockup */}
        <div className="lp-container lp-hero__mockup-wrap">
          <div className="lp-mockup">
            {/* Window chrome */}
            <div className="lp-mockup__chrome">
              <span className="lp-mockup__dot" style={{ background: "#ff5f57" }} />
              <span className="lp-mockup__dot" style={{ background: "#ffbd2e" }} />
              <span className="lp-mockup__dot" style={{ background: "#28c840" }} />
              <span className="lp-mockup__chrome-title">Kambar</span>
            </div>

            <div className="lp-mockup__body">
              {/* Sidebar */}
              <div className="lp-mockup__sidebar">
                <div className="lp-mockup__server-name">
                  <Users size={13} />
                  Команда Kambar
                </div>
                <div className="lp-mockup__section-label">Текстовые каналы</div>
                {MOCKUP_CHANNELS.slice(0, 3).map((ch) => (
                  <div key={ch.label} className={`lp-mockup__channel${ch.active ? " lp-mockup__channel--active" : ""}`}>
                    <ch.icon size={13} className="shrink-0" />
                    {ch.label}
                  </div>
                ))}
                <div className="lp-mockup__section-label" style={{ marginTop: 10 }}>Голосовые каналы</div>
                <div className="lp-mockup__channel lp-mockup__channel--voice">
                  <Volume2 size={13} className="shrink-0" />
                  Голос 1
                  <span className="lp-mockup__online-dot" />
                </div>
              </div>

              {/* Chat */}
              <div className="lp-mockup__chat">
                <div className="lp-mockup__chat-header">
                  <Hash size={14} />
                  <span>общий</span>
                </div>
                <div className="lp-mockup__msgs">
                  {MOCKUP_MESSAGES.map((m, i) => (
                    <div key={i} className="lp-mockup__msg">
                      <div className="lp-mockup__avatar" style={{ background: m.grad }}>{m.name[0]}</div>
                      <div className="lp-mockup__msg-body">
                        <span className="lp-mockup__msg-name" style={{ color: m.own ? "#f3c96b" : "#8996ff" }}>
                          {m.name}
                        </span>
                        <div className="lp-mockup__msg-text">{m.text}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="lp-mockup__input">
                  <AtSign size={13} />
                  <span>Написать в #общий…</span>
                  <Bell size={13} style={{ marginLeft: "auto", opacity: 0.4 }} />
                </div>
              </div>
            </div>

            {/* Glow overlay */}
            <div className="lp-mockup__glow" />
          </div>
        </div>
      </section>

      {/* ─── FEATURES ─── */}
      <section id="features" className="lp-section">
        <div className="lp-container">
          <div className="lp-section__head">
            <div className="lp-section__badge">Возможности</div>
            <h2 className="lp-section__h2">
              Всё для общения
              <br />
              <span className="lp-gradient-text">в одном месте</span>
            </h2>
            <p className="lp-section__subtitle">
              Мощный инструментарий для командной работы и личного общения — без компромиссов
            </p>
          </div>

          <div className="lp-features-grid">
            {FEATURES.map((f, i) => (
              <div
                key={i}
                className="lp-feature-card"
                style={{ "--fc": f.color, "--fb": f.bg, "--fg": f.glow } as React.CSSProperties}
              >
                <div className="lp-feature-card__icon">
                  <f.icon size={22} />
                </div>
                <h3 className="lp-feature-card__title">{f.title}</h3>
                <p className="lp-feature-card__desc">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── HOW IT WORKS ─── */}
      <section id="how-it-works" className="lp-section lp-section--alt">
        <div className="lp-container">
          <div className="lp-section__head">
            <div className="lp-section__badge">Как это работает</div>
            <h2 className="lp-section__h2">
              Начать просто
              <br />
              <span className="lp-gradient-text">за 3 шага</span>
            </h2>
          </div>

          <div className="lp-steps">
            {STEPS.map((s, i) => (
              <div key={i} className="lp-step" style={{ "--sc": s.color } as React.CSSProperties}>
                {i < STEPS.length - 1 && <div className="lp-step__line" />}
                <div className="lp-step__num">{s.num}</div>
                <h3 className="lp-step__title">{s.title}</h3>
                <p className="lp-step__desc">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── CTA ─── */}
      <section className="lp-cta">
        <div className="lp-cta__orb lp-cta__orb--1" />
        <div className="lp-cta__orb lp-cta__orb--2" />
        <div className="lp-container lp-cta__body">
          <h2 className="lp-cta__h2">Готовы начать?</h2>
          <p className="lp-cta__subtitle">
            Создайте аккаунт бесплатно и начните общаться прямо сейчас
          </p>
          <div className="lp-cta__actions">
            <button onClick={handleOpenApp} className="lp-btn lp-btn--hero">
              {isAuthenticated ? "Открыть приложение" : "Зарегистрироваться бесплатно"}
              <ArrowRight size={18} />
            </button>
            {!isAuthenticated && (
              <Link to="/login" className="lp-btn lp-btn--outline lp-btn--outline-hero">
                Уже есть аккаунт?&nbsp;<span style={{ color: "#8996ff" }}>Войти</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* ─── FOOTER ─── */}
      <footer className="lp-footer">
        <div className="lp-container lp-footer__inner">
          <div className="lp-footer__brand">
            <Link to="/" className="lp-brand">
              <div className="lp-brand__logo lp-brand__logo--sm">
                <img
                  src="/logo.png"
                  alt="Kambar"
                  className="h-full w-full object-contain"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                />
                <span className="lp-brand__letter">K</span>
              </div>
              <span className="lp-brand__name">Kambar</span>
            </Link>
            <p className="lp-footer__tagline">Платформа для мгновенного общения</p>
          </div>

          <div className="lp-footer__links">
            <div className="lp-footer__col">
              <h4>Продукт</h4>
              <a href="#features">Возможности</a>
              <a href="#how-it-works">Как работает</a>
            </div>
            <div className="lp-footer__col">
              <h4>Аккаунт</h4>
              <Link to="/login">Войти</Link>
              <Link to="/register">Регистрация</Link>
            </div>
          </div>
        </div>

        <div className="lp-container lp-footer__bottom">
          <span>© {new Date().getFullYear()} Kambar. Все права защищены.</span>
        </div>
      </footer>
    </div>
  );
}
