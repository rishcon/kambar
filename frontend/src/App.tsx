import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Menu } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import { groupsApi } from "@/api/groups";
import { usersApi } from "@/api/users";
import { messagesApi } from "@/api/messages";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useCallEvents } from "@/hooks/useCall";
import { useGroupCallEvents } from "@/hooks/useGroupCall";
import { GroupBar } from "@/components/layout/GroupBar";
import { ChannelPanel } from "@/components/layout/ChannelPanel";
import { ChatPage } from "@/pages/ChatPage";
import { LoginPage } from "@/pages/auth/LoginPage";
import { RegisterPage } from "@/pages/auth/RegisterPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { GlobalIncomingCallNotice } from "@/components/call/GlobalIncomingCallNotice";
import { LandingPage } from "@/pages/LandingPage";
import { UserProfilePopover } from "@/components/user/UserProfilePopover";
import { UserProfilePanel } from "@/components/user/UserProfilePanel";

function ProtectedLayout() {
  const { setUser } = useAuthStore();
  const {
    setGroups,
    setUnreadCounts,
    mobileSidebarOpen,
    setMobileSidebarOpen,
    activeRoomId,
    desktopPanelOpen,
    setDesktopPanelOpen,
  } = useChatStore();

  useWebSocket();
  useCallEvents();
  useGroupCallEvents();

  useEffect(() => {
    usersApi.getMe().then(setUser).catch(() => {});
    groupsApi.getMyGroups().then(setGroups).catch(() => {});
    messagesApi.getUnreadCounts().then(setUnreadCounts).catch(() => {});
  }, [setUser, setGroups, setUnreadCounts]);

  useEffect(() => {
    if (activeRoomId && mobileSidebarOpen) setMobileSidebarOpen(false);
  }, [activeRoomId, mobileSidebarOpen, setMobileSidebarOpen]);

  return (
    <>
      <GlobalIncomingCallNotice />
      <UserProfilePopover />
      <UserProfilePanel />

      <div className="app-shell app-shell--steppe">
        <div className="app-frame app-frame--steppe">
          <div className="app-shell__ambient" aria-hidden="true">
            {/* Stars */}
            <span className="app-shell__starfield app-shell__starfield--sm" />
            <span className="app-shell__starfield app-shell__starfield--md" />
            <span className="app-shell__starfield app-shell__starfield--lg" />
            {/* Moon */}
            <span className="app-shell__moon" />
            {/* Milky Way band */}
            <span className="app-shell__milkyway" />
            {/* Aurora */}
            <span className="app-shell__aurora" />
            {/* Meteors */}
            <span className="app-shell__meteor app-shell__meteor--1" />
            <span className="app-shell__meteor app-shell__meteor--2" />
            <span className="app-shell__meteor app-shell__meteor--3" />
            {/* Existing ambient */}
            <span className="app-shell__skyglow" />
            <span className="app-shell__horizon" />
            <span className="app-shell__ornament app-shell__ornament--left" />
            <span className="app-shell__ornament app-shell__ornament--right" />
            <span className="app-shell__texture" />
          </div>
          <div className="app-shell__overlay" aria-hidden="true" />
          <div className="app-shell__vignette" aria-hidden="true" />
          
          <div className="hidden md:flex flex-shrink-0">
            <GroupBar />
          </div>

          {desktopPanelOpen && (
            <>
              <div className="ref-desktop-panel-backdrop hidden md:block" onClick={() => setDesktopPanelOpen(false)} />
              <div className="ref-desktop-panel hidden md:flex">
                <ChannelPanel />
              </div>
            </>
          )}

          {mobileSidebarOpen && (
            <div className="fixed inset-0 z-40 flex md:hidden">
              <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileSidebarOpen(false)} />
              <div className="relative z-50 flex h-full max-w-[92vw] animate-slide-in-left">
                <GroupBar />
                <ChannelPanel />
              </div>
            </div>
          )}

          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <div className="mobile-topbar md:hidden">
              <button
                onClick={() => setMobileSidebarOpen(true)}
                className="mobile-topbar__menu"
                title="Открыть меню"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <p className="mobile-topbar__eyebrow">Kambar</p>
                <p className="mobile-topbar__title">Чаты и звонки</p>
              </div>
            </div>
            <ChatPage />
          </div>
        </div>
      </div>
    </>
  );
}

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function GuestGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore();
  if (isAuthenticated) return <Navigate to="/app" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/app" element={<AuthGuard><ProtectedLayout /></AuthGuard>} />
        <Route
          path="/settings"
          element={
            <AuthGuard>
              <div className="h-screen w-full bg-[#070b13]">
                <SettingsPage onClose={() => window.history.back()} />
              </div>
            </AuthGuard>
          }
        />
        <Route path="/login" element={<GuestGuard><LoginPage /></GuestGuard>} />
        <Route path="/register" element={<GuestGuard><RegisterPage /></GuestGuard>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
