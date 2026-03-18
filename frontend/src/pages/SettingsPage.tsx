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
  CheckCircle2,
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
  { id: "profile" as const, label: "Профиль", desc: "Аватар, имя и био", icon: User },
  { id: "account" as const, label: "Безопасность", desc: "Почта, логин и пароль", icon: Lock },
];

const shellClass =
  "rounded-[26px] border border-white/10 bg-[linear-gradient(180deg,rgba(18,30,58,0.76),rgba(9,17,34,0.88))] shadow-[0_28px_80px_rgba(0,0,0,0.24)] backdrop-blur-xl";

const cardClass =
  "rounded-[24px] border border-white/10 bg-[linear-gradient(180deg,rgba(231,241,255,0.06),rgba(255,255,255,0.025))] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]";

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
      toast.success("Профиль обновлен");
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
      toast.success("Пароль изменен");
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
      toast.success("Аватар обновлен");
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

  const previewName = profileForm.watch("nickname") || user.nickname;
  const previewBio = profileForm.watch("bio")?.trim() || "Описание пока не добавлено.";

  return (
    <div className="relative min-h-screen overflow-hidden bg-[linear-gradient(180deg,#050b19_0%,#0b1430_48%,#081121_100%)] text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[-7rem] top-[-9rem] h-[22rem] w-[22rem] rounded-full bg-[rgba(141,233,255,0.14)] blur-[110px]" />
        <div className="absolute right-[-8rem] top-[6%] h-[26rem] w-[26rem] rounded-full bg-[rgba(113,202,255,0.12)] blur-[130px]" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[1380px] px-3 py-3 sm:px-4 md:px-6 md:py-5">
        <div className="grid items-start gap-5 xl:grid-cols-[320px_1fr]">
          <aside className={`${shellClass} flex flex-col gap-4 p-4 sm:p-5`}>
            <div className="flex items-start gap-3">
              {onClose && (
                <button onClick={onClose} className="btn-icon mt-0.5" title="Назад">
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-white/38">Настройки</p>
                <h1 className="mt-1 font-heading text-[28px] font-extrabold leading-none text-white/95">Аккаунт</h1>
                <p className="mt-2 text-sm leading-6 text-white/44">
                  Профиль, безопасность и основные данные аккаунта.
                </p>
              </div>
            </div>

            <div className={`${cardClass} p-4`}>
              <div className="flex items-center gap-4">
                <div className="relative flex-shrink-0">
                  <Avatar src={user.avatar_url} name={user.nickname} size="xl" />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={loadingAvatar}
                    className="absolute bottom-0 right-0 flex h-9 w-9 items-center justify-center rounded-full border border-[rgba(143,233,255,0.24)] bg-[linear-gradient(180deg,#7cd9ff,#4b9ae0)] text-[#061423] shadow-[0_10px_24px_rgba(76,154,224,0.30)]"
                    title="Изменить аватар"
                  >
                    <Camera className="h-4 w-4" />
                  </button>
                  <input ref={fileInputRef} type="file" className="hidden" accept="image/*" onChange={handleAvatarUpload} />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-[18px] font-bold text-white/95">{user.nickname}</p>
                  <p className="truncate text-sm text-white/40">@{user.username}</p>
                  <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/56">
                    <Sparkles className="h-3.5 w-3.5 text-[#8fe9ff]" />
                    PNG, JPG, WebP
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
                    className="rounded-[20px] border px-4 py-3 text-left transition-all"
                    style={{
                      background: isActive
                        ? "linear-gradient(180deg, rgba(44, 78, 120, 0.62), rgba(22, 49, 84, 0.74))"
                        : "rgba(255,255,255,0.03)",
                      borderColor: isActive ? "rgba(143,233,255,0.18)" : "rgba(255,255,255,0.08)",
                      boxShadow: isActive
                        ? "0 16px 28px rgba(0,0,0,0.18), inset 0 0 0 1px rgba(143,233,255,0.06)"
                        : "none",
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/8 bg-white/6 text-[#8fe9ff]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white/92">{tab.label}</p>
                        <p className="text-xs text-white/40">{tab.desc}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </nav>

            <div className={`${cardClass} mt-auto p-4`}>
              <div className="mb-3 flex items-center gap-2 text-white/74">
                <ShieldCheck className="h-4 w-4 text-[#8fe9ff]" />
                <span className="text-sm font-semibold">Сессия</span>
              </div>
              <p className="mb-4 text-sm leading-6 text-white/42">
                Если закончили работу на этом устройстве, можно безопасно выйти из аккаунта.
              </p>
              <button onClick={handleLogout} className="btn btn-danger w-full">
                <LogOut className="h-4 w-4" />
                Выйти из аккаунта
              </button>
            </div>
          </aside>

          <main className={`${shellClass} overflow-hidden`}>
            <div className="border-b border-white/8 px-4 py-4 sm:px-6 lg:px-8">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-white/35">
                    {activeTab === "profile" ? "Профиль" : "Безопасность"}
                  </p>
                  <h2 className="mt-2 font-heading text-[30px] font-extrabold leading-none text-white/95 sm:text-[38px]">
                    {activeTab === "profile" ? "Публичный профиль" : "Аккаунт и доступ"}
                  </h2>
                  <p className="mt-3 max-w-[760px] text-[15px] leading-7 text-white/44">
                    {activeTab === "profile"
                      ? "Настройте отображаемое имя, био и проверьте, как профиль выглядит для других пользователей."
                      : "Проверьте логин и email, а также обновите пароль, если нужно усилить безопасность аккаунта."}
                  </p>
                </div>

                <div className={`${cardClass} flex items-center gap-3 px-4 py-3`}>
                  <Avatar src={user.avatar_url} name={user.nickname} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white/92">{user.nickname}</p>
                    <p className="truncate text-xs text-white/45">@{user.username}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="overflow-y-auto p-4 sm:p-6 lg:p-8">
              {activeTab === "profile" && (
                <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
                  <section className={`${cardClass} p-5 sm:p-6`}>
                    <div className="mb-5">
                      <h3 className="text-[18px] font-bold text-white/94">Основная информация</h3>
                      <p className="mt-2 text-sm text-white/40">
                        Эти данные отображаются в профиле, чатах и карточках пользователя.
                      </p>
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
                          className="k-input min-h-[150px] resize-y"
                          placeholder="Пара слов о себе, статус или короткое описание"
                          {...profileForm.register("bio")}
                        />
                        <p className="text-xs text-white/30">До 500 символов. Поле можно оставить пустым.</p>
                      </div>

                      <div className="flex justify-end pt-2">
                        <Button type="submit" loading={loadingProfile} size="md">
                          Сохранить профиль
                        </Button>
                      </div>
                    </form>
                  </section>

                  <section className="flex flex-col gap-6">
                    <div className={`${cardClass} p-5 sm:p-6`}>
                      <div className="mb-5 flex items-center gap-4">
                        <Avatar src={user.avatar_url} name={user.nickname} size="xl" />
                        <div className="min-w-0">
                          <p className="truncate text-[18px] font-bold text-white/95">{previewName}</p>
                          <p className="text-sm text-white/36">@{user.username}</p>
                        </div>
                      </div>

                      <div className={`${cardClass} p-4`}>
                        <div className="mb-2 flex items-center gap-2 text-white/72">
                          <AtSign className="h-4 w-4 text-[#8fe9ff]" />
                          <span className="text-sm font-semibold">Профиль</span>
                        </div>
                        <p className="text-sm leading-7 text-white/44">{previewBio}</p>
                      </div>
                    </div>

                    <div className={`${cardClass} p-5 sm:p-6`}>
                      <div className="mb-2 flex items-center gap-2 text-white/72">
                        <Mail className="h-4 w-4 text-[#8fe9ff]" />
                        <span className="text-sm font-semibold">Контакт</span>
                      </div>
                      <p className="text-sm text-white/72">{user.email}</p>
                      <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-[rgba(121,220,181,0.16)] bg-[rgba(121,220,181,0.10)] px-3 py-1 text-[11px] font-semibold text-[#a9f0cb]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {user.is_email_verified ? "Email подтвержден" : "Email еще не подтвержден"}
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {activeTab === "account" && (
                <div className="grid gap-6 xl:grid-cols-[0.82fr_1.18fr]">
                  <section className={`${cardClass} p-5 sm:p-6`}>
                    <h3 className="mb-5 text-[18px] font-bold text-white/94">Данные аккаунта</h3>
                    <div className="space-y-4">
                      <InfoRow label="Логин" value={`@${user.username}`} icon={<AtSign className="h-4 w-4" />} />
                      <InfoRow
                        label="Email"
                        value={user.email}
                        icon={<Mail className="h-4 w-4" />}
                        badge={user.is_email_verified ? "подтвержден" : "не подтвержден"}
                        badgeTone={user.is_email_verified ? "success" : "warning"}
                      />
                    </div>
                  </section>

                  <section className={`${cardClass} p-5 sm:p-6`}>
                    <div className="mb-5">
                      <h3 className="text-[18px] font-bold text-white/94">Изменить пароль</h3>
                      <p className="mt-2 text-sm text-white/40">
                        Используйте длинный пароль, который не повторяется в других сервисах.
                      </p>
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
              )}
            </div>
          </main>
        </div>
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
    <div className={`${cardClass} p-4`}>
      <div className="mb-2 flex items-center gap-2 text-white/72">
        <span className="text-[#8fe9ff]">{icon}</span>
        <span className="text-sm font-semibold">{label}</span>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <p className="min-w-0 flex-1 break-all text-sm text-white/88">{value}</p>
        {badge && (
          <span
            className="inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em]"
            style={{
              background: badgeTone === "success" ? "rgba(63,242,164,0.12)" : "rgba(143,233,255,0.12)",
              color: badgeTone === "success" ? "#8ff0c0" : "#a9eaff",
              border: `1px solid ${badgeTone === "success" ? "rgba(63,242,164,0.18)" : "rgba(143,233,255,0.18)"}`,
            }}
          >
            {badge}
          </span>
        )}
      </div>
    </div>
  );
}
