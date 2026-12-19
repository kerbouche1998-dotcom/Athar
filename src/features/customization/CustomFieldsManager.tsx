import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  Plus,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { createId } from '../../db/database';
import { getT } from '../../i18n/translations';
import { ACCENT_PRESETS, useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { CustomFieldOption, CustomFieldType } from '../../types';

const FIELD_TYPES: CustomFieldType[] = [
  'text',
  'number',
  'single_select',
  'multi_select',
  'date',
  'checkbox',
  'url',
  'rating',
];

export function CustomFieldsManager() {
  const customFields = useTaskStore((s) => s.customFields);
  const projects = useTaskStore((s) => s.projects);
  const createCustomField = useTaskStore((s) => s.createCustomField);
  const updateCustomField = useTaskStore((s) => s.updateCustomField);
  const moveCustomField = useTaskStore((s) => s.moveCustomField);
  const deleteCustomField = useTaskStore((s) => s.deleteCustomField);

  const language = useSettingsStore((s) => s.language);
  const t = getT(language);

  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<CustomFieldType>('text');
  const [newShowOnCard, setNewShowOnCard] = useState(true);
  const [newScopeGlobal, setNewScopeGlobal] = useState(true);
  const [newProjectIds, setNewProjectIds] = useState<string[]>([]);
  const [newOptions, setNewOptions] = useState<CustomFieldOption[]>([
    { id: createId('opt'), label: language === 'ar' ? 'خيار ١' : 'Option 1', color: '#0f766e' },
    { id: createId('opt'), label: language === 'ar' ? 'خيار ٢' : 'Option 2', color: '#2563eb' },
  ]);
  const [expandedFieldId, setExpandedFieldId] = useState<string | null>(null);

  const isSelectType = (type: CustomFieldType) =>
    type === 'single_select' || type === 'multi_select';

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await createCustomField({
      name: newName.trim(),
      type: newType,
      projectIds: newScopeGlobal ? [] : newProjectIds,
      options: isSelectType(newType)
        ? newOptions.filter((o) => o.label.trim().length > 0)
        : [],
      showOnCard: newShowOnCard,
      isSample: false,
    });
    setNewName('');
    setNewType('text');
    setNewScopeGlobal(true);
    setNewProjectIds([]);
  };

  return (
    <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-4">
      <h2 className="text-base font-bold text-primary flex items-center gap-2">
        <SlidersHorizontal className="w-4 h-4 accent-text" />
        <span>{t.customFields.settingsTitle}</span>
      </h2>

      {/* Existing Custom Fields */}
      {customFields.length === 0 ? (
        <p className="text-xs text-muted">{t.customFields.noFields}</p>
      ) : (
        <div className="space-y-2">
          {customFields.map((field, idx) => {
            const expanded = expandedFieldId === field.id;
            return (
              <div
                key={field.id}
                className="rounded-2xl bg-elevated border border-subtle p-3 space-y-2.5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={field.name}
                    onChange={(e) => updateCustomField(field.id, { name: e.target.value })}
                    aria-label={`${t.customFields.fieldName} ${field.name}`}
                    className="flex-1 min-w-[140px] min-h-[40px] px-3 rounded-xl bg-surface border border-subtle text-sm font-semibold text-primary"
                  />
                  <span className="px-2.5 py-1 rounded-lg bg-surface border border-subtle text-[11px] font-medium text-secondary">
                    {t.customFields.types[field.type]}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveCustomField(field.id, -1)}
                      disabled={idx === 0}
                      aria-label={`Move ${field.name} up`}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-muted hover:text-primary disabled:opacity-30"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveCustomField(field.id, 1)}
                      disabled={idx === customFields.length - 1}
                      aria-label={`Move ${field.name} down`}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-muted hover:text-primary disabled:opacity-30"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedFieldId(expanded ? null : field.id)}
                      className="min-h-[38px] px-2.5 rounded-lg bg-surface border border-subtle text-xs font-medium text-secondary"
                    >
                      {t.actions.edit}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCustomField(field.id)}
                      aria-label={`${t.actions.delete} ${field.name}`}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-muted hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="pt-2 border-t border-subtle space-y-3">
                    <label className="flex items-center gap-2 text-xs text-primary cursor-pointer min-h-[36px]">
                      <input
                        type="checkbox"
                        checked={field.showOnCard}
                        onChange={(e) =>
                          updateCustomField(field.id, { showOnCard: e.target.checked })
                        }
                        className="w-4 h-4 accent-[var(--accent)]"
                      />
                      <span>{t.customFields.showOnCard}</span>
                    </label>

                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold text-muted block">
                        {t.customFields.scopeLabel}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateCustomField(field.id, { projectIds: [] })}
                          className={`min-h-[36px] px-3 rounded-xl text-xs font-medium border ${
                            field.projectIds.length === 0
                              ? 'accent-soft-bg border-[var(--accent)]'
                              : 'bg-surface border-subtle text-secondary'
                          }`}
                        >
                          {t.customFields.scopeGlobal}
                        </button>
                        {projects
                          .filter((p) => !p.archived)
                          .map((proj) => {
                            const active = field.projectIds.includes(proj.id);
                            return (
                              <button
                                key={proj.id}
                                type="button"
                                onClick={() => {
                                  const next = active
                                    ? field.projectIds.filter((id) => id !== proj.id)
                                    : [...field.projectIds, proj.id];
                                  updateCustomField(field.id, { projectIds: next });
                                }}
                                className={`min-h-[36px] px-3 rounded-xl text-xs font-medium border ${
                                  active
                                    ? 'accent-soft-bg border-[var(--accent)]'
                                    : 'bg-surface border-subtle text-secondary'
                                }`}
                              >
                                {proj.name}
                              </button>
                            );
                          })}
                      </div>
                    </div>

                    {isSelectType(field.type) && (
                      <div className="space-y-2">
                        <span className="text-[11px] font-semibold text-muted block">
                          {t.customFields.optionsLabel}
                        </span>
                        {field.options.map((opt) => (
                          <div key={opt.id} className="flex items-center gap-2">
                            <input
                              type="color"
                              value={opt.color}
                              onChange={(e) =>
                                updateCustomField(field.id, {
                                  options: field.options.map((o) =>
                                    o.id === opt.id ? { ...o, color: e.target.value } : o
                                  ),
                                })
                              }
                              className="w-8 h-8 rounded border-0 bg-transparent cursor-pointer"
                            />
                            <input
                              type="text"
                              value={opt.label}
                              onChange={(e) =>
                                updateCustomField(field.id, {
                                  options: field.options.map((o) =>
                                    o.id === opt.id ? { ...o, label: e.target.value } : o
                                  ),
                                })
                              }
                              className="flex-1 min-h-[38px] px-3 rounded-lg bg-surface border border-subtle text-xs text-primary"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateCustomField(field.id, {
                                  options: field.options.filter((o) => o.id !== opt.id),
                                })
                              }
                              aria-label={`${t.actions.delete} ${opt.label}`}
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center text-muted hover:text-rose-500"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            updateCustomField(field.id, {
                              options: [
                                ...field.options,
                                {
                                  id: createId('opt'),
                                  label:
                                    language === 'ar'
                                      ? `خيار ${field.options.length + 1}`
                                      : `Option ${field.options.length + 1}`,
                                  color:
                                    ACCENT_PRESETS[field.options.length % ACCENT_PRESETS.length]
                                      .value,
                                },
                              ],
                            })
                          }
                          className="min-h-[36px] px-3 rounded-lg bg-surface border border-subtle text-xs font-semibold flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{t.customFields.addOption}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create New Custom Field */}
      <form
        onSubmit={handleCreate}
        className="p-3.5 rounded-2xl bg-elevated/70 border border-dashed border-subtle space-y-3"
      >
        <span className="text-xs font-bold text-primary flex items-center gap-1.5">
          <Plus className="w-3.5 h-3.5 accent-text" />
          <span>{t.customFields.addField}</span>
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={t.customFields.fieldName}
            className="min-h-[42px] px-3 rounded-xl bg-surface border border-subtle text-sm text-primary"
          />
          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value as CustomFieldType)}
            aria-label={t.customFields.fieldType}
            className="min-h-[42px] px-3 rounded-xl bg-surface border border-subtle text-sm text-primary"
          >
            {FIELD_TYPES.map((ft) => (
              <option key={ft} value={ft}>
                {t.customFields.types[ft]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setNewScopeGlobal(true)}
            className={`min-h-[36px] px-3 rounded-xl text-xs font-medium border ${
              newScopeGlobal
                ? 'accent-soft-bg border-[var(--accent)]'
                : 'bg-surface border-subtle text-secondary'
            }`}
          >
            {t.customFields.scopeGlobal}
          </button>
          <button
            type="button"
            onClick={() => setNewScopeGlobal(false)}
            className={`min-h-[36px] px-3 rounded-xl text-xs font-medium border ${
              !newScopeGlobal
                ? 'accent-soft-bg border-[var(--accent)]'
                : 'bg-surface border-subtle text-secondary'
            }`}
          >
            {t.customFields.scopeProjects}
          </button>

          <label className="flex items-center gap-1.5 text-xs text-secondary ms-auto cursor-pointer">
            <CheckSquare className="w-3.5 h-3.5 hidden" />
            <input
              type="checkbox"
              checked={newShowOnCard}
              onChange={(e) => setNewShowOnCard(e.target.checked)}
              className="w-4 h-4 accent-[var(--accent)]"
            />
            <span>{t.customFields.showOnCard}</span>
          </label>
        </div>

        {!newScopeGlobal && (
          <div className="flex flex-wrap gap-1.5">
            {projects
              .filter((p) => !p.archived)
              .map((proj) => {
                const active = newProjectIds.includes(proj.id);
                return (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() =>
                      setNewProjectIds(
                        active
                          ? newProjectIds.filter((id) => id !== proj.id)
                          : [...newProjectIds, proj.id]
                      )
                    }
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs border ${
                      active
                        ? 'accent-soft-bg border-[var(--accent)]'
                        : 'bg-surface border-subtle text-muted'
                    }`}
                  >
                    {proj.name}
                  </button>
                );
              })}
          </div>
        )}

        {isSelectType(newType) && (
          <div className="space-y-2 pt-1">
            <span className="text-[11px] font-semibold text-muted block">
              {t.customFields.optionsLabel}
            </span>
            {newOptions.map((opt) => (
              <div key={opt.id} className="flex items-center gap-2">
                <input
                  type="color"
                  value={opt.color}
                  onChange={(e) =>
                    setNewOptions(
                      newOptions.map((o) =>
                        o.id === opt.id ? { ...o, color: e.target.value } : o
                      )
                    )
                  }
                  className="w-8 h-8 rounded border-0 bg-transparent cursor-pointer"
                />
                <input
                  type="text"
                  value={opt.label}
                  onChange={(e) =>
                    setNewOptions(
                      newOptions.map((o) =>
                        o.id === opt.id ? { ...o, label: e.target.value } : o
                      )
                    )
                  }
                  placeholder={t.customFields.optionPlaceholder}
                  className="flex-1 min-h-[38px] px-3 rounded-lg bg-surface border border-subtle text-xs text-primary"
                />
                {newOptions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setNewOptions(newOptions.filter((o) => o.id !== opt.id))}
                    className="min-w-[34px] min-h-[34px] flex items-center justify-center text-muted hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setNewOptions([
                  ...newOptions,
                  {
                    id: createId('opt'),
                    label: '',
                    color: ACCENT_PRESETS[newOptions.length % ACCENT_PRESETS.length].value,
                  },
                ])
              }
              className="min-h-[36px] px-3 rounded-lg bg-surface border border-subtle text-xs font-medium"
            >
              + {t.customFields.addOption}
            </button>
          </div>
        )}

        <button
          type="submit"
          disabled={!newName.trim()}
          className="min-h-[42px] px-4 rounded-xl accent-bg text-xs font-bold disabled:opacity-40"
        >
          {t.customFields.addField}
        </button>
      </form>
    </section>
  );
}
