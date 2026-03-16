import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  Camera,
  ArrowLeft,
  User,
  Lock,
  ShieldCheck,
  Mail,
  AtSign,
  LogOut,
  Sparkles,
} from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/user/Avatar";
import { useAuthStore } from "@/store/authStore";
import { usersApi } from "@/api/users";
import { getApiError } from "@/api/client";

const profileSchema = z.object({
  nickname: z.string().min(1, "Введите имя").max(64),
  bio: z.string().max(500).optional(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Обязательное поле"),
  newPassword: z.string().min(8, "Минимум 8 символов"),
  confirmPassword: z.string(),
}).refine((d) => d.newPassword === d.confirmPassword, {
  message: "Пароли не совпадают",
  path: ["confirmPassword"],
});

type ProfileForm = z.infer<typeof profileSchema>;
type PasswordForm = z.infer<typeof passwordSchema>;
type TabId = "profile" | "account";

const TABS = [
  {
    id: "profile" as const,
    label: "Профиль",
    desc: "Аватар, имя и био",
    icon: User,
  },
  {
    id: "account" as const,
    label: "Безопасность",
    desc: "Почта, логин и пароль",
    icon: Lock,
  },
];

export function SettingsPage({ onClose }: { onClose?: () => void }) {
  const navigate = useNavigate();
  const { user, setUser, logout } = useAuthStore();
  const [activeTab, setActiveTab] = useState<TabId>("profile");
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [loadingPassword, setLoadingPassword] = useState(false);
  const [loadingAvatar, setLoadingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { nickname: user?.nickname || "", bio: user?.bio || "" },
  });

  const passwordForm = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  useEffect(() => {
    if (!user) return;
    profileForm.reset({ nickname: user.nickname || "", bio: user.bio || "" });
  }, [user, profileForm]);

  const handleProfileSave = async (data: ProfileForm) => {
    setLoadingProfile(true);
    try {
      const updated = await usersApi.updateMe(data);
      setUser(updated);
      toast.success("Профиль обновлён");
    } catch (e) {
      toast.error(getApiError(e));
    } finally {
      setLoadingProfile(false);
    }
  };

  const handlePasswordChange = async (data: PasswordForm) => {
    setLoadingPassword(true);
    try {
      await usersApi.changePassword(data.currentPassword, data.newPassword);
      toast.success("Пароль изменён");
      passwordForm.reset();
    } catch (e) {
      toast.error(getApiError(e));
    } finally {
      setLoadingPassword(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoadingAvatar(true);
    try {
      const updated = await usersApi.uploadAvatar(file);
      setUser(updated);
      toast.success("Аватар обновлён");
    } catch (e) {
      toast.error(getApiError(e));
    } finally {
      setLoadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  if (!user) return null;

  return (
    <div className="h-full overflow-hidden bg-[linear-gradient(180deg,#121319_0%,#0f1015_100%)]">
      <div className="relative flex h-full overflow-hidden">
        <div className="pointer-events-none absolute left-[-10%] top-[-10%] h-[32rem] w-[32rem] rounded-full bg-[rgba(86,228,255,0.10)] blur-[120px]" />
        <div className="pointer-events-none absolute right-[-12%] top-[-14%] h-[36rem] w-[36rem] rounded-full bg-[rgba(110,84,255,0.12)] blur-[140px]" />

        <aside className="relative z-10 flex w-[320px] flex-shrink-0 flex-col border-r border-white/6 bg-[linear-gradient(180deg,rgba(42,43,50,0.92),rgba(27,28,34,0.96))] p-5 backdrop-blur-2xl">
          <div className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-3">
              {onClose && (
                <button onClick={onClose} className="btn-icon" title="Назад">
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-white/30">Настройки</p>
                <h1 className="font-heading text-[28px] font-extrabold leading-none text-white/95">Профиль</h1>
              </div>
            </div>
          </div>

          <div className="mb-5 rounded-[28px] border border-white/8 bg-white/5 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            <div className="flex items-center gap-4">
              <div className="relative flex-shrink-0">
                <Avatar src={user.avatar_url} name={user.nickname} size="xl" />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={loadingAvatar}
                  className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#202128] bg-[linear-gradient(180deg,#68eaff,#4dd0ff)] text-[#0a1822] shadow-[0_10px_20px_rgba(86,228,255,0.30)]"
                  title="Изменить аватар"
                >
                  <Camera className="h-4 w-4" />
                </button>
                <input ref={fileInputRef} type="file" className="hidden" accept="image/*" onChange={handleAvatarUpload} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[18px] font-bold text-white/95">{user.nickname}</p>
                <p className="truncate text-sm text-white/38">@{user.username}</p>
                <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-white/8 bg-white/5 px-3 py-1.5 text-xs text-white/55">
                  <Sparkles className="h-3.5 w-3.5 text-[#8decff]" />
                  JPG, PNG, WebP
                </div>
              </div>
            </div>
          </div>

          <nav className="flex flex-col gap-2">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className="flex items-center gap-3 rounded-[20px] border px-4 py-3 text-left transition-all"
                  style={{
                    background: isActive ? "linear-gradient(180deg, rgba(77,78,92,0.62), rgba(58,59,72,0.72))" : "rgba(255,255,255,0.03)",
                    borderColor: isActive ? "rgba(86,228,255,0.14)" : "rgba(255,255,255,0.06)",
                    boxShadow: isActive ? "0 16px 28px rgba(0,0,0,0.18), inset 0 0 0 1px rgba(86,228,255,0.06)" : "none",
                  }}
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/6 text-[#8decff]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white/92">{tab.label}</p>
                    <p className="text-xs text-white/36">{tab.desc}</p>
                  </div>
                </button>
              );
            })}
          </nav>

          <div className="mt-auto rounded-[24px] border border-white/8 bg-white/4 p-4">
            <div className="mb-3 flex items-center gap-2 text-white/72">
              <ShieldCheck className="h-4 w-4 text-[#8decff]" />
              <span className="text-sm font-semibold">Сессия</span>
            </div>
            <p className="mb-4 text-sm leading-6 text-white/42">Если закончили работу на этом устройстве, можно безопасно выйти из аккаунта.</p>
            <button onClick={handleLogout} className="btn btn-danger w-full">
              <LogOut className="h-4 w-4" />
              Выйти из аккаунта
            </button>
          </div>
        </aside>

        <main className="relative z-10 flex-1 overflow-y-auto">
          <div className="mx-auto flex w-full max-w-[980px] flex-col gap-6 px-6 py-8 md:px-8">
            {activeTab === "profile" && (
              <div className="animate-fade-in">
                <div className="mb-6">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-white/30">Профиль</p>
                  <h2 className="mt-2 font-heading text-[38px] font-extrabold leading-none text-white/95">Публичный профиль</h2>
                  <p className="mt-3 max-w-[640px] text-[15px] leading-7 text-white/42">Настройте отображаемое имя, описание профиля и проверьте, как аккаунт выглядит в приложении.</p>
                </div>

                <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
                  <section className="rounded-[28px] border border-white/8 bg-[linear-gradient(180deg,rgba(47,48,56,0.62),rgba(31,32,40,0.78))] p-6 shadow-[0_24px_50px_rgba(0,0,0,0.18)] backdrop-blur-xl">
                    <div className="mb-5">
                      <h3 className="text-[18px] font-bold text-white/94">Основная информация</h3>
                      <p className="mt-2 text-sm text-white/40">Эти данные увидят другие участники групп и диалогов.</p>
                    </div>

                    <form onSubmit={profileForm.handleSubmit(handleProfileSave)} className="flex flex-col gap-4">
                      <Input
                        label="Отображаемое имя"
                        error={profileForm.formState.errors.nickname?.message}
                        {...profileForm.register("nickname")}
                      />

                      <div className="flex flex-col gap-1.5">
                        <label className="k-label">О себе</label>
                        <textarea
                          className="k-input resize-none"
                          rows={5}
                          placeholder="Пара слов о себе, статус или короткое описание"
                          {...profileForm.register("bio")}
                        />
                        <p className="text-xs text-white/30">До 500 символов. Можно оставить пустым.</p>
                      </div>

                      <div className="flex justify-end pt-2">
                        <Button type="submit" loading={loadingProfile} size="md">
                          Сохранить профиль
                        </Button>
                      </div>
                    </form>
                  </section>

                  <section className="rounded-[28px] border border-white/8 bg-[linear-gradient(180deg,rgba(43,44,52,0.62),rgba(28,29,36,0.78))] p-6 shadow-[0_24px_50px_rgba(0,0,0,0.18)] backdrop-blur-xl">
                    <div className="mb-5 flex items-center gap-4">
                      <Avatar src={user.avatar_url} name={user.nickname} size="xl" />
                      <div>
                        <p className="text-[18px] font-bold text-white/95">{profileForm.watch("nickname") || user.nickname}</p>
                        <p className="text-sm text-white/36">@{user.username}</p>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="rounded-[20px] border border-white/8 bg-white/4 p-4">
                        <div className="mb-2 flex items-center gap-2 text-white/72">
                          <AtSign className="h-4 w-4 text-[#8decff]" />
                          <span className="text-sm font-semibold">Профиль</span>
                        </div>
                        <p className="text-sm leading-7 text-white/42">
                          {profileForm.watch("bio")?.trim() || "Описание пока не добавлено."}
                        </p>
                      </div>

                      <div className="rounded-[20px] border border-white/8 bg-white/4 p-4">
                        <div className="mb-2 flex items-center gap-2 text-white/72">
                          <Mail className="h-4 w-4 text-[#8decff]" />
                          <span className="text-sm font-semibold">Контакт</span>
                        </div>
                        <p className="text-sm text-white/64">{user.email}</p>
                        <p className="mt-2 text-xs text-white/34">{user.is_email_verified ? "Email подтверждён" : "Email ещё не подтверждён"}</p>
                      </div>
                    </div>
                  </section>
                </div>
              </div>
            )}

            {activeTab === "account" && (
              <div className="animate-fade-in">
                <div className="mb-6">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-white/30">Безопасность</p>
                  <h2 className="mt-2 font-heading text-[38px] font-extrabold leading-none text-white/95">Аккаунт и доступ</h2>
                  <p className="mt-3 max-w-[640px] text-[15px] leading-7 text-white/42">Проверьте почту и логин, а также обновите пароль, если хотите усилить безопасность аккаунта.</p>
                </div>

                <div className="grid gap-6 xl:grid-cols-[0.82fr_1.18fr]">
                  <section className="rounded-[28px] border border-white/8 bg-[linear-gradient(180deg,rgba(43,44,52,0.62),rgba(28,29,36,0.78))] p-6 shadow-[0_24px_50px_rgba(0,0,0,0.18)] backdrop-blur-xl">
                    <h3 className="mb-5 text-[18px] font-bold text-white/94">Данные аккаунта</h3>
                    <div className="space-y-4">
                      <InfoRow label="Логин" value={`@${user.username}`} icon={<AtSign className="h-4 w-4" />} />
                      <InfoRow
                        label="Email"
                        value={user.email}
                        icon={<Mail className="h-4 w-4" />}
                        badge={user.is_email_verified ? "подтверждён" : "не подтверждён"}
                        badgeTone={user.is_email_verified ? "success" : "warning"}
                      />
                    </div>
                  </section>

                  <section className="rounded-[28px] border border-white/8 bg-[linear-gradient(180deg,rgba(47,48,56,0.62),rgba(31,32,40,0.78))] p-6 shadow-[0_24px_50px_rgba(0,0,0,0.18)] backdrop-blur-xl">
                    <div className="mb-5">
                      <h3 className="text-[18px] font-bold text-white/94">Изменить пароль</h3>
                      <p className="mt-2 text-sm text-white/40">Используйте длинный пароль, который не повторяется в других сервисах.</p>
                    </div>

                    <form onSubmit={passwordForm.handleSubmit(handlePasswordChange)} className="flex flex-col gap-4">
                      <Input
                        label="Текущий пароль"
                        type="password"
                        error={passwordForm.formState.errors.currentPassword?.message}
                        {...passwordForm.register("currentPassword")}
                      />
                      <Input
                        label="Новый пароль"
                        type="password"
                        error={passwordForm.formState.errors.newPassword?.message}
                        {...passwordForm.register("newPassword")}
                      />
                      <Input
                        label="Подтвердите пароль"
                        type="password"
                        error={passwordForm.formState.errors.confirmPassword?.message}
                        {...passwordForm.register("confirmPassword")}
                      />

                      <div className="flex justify-end pt-2">
                        <Button type="submit" loading={loadingPassword} variant="danger" size="md">
                          Обновить пароль
                        </Button>
                      </div>
                    </form>
                  </section>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

function InfoRow({
  label,
  value,
  icon,
  badge,
  badgeTone,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  badge?: string;
  badgeTone?: "success" | "warning";
}) {
  return (
    <div className="rounded-[20px] border border-white/8 bg-white/4 p-4">
      <div className="mb-2 flex items-center gap-2 text-white/72">
        <span className="text-[#8decff]">{icon}</span>
        <span className="text-sm font-semibold">{label}</span>
      </div>
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 break-all text-sm text-white/88">{value}</p>
        {badge && (
          <span
            className="rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em]"
            style={{
              background: badgeTone === "success" ? "rgba(63,242,164,0.12)" : "rgba(242,187,85,0.12)",
              color: badgeTone === "success" ? "#8ff0c0" : "#f0c56a",
              border: `1px solid ${badgeTone === "success" ? "rgba(63,242,164,0.18)" : "rgba(242,187,85,0.18)"}`,
            }}
          >
            {badge}
          </span>
        )}
      </div>
    </div>
  );
}
