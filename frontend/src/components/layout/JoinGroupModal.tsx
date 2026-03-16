import { useState } from "react";
import { toast } from "sonner";
import { Link2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { groupsApi } from "@/api/groups";
import { useChatStore } from "@/store/chatStore";
import { getApiError } from "@/api/client";

export function JoinGroupModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { addGroup, setActiveGroup } = useChatStore();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  const handleJoin = async () => {
    const trimmed = code.trim();
    if (!trimmed) return;
    setLoading(true);
    try {
      const group = await groupsApi.joinGroup(trimmed);
      addGroup(group);
      setActiveGroup(group.id);
      toast.success(`Добро пожаловать в «${group.name}»!`);
      setCode("");
      onClose();
    } catch (e) { toast.error(getApiError(e)); }
    finally { setLoading(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Вступить в группу">
      <div className="flex flex-col gap-4">
        <p className="text-sm" style={{ color: "var(--t3)" }}>
          Введите код приглашения или вставьте ссылку, которую вам прислали.
        </p>

        <div>
          <label className="k-label">Код или ссылка</label>
          <div className="relative">
            <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4"
              style={{ color: "var(--t3)" }} />
            <input className="k-input pl-9" placeholder="abc123xyz или kambar.app/invite/..."
              value={code} onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleJoin()} autoFocus />
          </div>
        </div>

        <div className="flex gap-3 pt-1">
          <Button variant="secondary" type="button" onClick={onClose} fullWidth>Отмена</Button>
          <Button onClick={handleJoin} loading={loading} disabled={!code.trim()} fullWidth>
            Вступить
          </Button>
        </div>
      </div>
    </Modal>
  );
}
