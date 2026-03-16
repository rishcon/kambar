import { useState } from "react";
import { Copy, Check, Link2, Users, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/Modal";
import type { Group } from "@/types/models";

interface InviteModalProps {
  open: boolean;
  onClose: () => void;
  group: Group;
}

export function InviteModal({ open, onClose, group }: InviteModalProps) {
  const [copied, setCopied] = useState(false);

  const inviteUrl = group.invite_code
    ? `${window.location.origin}/invite/${group.invite_code}`
    : null;

  const handleCopy = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      toast.success("Ссылка скопирована в буфер обмена");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Не удалось скопировать");
    }
  };

  const handleCopyCode = async () => {
    if (!group.invite_code) return;
    await navigator.clipboard.writeText(group.invite_code);
    toast.success("Код скопирован");
  };

  return (
    <Modal open={open} onClose={onClose} title="Пригласить в группу" size="sm">
      <div className="flex flex-col gap-5">
        {/* Group info */}
        <div className="flex items-center gap-3 p-3 rounded-xl"
          style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm text-white"
            style={{ background: "linear-gradient(180deg, #7f86ab, #5f678d)", boxShadow: "0 10px 18px rgba(0,0,0,0.22)", fontFamily: "var(--font-display)" }}>
            {group.name.slice(0, 2).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold" style={{ color: "var(--t1)" }}>{group.name}</p>
            <div className="flex items-center gap-1 mt-0.5">
              <Users className="w-3 h-3" style={{ color: "var(--t3)" }} />
              <span className="text-[10px] font-medium" style={{ color: "var(--t3)" }}>
                {group.member_count} участников
              </span>
            </div>
          </div>
        </div>

        {group.invite_code ? (
          <>
            <div>
              <label className="k-label">Ссылка-приглашение</label>
              <div className="flex items-center gap-2 p-3 rounded-xl"
                style={{ background: "rgba(86,228,255,0.08)", border: "1px solid rgba(86,228,255,0.16)" }}>
                <Link2 className="w-4 h-4 flex-shrink-0" style={{ color: "var(--accent-light)" }} />
                <span className="text-xs font-medium flex-1 truncate" style={{ color: "var(--t2)" }}>
                  {inviteUrl}
                </span>
              </div>
            </div>

            <div>
              <label className="k-label">Код приглашения</label>
              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center gap-2 p-3 rounded-xl"
                  style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
                  <code className="text-sm font-mono font-bold" style={{ color: "var(--accent-light)" }}>
                    {group.invite_code}
                  </code>
                </div>
                <button onClick={handleCopyCode}
                  className="btn-ghost btn-icon-md" title="Скопировать код">
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>

            <button onClick={handleCopy}
              className={`btn-xl w-full ${copied ? "btn-secondary" : "btn-primary"}`}>
              {copied
                ? <><Check className="w-4 h-4" /> Скопировано!</>
                : <><Copy className="w-4 h-4" /> Скопировать ссылку</>
              }
            </button>

            <p className="text-xs text-center" style={{ color: "var(--t3)" }}>
              Поделитесь этой ссылкой — любой сможет вступить в группу
            </p>
          </>
        ) : (
          <div className="text-center py-6">
            <p className="text-sm font-semibold" style={{ color: "var(--t3)" }}>
              Ссылка-приглашение недоступна
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
}
