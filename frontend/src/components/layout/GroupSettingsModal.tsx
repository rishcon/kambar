import { useState, useEffect, useCallback, useRef } from "react";
import {
  Settings, Users, Shield, Crown, Trash2, LogOut,
  Check, X, UserMinus, ChevronDown, Copy, RefreshCw,
  Camera, Globe, Lock,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/utils/cn";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import { groupsApi } from "@/api/groups";
import { Avatar } from "@/components/user/Avatar";
import { Modal } from "@/components/ui/Modal";
import { useProfileStore } from "@/store/profileStore";
import type { Group, GroupMember } from "@/types/models";

interface Props {
  open: boolean;
  onClose: () => void;
  group: Group;
}

type Tab = "overview" | "members" | "danger";

const ROLE_LABEL: Record<string, string> = {
  owner: "Владелец",
  admin: "Администратор",
  moderator: "Модератор",
  member: "Участник",
};

const ROLE_COLOR: Record<string, string> = {
  owner: "#F5C542",
  admin: "#FF6B6B",
  moderator: "#4ECDC4",
  member: "var(--t3)",
};

const gradients = [
  "linear-gradient(135deg,#818CF8,#38BDF8)",
  "linear-gradient(135deg,#F472B6,#818CF8)",
  "linear-gradient(135deg,#34D399,#38BDF8)",
  "linear-gradient(135deg,#FCD34D,#F97316)",
  "linear-gradient(135deg,#10B981,#06B6D4)",
  "linear-gradient(135deg,#A78BFA,#EC4899)",
  "linear-gradient(135deg,#F97316,#EAB308)",
  "linear-gradient(135deg,#67E8F9,#818CF8)",
];

const getGradient = (id: string) => {
  const n = id.charCodeAt(0) + id.charCodeAt(id.length - 1);
  return gradients[n % gradients.length];
};

export function GroupSettingsModal({ open, onClose, group }: Props) {
  const { user } = useAuthStore();
  const { updateGroup, removeGroup, setActiveGroup, setActiveRoom } = useChatStore();
  const [tab, setTab] = useState<Tab>("overview");

  // Overview state
  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description || "");
  const [isPublic, setIsPublic] = useState(group.is_public);
  const [savingInfo, setSavingInfo] = useState(false);
  const [selectedGradient, setSelectedGradient] = useState(getGradient(group.id));
  const [iconUrl, setIconUrl] = useState<string | null>(group.icon_url ?? null);
  const [uploadingIcon, setUploadingIcon] = useState(false);
  const iconInputRef = useRef<HTMLInputElement>(null);

  // Members state
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState<string | null>(null);

  // Danger state
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isOwner = user?.id === group.owner_id;
  const isAdmin = members.find((m) => m.user_id === user?.id)?.role === "admin";
  const { openPanel } = useProfileStore();
  const canManage = isOwner || isAdmin;

  const inviteUrl = group.invite_code
    ? `${window.location.origin}/invite/${group.invite_code}`
    : null;

  useEffect(() => {
    if (open) {
      setName(group.name);
      setDescription(group.description || "");
      setIsPublic(group.is_public);
      setIconUrl(group.icon_url ?? null);
      setConfirmDelete(false);
      setConfirmLeave(false);
    }
  }, [open, group]);

  useEffect(() => {
    if (open && tab === "members") loadMembers();
  }, [open, tab]);

  const loadMembers = async () => {
    setLoadingMembers(true);
    try {
      const data = await groupsApi.getMembers(group.id);
      setMembers(data);
    } catch { toast.error("Не удалось загрузить участников"); }
    finally { setLoadingMembers(false); }
  };

  const handleIconFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Только JPEG, PNG или WebP');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Файл слишком большой (макс. 5MB)');
      return;
    }
    setUploadingIcon(true);
    try {
      const updated = await groupsApi.uploadGroupIcon(group.id, file);
      setIconUrl(updated.icon_url ?? null);
      updateGroup(updated);
      toast.success('Иконка группы обновлена');
    } catch { toast.error('Не удалось загрузить иконку'); }
    finally {
      setUploadingIcon(false);
      if (iconInputRef.current) iconInputRef.current.value = '';
    }
  };

  const handleSaveInfo = async () => {
    if (!name.trim()) return;
    setSavingInfo(true);
    try {
      const updated = await groupsApi.updateGroup(group.id, {
        name: name.trim(),
        description: description.trim() || undefined,
        is_public: isPublic,
      });
      updateGroup(updated);
      toast.success("Настройки сохранены");
    } catch { toast.error("Не удалось сохранить"); }
    finally { setSavingInfo(false); }
  };

  const handleKick = async (member: GroupMember) => {
    if (!canManage) return;
    try {
      await groupsApi.kickMember(group.id, member.user_id);
      setMembers((prev) => prev.filter((m) => m.id !== member.id));
      toast.success(`${member.user.nickname} удалён из группы`);
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      toast.error(msg || "Не удалось удалить участника");
    }
  };

  const handleRoleChange = async (member: GroupMember, newRole: string) => {
    try {
      const updated = await groupsApi.updateMemberRole(group.id, member.user_id, newRole);
      setMembers((prev) => prev.map((m) => m.id === member.id ? { ...m, role: updated.role } : m));
      setRoleMenuOpen(null);
      toast.success("Роль изменена");
    } catch { toast.error("Не удалось изменить роль"); }
  };

  const handleLeave = async () => {
    setDeleting(true);
    try {
      await groupsApi.leaveGroup(group.id);
      removeGroup(group.id);
      setActiveGroup(null);
      setActiveRoom(null);
      onClose();
      toast.success(`Вы покинули группу «${group.name}»`);
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      toast.error(msg || "Не удалось покинуть группу");
    } finally { setDeleting(false); }
  };

  const handleDeleteGroup = async () => {
    setDeleting(true);
    try {
      await groupsApi.deleteGroup(group.id);
      removeGroup(group.id);
      setActiveGroup(null);
      setActiveRoom(null);
      onClose();
      toast.success(`Группа «${group.name}» удалена`);
    } catch { toast.error("Не удалось удалить группу"); }
    finally { setDeleting(false); }
  };

  const copyInvite = async () => {
    if (!inviteUrl) return;
    await navigator.clipboard.writeText(inviteUrl);
    toast.success("Ссылка скопирована");
  };

  return (
    <Modal open={open} onClose={onClose} title="Настройки группы" size="lg">
      <div className="flex h-[75vh] min-h-[600px] max-h-[850px] gap-0 -mx-6 -mb-5 -mt-2">

        {/* Sidebar tabs */}
        <div className="w-64 flex-shrink-0 flex flex-col gap-1.5 px-4 pt-2 pb-6 border-r overflow-y-auto"
          style={{ borderColor: "var(--divider)" }}>
          {(["overview", "members", "danger"] as Tab[]).map((t) => (
            <button key={t} onClick={() => setTab(t)}
              className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all text-left",
                tab === t
                  ? "text-white"
                  : "hover:text-white"
              )}
              style={{
                background: tab === t ? "rgba(129,140,248,0.12)" : "transparent",
                color: tab === t ? "var(--purple-light)" : "var(--t3)",
                borderLeft: tab === t ? "2px solid var(--purple-light)" : "2px solid transparent",
              }}>
              {t === "overview" && <Settings className="w-4 h-4" />}
              {t === "members" && <Users className="w-4 h-4" />}
              {t === "danger" && <Shield className="w-4 h-4" style={{ color: tab === t ? "white" : "rgba(255,82,82,0.6)" }} />}
              {t === "overview" && "Обзор"}
              {t === "members" && `Участники${members.length ? ` (${members.length})` : ""}`}
              {t === "danger" && <span style={{ color: tab === t ? "white" : "rgba(255,82,82,0.6)" }}>Опасная зона</span>}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 px-8 py-4 overflow-y-auto">

          {/* ─── OVERVIEW ─── */}
          {tab === "overview" && (
            <div className="flex flex-col gap-8 max-w-3xl">

              {/* Group avatar */}
              <div className="flex items-center gap-6">
                <div className="relative">
                  {iconUrl ? (
                    <img
                      src={iconUrl}
                      alt={group.name}
                      className="w-24 h-24 rounded-2xl object-cover"
                      style={{ boxShadow: "0 4px 16px rgba(0,0,0,0.4)" }}
                    />
                  ) : (
                    <div className="w-24 h-24 rounded-2xl flex items-center justify-center font-bold text-3xl text-white flex-shrink-0"
                      style={{ background: selectedGradient, fontFamily: "var(--font-display)", boxShadow: "0 4px 16px rgba(0,0,0,0.4)" }}>
                      {group.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  {canManage && (
                    <>
                      <input
                        ref={iconInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={handleIconFileChange}
                      />
                      <button
                        className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full flex items-center justify-center"
                        style={{ background: "linear-gradient(135deg, var(--purple), #6366F1)", boxShadow: "0 2px 8px rgba(129,140,248,0.5)" }}
                        title="Изменить иконку группы"
                        disabled={uploadingIcon}
                        onClick={() => iconInputRef.current?.click()}
                      >
                        {uploadingIcon
                          ? <RefreshCw className="w-4 h-4 text-white animate-spin" />
                          : <Camera className="w-4 h-4 text-white" />}
                      </button>
                    </>
                  )}
                </div>
                {canManage && (
                  <div>
                    <p className="text-sm font-semibold mb-3" style={{ color: "var(--t2)" }}>Цвет группы</p>
                    <div className="flex gap-2.5 flex-wrap">
                      {gradients.map((g, i) => (
                        <button key={i} onClick={() => setSelectedGradient(g)}
                          className="w-10 h-10 rounded-xl transition-transform hover:scale-110"
                          style={{
                            background: g,
                            outline: selectedGradient === g ? "2px solid var(--purple-light)" : "none",
                            outlineOffset: "2px",
                          }} />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Name */}
              <div>
                <label className="k-label">Название группы</label>
                <input
                  className="k-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={!canManage}
                  maxLength={100}
                  placeholder="Название группы"
                />
              </div>

              {/* Description */}
              <div>
                <label className="k-label">Описание</label>
                <textarea
                  className="k-input resize-none"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={!canManage}
                  rows={3}
                  maxLength={500}
                  placeholder="О чём эта группа?"
                />
              </div>

              {/* Visibility */}
              {canManage && (
                <div>
                  <label className="k-label">Видимость</label>
                  <div className="flex gap-2">
                    <button onClick={() => setIsPublic(true)}
                      className={cn("flex-1 flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all border")}
                      style={{
                        background: isPublic ? "rgba(129,140,248,0.12)" : "var(--card)",
                        borderColor: isPublic ? "rgba(129,140,248,0.35)" : "var(--border)",
                        color: isPublic ? "var(--purple-light)" : "var(--t3)",
                      }}>
                      <Globe className="w-3.5 h-3.5" /> Публичная
                    </button>
                    <button onClick={() => setIsPublic(false)}
                      className={cn("flex-1 flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all border")}
                      style={{
                        background: !isPublic ? "rgba(129,140,248,0.12)" : "var(--card)",
                        borderColor: !isPublic ? "rgba(129,140,248,0.35)" : "var(--border)",
                        color: !isPublic ? "var(--purple-light)" : "var(--t3)",
                      }}>
                      <Lock className="w-3.5 h-3.5" /> Приватная
                    </button>
                  </div>
                </div>
              )}

              {/* Invite link */}
              {inviteUrl && (
                <div>
                  <label className="k-label">Ссылка-приглашение</label>
                  <div className="flex gap-2">
                    <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl text-xs truncate"
                      style={{ background: "var(--card)", border: "1px solid var(--border)", color: "var(--t3)" }}>
                      {inviteUrl}
                    </div>
                    <button onClick={copyInvite}
                      className="btn-icon-md flex-shrink-0" title="Копировать">
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Save */}
              {canManage && (
                <button onClick={handleSaveInfo} disabled={savingInfo || !name.trim()}
                  className="btn btn-primary btn-md">
                  {savingInfo ? (
                    <span className="flex items-center gap-2">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Сохраняю...
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5" /> Сохранить изменения
                    </span>
                  )}
                </button>
              )}
            </div>
          )}

          {/* ─── MEMBERS ─── */}
          {tab === "members" && (
            <div className="flex flex-col gap-2">
              {loadingMembers ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="w-5 h-5 animate-spin" style={{ color: "var(--purple)" }} />
                </div>
              ) : (
                members.map((member) => {
                  const isSelf = member.user_id === user?.id;
                  const isOwnerMember = member.role === "owner";
                  const canKick = canManage && !isSelf && !isOwnerMember;
                  const canChangeRole = isOwner && !isSelf && !isOwnerMember;

                  return (
                    <div key={member.id}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors group cursor-pointer"
                      style={{ background: "var(--card)", border: "1px solid var(--border)" }}
                      onClick={() => openPanel(member.user_id)}>

                      {/* Avatar */}
                      <Avatar
                        src={member.user.avatar_url}
                        name={member.user.nickname}
                        size="sm"
                        status={member.user.status}
                      />

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold truncate" style={{ color: "var(--t1)" }}>
                            {member.user.nickname}
                          </span>
                          {isSelf && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full font-semibold"
                              style={{ background: "rgba(129,140,248,0.15)", color: "var(--purple-light)" }}>
                              вы
                            </span>
                          )}
                          {isOwnerMember && (
                            <Crown className="w-3 h-3 flex-shrink-0" style={{ color: "#F5C542" }} />
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] font-medium truncate" style={{ color: "var(--t3)" }}>
                            @{member.user.username}
                          </span>
                        </div>
                      </div>

                      {/* Role badge + change */}
                      <div className="relative flex-shrink-0">
                        <button
                          onClick={(e) => { e.stopPropagation(); canChangeRole ? setRoleMenuOpen(roleMenuOpen === member.id ? null : member.id) : undefined; }}
                          className={cn("flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold transition-all",
                            canChangeRole && "hover:opacity-80"
                          )}
                          style={{
                            background: `${ROLE_COLOR[member.role]}20`,
                            color: ROLE_COLOR[member.role],
                            cursor: canChangeRole ? "pointer" : "default",
                          }}>
                          {ROLE_LABEL[member.role] || member.role}
                          {canChangeRole && <ChevronDown className="w-2.5 h-2.5" />}
                        </button>

                        {roleMenuOpen === member.id && (
                          <div className="absolute right-0 top-full mt-1 w-36 rounded-xl overflow-hidden z-20"
                            style={{
                              background: "var(--panel)",
                              border: "1px solid var(--border)",
                              boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
                            }}>
                            {["member", "moderator", "admin"].map((role) => (
                              <button key={role} onClick={(e) => { e.stopPropagation(); handleRoleChange(member, role); }}
                                className="w-full px-3 py-2 text-xs text-left font-semibold transition-colors hover:bg-white/5"
                                style={{ color: ROLE_COLOR[role] }}>
                                {ROLE_LABEL[role]}
                                {member.role === role && <Check className="w-3 h-3 inline ml-1" />}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Kick button */}
                      {canKick && (
                        <button onClick={(e) => { e.stopPropagation(); handleKick(member); }}
                          className="flex-shrink-0 p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                          style={{ color: "rgba(255,82,82,0.6)" }}
                          onMouseEnter={(e) => (e.currentTarget.style.color = "#FF5252")}
                          onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(255,82,82,0.6)")}
                          title="Удалить участника">
                          <UserMinus className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ─── DANGER ZONE ─── */}
          {tab === "danger" && (
            <div className="flex flex-col gap-4">

              {/* Leave group (non-owners) */}
              {!isOwner && (
                <div className="p-4 rounded-xl" style={{
                  background: "rgba(251,113,133,0.05)",
                  border: "1px solid rgba(251,113,133,0.18)",
                }}>
                  <h3 className="text-sm font-bold mb-1" style={{ color: "var(--danger)" }}>
                    Покинуть группу
                  </h3>
                  <p className="text-xs mb-3" style={{ color: "var(--t3)" }}>
                    Вы выйдете из группы «{group.name}». Вас можно будет пригласить снова.
                  </p>
                  {!confirmLeave ? (
                    <button onClick={() => setConfirmLeave(true)}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all"
                      style={{
                        background: "rgba(251,113,133,0.1)",
                        color: "var(--danger)",
                        border: "1px solid rgba(251,113,133,0.25)",
                      }}>
                      <LogOut className="w-3.5 h-3.5" /> Покинуть группу
                    </button>
                  ) : (
                    <div className="flex gap-2">
                      <button onClick={handleLeave} disabled={deleting}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold"
                        style={{ background: "var(--danger)", color: "white", boxShadow: "0 2px 12px rgba(251,113,133,0.4)" }}>
                        {deleting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                        Да, выйти
                      </button>
                      <button onClick={() => setConfirmLeave(false)}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold"
                        style={{ background: "var(--card)", color: "var(--t3)", border: "1px solid var(--border)" }}>
                        <X className="w-3.5 h-3.5" /> Отмена
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Delete group (owner only) */}
              {isOwner && (
                <div className="p-4 rounded-xl" style={{
                  background: "rgba(251,113,133,0.05)",
                  border: "1px solid rgba(251,113,133,0.18)",
                }}>
                  <h3 className="text-sm font-bold mb-1" style={{ color: "var(--danger)" }}>
                    Удалить группу
                  </h3>
                  <p className="text-xs mb-3" style={{ color: "var(--t3)" }}>
                    Все сообщения, каналы и данные группы будут удалены навсегда. Это действие необратимо.
                  </p>
                  {!confirmDelete ? (
                    <button onClick={() => setConfirmDelete(true)}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all"
                      style={{
                        background: "rgba(251,113,133,0.1)",
                        color: "var(--danger)",
                        border: "1px solid rgba(251,113,133,0.25)",
                      }}>
                      <Trash2 className="w-3.5 h-3.5" /> Удалить группу
                    </button>
                  ) : (
                    <div className="flex flex-col gap-3">
                      <p className="text-xs font-bold" style={{ color: "var(--danger)" }}>
                        Вы уверены? Это нельзя отменить!
                      </p>
                      <div className="flex gap-2">
                        <button onClick={handleDeleteGroup} disabled={deleting}
                          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold"
                          style={{ background: "var(--danger)", color: "white", boxShadow: "0 2px 12px rgba(251,113,133,0.4)" }}>
                          {deleting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                          Удалить навсегда
                        </button>
                        <button onClick={() => setConfirmDelete(false)}
                          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold"
                          style={{ background: "var(--card)", color: "var(--t3)", border: "1px solid var(--border)" }}>
                          <X className="w-3.5 h-3.5" /> Отмена
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Owner info */}
              {isOwner && (
                <div className="p-3 rounded-xl" style={{
                  background: "rgba(252,211,77,0.05)",
                  border: "1px solid rgba(252,211,77,0.15)",
                }}>
                  <p className="text-xs" style={{ color: "rgba(252,211,77,0.8)" }}>
                    <Crown className="w-3 h-3 inline mr-1" />
                    Вы владелец этой группы. Чтобы покинуть — сначала передайте права другому участнику.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
