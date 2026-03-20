import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";

interface CreatePollModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (question: string, options: string[]) => void;
}

export function CreatePollModal({ isOpen, onClose, onSubmit }: CreatePollModalProps) {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);

  const handleAddOption = () => {
    if (options.length >= 10) return; // limit to 10 options
    setOptions([...options, ""]);
  };

  const handleRemoveOption = (index: number) => {
    if (options.length <= 2) return;
    const newOptions = [...options];
    newOptions.splice(index, 1);
    setOptions(newOptions);
  };

  const handleOptionChange = (index: number, value: string) => {
    const newOptions = [...options];
    newOptions[index] = value;
    setOptions(newOptions);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validOptions = options.map((o) => o.trim()).filter(Boolean);
    if (!question.trim() || validOptions.length < 2) return;
    
    onSubmit(question.trim(), validOptions);
    setQuestion("");
    setOptions(["", ""]);
  };

  return (
    <Modal open={isOpen} onClose={onClose} title="Создать опрос" size="md">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <label className="text-sm font-semibold text-white/60 uppercase tracking-widest pl-1">Вопрос</label>
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Задайте свой вопрос..."
            className="w-full bg-[#121319] border border-white/10 rounded-2xl px-4 py-3 text-[15px] font-medium text-white/90 placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-[#8decff]/30 focus:border-[#8decff]/50 transition-all"
            autoFocus
          />
        </div>

        <div className="space-y-3">
          <label className="text-sm font-semibold text-white/60 uppercase tracking-widest pl-1 flex items-center justify-between">
            <span>Варианты ответов</span>
            <span className="text-[10px] bg-white/5 px-2 py-0.5 rounded-full">{options.length}/10</span>
          </label>
          
          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1 stylish-scrollbar">
            {options.map((opt, i) => (
              <div key={i} className="flex items-center gap-2 group">
                <input
                  type="text"
                  value={opt}
                  onChange={(e) => handleOptionChange(i, e.target.value)}
                  placeholder={`Вариант ${i + 1}`}
                  className="flex-1 bg-[#121319] border border-white/10 rounded-2xl px-4 py-2.5 text-[14px] font-medium text-white/90 placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-[#8decff]/30 focus:border-[#8decff]/50 transition-all"
                />
                {options.length > 2 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveOption(i)}
                    className="p-2.5 rounded-xl border border-transparent text-white/30 hover:bg-[#ff9da4]/10 hover:text-[#ff9da4] hover:border-[#ff9da4]/20 transition-all flex-shrink-0"
                    title="Удалить вариант"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {options.length < 10 && (
            <button
              type="button"
              onClick={handleAddOption}
              className="flex items-center gap-2 text-[14px] font-medium text-[#8decff] hover:text-white transition-colors py-2 px-1 rounded-xl hover:bg-white/5 w-full mt-1"
            >
              <Plus className="w-4 h-4" />
              <span>Добавить вариант</span>
            </button>
          )}
        </div>

        <div className="pt-4 flex justify-end gap-3 border-t border-white/5">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl text-sm font-medium text-white/60 hover:text-white hover:bg-white/5 transition-colors"
          >
            Отмена
          </button>
          <button
            type="submit"
            disabled={!question.trim() || options.filter(o => o.trim()).length < 2}
            className="px-6 py-2.5 rounded-xl text-sm font-bold text-[#1a1c23] bg-[linear-gradient(90deg,#69ddff,#8b7bff)] hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-[0_4px_24px_-6px_rgba(105,221,255,0.4)]"
          >
            Создать опрос
          </button>
        </div>
      </form>
    </Modal>
  );
}
