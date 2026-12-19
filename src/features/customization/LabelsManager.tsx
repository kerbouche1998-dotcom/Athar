import React, { useState } from 'react';
import { GitMerge, Plus, Tag, Trash2 } from 'lucide-react';
import { getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';

const LABEL_COLORS = [
  '#0f766e',
  '#2563eb',
  '#7c3aed',
  '#dc2626',
  '#ea580c',
  '#059669',
  '#db2777',
  '#475569',
];

export function LabelsManager() {
  const labels = useTaskStore((s) => s.labels);
  const createLabel = useTaskStore((s) => s.createLabel);
  const updateLabel = useTaskStore((s) => s.updateLabel);
  const mergeLabels = useTaskStore((s) => s.mergeLabels);
  const deleteLabel = useTaskStore((s) => s.deleteLabel);

  const language = useSettingsStore((s) => s.language);
  const t = getT(language);

  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(LABEL_COLORS[0]);
  const [mergingId, setMergingId] = useState<string | null>(null);
  const [targetId, setTargetId] = useState<string>('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await createLabel(newName.trim(), newColor);
    setNewName('');
  };

  return (
    <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-4">
      <h2 className="text-base font-bold text-primary flex items-center gap-2">
        <Tag className="w-4 h-4 accent-text" />
        <span>{t.customization.labelsManagerTitle}</span>
      </h2>

      <form onSubmit={handleCreate} className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder={t.actions.addLabel}
          className="flex-1 min-w-[160px] min-h-[42px] px-3 rounded-xl bg-elevated border border-subtle text-xs sm:text-sm text-primary"
        />
        <input
          type="color"
          value={newColor}
          onChange={(e) => setNewColor(e.target.value)}
          aria-label="New label color"
          className="w-10 h-10 rounded-xl border border-subtle bg-elevated cursor-pointer p-1"
        />
        <button
          type="submit"
          className="min-h-[42px] px-4 rounded-xl accent-soft-bg text-xs font-bold flex items-center gap-1"
        >
          <Plus className="w-4 h-4" />
          <span>{t.actions.addLabel}</span>
        </button>
      </form>

      {labels.length === 0 ? (
        <p className="text-xs text-muted">{t.customization.noLabels}</p>
      ) : (
        <div className="space-y-2">
          {labels.map((lbl) => {
            const otherLabels = labels.filter((o) => o.id !== lbl.id);
            const isMerging = mergingId === lbl.id;
            return (
              <div
                key={lbl.id}
                className="p-2.5 rounded-2xl bg-elevated border border-subtle space-y-2"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="color"
                    value={lbl.color}
                    onChange={(e) => updateLabel(lbl.id, { color: e.target.value })}
                    aria-label={`${lbl.name} color`}
                    className="w-8 h-8 rounded-lg border border-subtle bg-surface cursor-pointer p-0.5 shrink-0"
                  />
                  <input
                    type="text"
                    value={lbl.name}
                    onChange={(e) => updateLabel(lbl.id, { name: e.target.value })}
                    aria-label={`Rename ${lbl.name}`}
                    className="flex-1 min-w-[120px] min-h-[38px] px-2.5 rounded-lg bg-surface border border-subtle text-xs sm:text-sm font-semibold text-primary"
                  />

                  {otherLabels.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isMerging) {
                          setMergingId(null);
                        } else {
                          setMergingId(lbl.id);
                          setTargetId(otherLabels[0].id);
                        }
                      }}
                      className="min-h-[38px] px-2.5 rounded-lg bg-surface border border-subtle text-xs font-semibold text-secondary flex items-center gap-1"
                    >
                      <GitMerge className="w-3.5 h-3.5 accent-text" />
                      <span>{t.customization.mergeInto}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => deleteLabel(lbl.id)}
                    aria-label={`${t.actions.delete} ${lbl.name}`}
                    className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center text-muted hover:text-rose-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {isMerging && otherLabels.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-subtle">
                    <select
                      value={targetId}
                      onChange={(e) => setTargetId(e.target.value)}
                      className="flex-1 min-w-[140px] min-h-[36px] px-2.5 rounded-lg bg-surface border border-subtle text-xs text-primary"
                    >
                      {otherLabels.map((o) => (
                        <option key={o.id} value={o.id}>
                          @{o.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!targetId) return;
                        await mergeLabels(lbl.id, targetId);
                        setMergingId(null);
                      }}
                      className="min-h-[36px] px-3 rounded-lg accent-bg text-xs font-bold"
                    >
                      {t.customization.mergeConfirm}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
