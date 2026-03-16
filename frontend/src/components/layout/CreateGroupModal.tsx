import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Globe, Lock } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { groupsApi } from "@/api/groups";
import { useChatStore } from "@/store/chatStore";
import { getApiError } from "@/api/client";

const schema = z.object({
  name: z.string().min(2, "Минимум 2 символа").max(100),
  description: z.string().max(500).optional(),
  is_public: z.boolean().default(true),
});

type FormData = z.infer<typeof schema>;

export function CreateGroupModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { addGroup, setActiveGroup, setRooms, setActiveRoom } = useChatStore();
  const [loading, setLoading] = useState(false);
  const [isPublic, setIsPublic] = useState(true);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { is_public: true },
  });

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      const group = await groupsApi.createGroup({ ...data, is_public: isPublic });
      addGroup(group);
      setActiveGroup(group.id);
      toast.success("Группа создана!");
      reset();
      onClose();
    } catch (e) { toast.error(getApiError(e)); }
    finally { setLoading(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Новая группа">
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <Input label="Название группы" placeholder="Моя группа" error={errors.name?.message}
          {...register("name")} autoFocus />
        <Input label="Описание" placeholder="Необязательно" {...register("description")} />

        {/* Public / Private toggle */}
        <div>
          <label className="k-label">Тип группы</label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { value: true, icon: Globe, label: "Публичная", desc: "По ссылке-приглашению" },
              { value: false, icon: Lock, label: "Приватная", desc: "Только по инвайту" },
            ].map(({ value, icon: Icon, label, desc }) => (
              <button key={String(value)} type="button" onClick={() => setIsPublic(value)}
                className="flex items-center gap-2.5 p-3 rounded-xl text-left transition-all"
                style={{
                  background: isPublic === value ? "rgba(86,228,255,0.10)" : "var(--card)",
                  border: `1.5px solid ${isPublic === value ? "rgba(86,228,255,0.24)" : "var(--border)"}`,
                  boxShadow: isPublic === value ? "0 0 18px rgba(86,228,255,0.08)" : "none",
                }}>
                <Icon className="w-4 h-4 flex-shrink-0"
                  style={{ color: isPublic === value ? "var(--accent-light)" : "var(--t3)" }} />
                <div>
                  <p className="text-xs font-semibold"
                    style={{ color: isPublic === value ? "var(--t1)" : "var(--t2)", fontFamily: "var(--font-display)" }}>{label}</p>
                  <p className="text-[10px]" style={{ color: "var(--t3)" }}>{desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-3 pt-1">
          <Button variant="secondary" type="button" onClick={onClose} fullWidth>Отмена</Button>
          <Button type="submit" loading={loading} fullWidth>Создать</Button>
        </div>
      </form>
    </Modal>
  );
}
