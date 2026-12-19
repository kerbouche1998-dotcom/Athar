import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Filter,
  Flag,
  Flame,
  Layers,
  Plus,
  Sparkles,
  Star,
  Target,
  Trash2,
} from 'lucide-react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { createId } from '../../db/database';
import { getPriorityLabel, getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type {
  CustomFieldDefinition,
  FilterCondition,
  FilterConditionField,
  FilterDueDateMode,
  FilterGroup,
  FilterGroupBy,
  FilterGroupOperator,
  FilterSortBy,
  Priority,
  SavedFilter,
} from '../../types';

const FILTER_ICONS = [
  { id: 'filter', Icon: Filter },
  { id: 'star', Icon: Star },
  { id: 'flame', Icon: Flame },
  { id: 'target', Icon: Target },
  { id: 'bookmark', Icon: Bookmark },
  { id: 'flag', Icon: Flag },
  { id: 'layers', Icon: Layers },
  { id: 'sparkles', Icon: Sparkles },
] as const;

const FILTER_COLORS = [
  '#0f766e',
  '#2563eb',
  '#7c3aed',
  '#dc2626',
  '#ea580c',
  '#059669',
  '#db2777',
  '#475569',
];

export function FilterIconBadge({
  icon,
  color,
  className = 'w-4 h-4',
}: {
  icon: string;
  color: string;
  className?: string;
}) {
  const entry = FILTER_ICONS.find((i) => i.id === icon) ?? FILTER_ICONS[0];
  const Icon = entry.Icon;
  return <Icon className={className} style={{ color }} />;
}

interface FilterBuilderSheetProps {
  open: boolean;
  onClose: () => void;
  editingFilter: SavedFilter | null;
  onSaved?: (filter: SavedFilter) => void;
}

function makeDefaultCondition(
  projectsCount: number,
  customFields: CustomFieldDefinition[]
): FilterCondition {
  return {
    id: createId('cond'),
    field: projectsCount > 0 ? 'priority' : customFields.length > 0 ? 'customField' : 'dueDate',
    operator: 'lte',
    value: 2,
    dueDateMode: 'today',
    customFieldId: customFields[0]?.id,
  };
}

function defaultConditionForField(
  field: FilterConditionField,
  projects: Array<{ id: string }>,
  labels: Array<{ id: string }>,
  customFields: CustomFieldDefinition[]
): FilterCondition {
  const id = createId('cond');
  switch (field) {
    case 'project':
      return { id, field, operator: 'is', value: projects[0]?.id ?? '' };
    case 'label':
      return { id, field, operator: 'includes', value: labels[0]?.id ?? '' };
    case 'priority':
      return { id, field, operator: 'is', value: 1 };
    case 'status':
      return { id, field, operator: 'is', value: 'active' };
    case 'dueDate':
      return { id, field, operator: 'is', dueDateMode: 'today', dateFrom: '', dateTo: '' };
    case 'hasReminder':
      return { id, field, operator: 'is', value: true };
    case 'hasSubtasks':
      return { id, field, operator: 'is', value: true };
    case 'estimatedDuration':
      return { id, field, operator: 'lte', value: 30 };
    case 'isRoutine':
      return { id, field, operator: 'is', value: true };
    case 'customField': {
      const cf = customFields[0];
      return {
        id,
        field,
        customFieldId: cf?.id ?? '',
        operator: cf?.type === 'checkbox' ? 'is' : 'is_set',
        value: cf?.type === 'checkbox' ? true : '',
      };
    }
  }
}

export function FilterBuilderSheet({
  open,
  onClose,
  editingFilter,
  onSaved,
}: FilterBuilderSheetProps) {
  const projects = useTaskStore((s) => s.projects);
  const labels = useTaskStore((s) => s.labels);
  const customFields = useTaskStore((s) => s.customFields);
  const createSavedFilter = useTaskStore((s) => s.createSavedFilter);
  const updateSavedFilter = useTaskStore((s) => s.updateSavedFilter);

  const language = useSettingsStore((s) => s.language);
  const priorityStyles = useSettingsStore((s) => s.priorityStyles);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);

  const [name, setName] = useState('');
  const [icon, setIcon] = useState('filter');
  const [color, setColor] = useState('#0f766e');
  const [rootOperator, setRootOperator] = useState<FilterGroupOperator>('AND');
  const [groups, setGroups] = useState<FilterGroup[]>([]);
  const [sortBy, setSortBy] = useState<FilterSortBy>('order');
  const [sortFieldId, setSortFieldId] = useState<string>('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [groupBy, setGroupBy] = useState<FilterGroupBy>('none');
  const [groupFieldId, setGroupFieldId] = useState<string>('');
  const [pinToSidebar, setPinToSidebar] = useState(false);
  const [pinToBottomNav, setPinToBottomNav] = useState(false);
  const [showOnToday, setShowOnToday] = useState(false);

  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      if (editingFilter) {
        setName(editingFilter.name);
        setIcon(editingFilter.icon);
        setColor(editingFilter.color);
        setRootOperator(editingFilter.rootOperator);
        setGroups(
          editingFilter.groups.length > 0
            ? editingFilter.groups.map((g) => ({
                ...g,
                conditions: g.conditions.map((c) => ({ ...c })),
              }))
            : [{ id: createId('grp'), operator: 'AND', conditions: [] }]
        );
        setSortBy(editingFilter.sortBy);
        setSortFieldId(editingFilter.sortFieldId ?? '');
        setSortDir(editingFilter.sortDir);
        setGroupBy(editingFilter.groupBy);
        setGroupFieldId(editingFilter.groupFieldId ?? '');
        setPinToSidebar(editingFilter.pinToSidebar);
        setPinToBottomNav(editingFilter.pinToBottomNav);
        setShowOnToday(editingFilter.showOnToday);
      } else {
        setName('');
        setIcon('filter');
        setColor('#0f766e');
        setRootOperator('AND');
        setGroups([
          {
            id: createId('grp'),
            operator: 'AND',
            conditions: [makeDefaultCondition(projects.length, customFields)],
          },
        ]);
        setSortBy('dueDate');
        setSortFieldId('');
        setSortDir('asc');
        setGroupBy('none');
        setGroupFieldId('');
        setPinToSidebar(true);
        setPinToBottomNav(false);
        setShowOnToday(false);
      }
    }
    wasOpenRef.current = open;
  }, [open, editingFilter, projects.length, customFields]);

  const activeProjects = projects.filter((p) => !p.archived);

  const updateGroup = (groupId: string, updater: (g: FilterGroup) => FilterGroup) => {
    setGroups((prev) => prev.map((g) => (g.id === groupId ? updater(g) : g)));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;

    const payload = {
      name: cleanName,
      icon,
      color,
      rootOperator,
      groups,
      sortBy,
      sortFieldId: sortBy === 'customField' ? sortFieldId || customFields[0]?.id || null : null,
      sortDir,
      groupBy,
      groupFieldId: groupBy === 'customField' ? groupFieldId || customFields[0]?.id || null : null,
      pinToSidebar,
      pinToBottomNav,
      showOnToday,
    };

    if (editingFilter) {
      await updateSavedFilter(editingFilter.id, payload);
      onSaved?.({ ...editingFilter, ...payload, updatedAt: new Date().toISOString() });
    } else {
      const created = await createSavedFilter(payload);
      onSaved?.(created);
    }
    onClose();
  };

  const renderCustomFieldConditionInputs = (
    groupId: string,
    cond: FilterCondition
  ) => {
    const selectedField =
      customFields.find((f) => f.id === cond.customFieldId) ?? customFields[0];
    if (!selectedField) {
      return (
        <span className="text-xs text-muted">{t.customFields.noFields}</span>
      );
    }

    const updateCond = (patch: Partial<FilterCondition>) =>
      updateGroup(groupId, (g) => ({
        ...g,
        conditions: g.conditions.map((c) => (c.id === cond.id ? { ...c, ...patch } : c)),
      }));

    const opOptions: Array<{ value: FilterCondition['operator']; label: string }> =
      selectedField.type === 'number' || selectedField.type === 'rating' || selectedField.type === 'date'
        ? [
            { value: 'equals', label: '=' },
            { value: 'gt', label: '>' },
            { value: 'gte', label: '≥' },
            { value: 'lt', label: '<' },
            { value: 'lte', label: '≤' },
            { value: 'is_set', label: language === 'ar' ? 'محدد' : 'Is set' },
            { value: 'is_empty', label: language === 'ar' ? 'فارغ' : 'Is empty' },
          ]
        : selectedField.type === 'multi_select'
          ? [
              { value: 'includes', label: language === 'ar' ? 'يتضمن' : 'Includes' },
              { value: 'excludes', label: language === 'ar' ? 'لا يتضمن' : 'Excludes' },
              { value: 'is_set', label: language === 'ar' ? 'محدد' : 'Is set' },
              { value: 'is_empty', label: language === 'ar' ? 'فارغ' : 'Is empty' },
            ]
          : selectedField.type === 'single_select'
            ? [
                { value: 'is', label: language === 'ar' ? 'يساوي' : 'Is' },
                { value: 'is_not', label: language === 'ar' ? 'لا يساوي' : 'Is not' },
                { value: 'is_set', label: language === 'ar' ? 'محدد' : 'Is set' },
                { value: 'is_empty', label: language === 'ar' ? 'فارغ' : 'Is empty' },
              ]
            : selectedField.type === 'checkbox'
              ? [
                  { value: 'is', label: language === 'ar' ? 'يساوي' : 'Is' },
                ]
              : [
                  { value: 'contains', label: language === 'ar' ? 'يحتوي' : 'Contains' },
                  { value: 'equals', label: language === 'ar' ? 'يساوي' : 'Equals' },
                  { value: 'is_set', label: language === 'ar' ? 'محدد' : 'Is set' },
                  { value: 'is_empty', label: language === 'ar' ? 'فارغ' : 'Is empty' },
                ];

    const needsValue = cond.operator !== 'is_set' && cond.operator !== 'is_empty';

    return (
      <div className="flex flex-wrap items-center gap-1.5 flex-1">
        <select
          value={selectedField.id}
          onChange={(e) => {
            const nextCf = customFields.find((f) => f.id === e.target.value);
            updateCond({
              customFieldId: e.target.value,
              operator: nextCf?.type === 'checkbox' ? 'is' : 'is_set',
              value: nextCf?.type === 'checkbox' ? true : '',
            });
          }}
          className="min-h-[38px] px-2.5 rounded-lg bg-surface border border-subtle text-xs text-primary"
        >
          {customFields.map((cf) => (
            <option key={cf.id} value={cf.id}>
              {cf.name}
            </option>
          ))}
        </select>

        <select
          value={opOptions.some((o) => o.value === cond.operator) ? cond.operator : opOptions[0].value}
          onChange={(e) =>
            updateCond({ operator: e.target.value as FilterCondition['operator'] })
          }
          className="min-h-[38px] px-2.5 rounded-lg bg-surface border border-subtle text-xs text-primary"
        >
          {opOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>

        {needsValue && (
          <>
            {(selectedField.type === 'single_select' || selectedField.type === 'multi_select') && (
              <select
                value={String(cond.value ?? '')}
                onChange={(e) => updateCond({ value: e.target.value })}
                className="min-h-[38px] px-2.5 rounded-lg bg-surface border border-subtle text-xs text-primary"
              >
                <option value="">--</option>
                {selectedField.options.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}

            {selectedField.type === 'checkbox' && (
              <select
                value={cond.value === false || cond.value === 'false' ? 'false' : 'true'}
                onChange={(e) => updateCond({ value: e.target.value === 'true' })}
                className="min-h-[38px] px-2.5 rounded-lg bg-surface border border-subtle text-xs text-primary"
              >
                <option value="true">{language === 'ar' ? 'نعم' : 'Checked'}</option>
                <option value="false">{language === 'ar' ? 'لا' : 'Unchecked'}</option>
              </select>
            )}

            {(selectedField.type === 'number' || selectedField.type === 'rating') && (
              <input
                type="number"
                min={selectedField.type === 'rating' ? 1 : undefined}
                max={selectedField.type === 'rating' ? 5 : undefined}
                value={cond.value === null || cond.value === undefined ? '' : String(cond.value)}
                onChange={(e) =>
                  updateCond({ value: e.target.value === '' ? '' : Number(e.target.value) })
                }
                className="w-24 min-h-[38px] px-2.5 rounded-lg bg-surface border border-subtle text-xs text-primary tabular-nums"
              />
            )}

            {selectedField.type === 'date' && (
              <input
                type="date"
                value={String(cond.value ?? '')}
                onChange={(e) => updateCond({ value: e.target.value })}
                className="min-h-[38px] px-2.5 rounded-lg bg-surface border border-subtle text-xs text-primary tabular-nums"
              />
            )}

            {(selectedField.type === 'text' || selectedField.type === 'url') && (
              <input
                type="text"
                value={String(cond.value ?? '')}
                onChange={(e) => updateCond({ value: e.target.value })}
                placeholder="..."
                className="min-w-[110px] flex-1 min-h-[38px] px-2.5 rounded-lg bg-surface border border-subtle text-xs text-primary"
              />
            )}
          </>
        )}
      </div>
    );
  };

  const renderConditionRow = (groupId: string, cond: FilterCondition) => {
    const updateCond = (patch: Partial<FilterCondition>) =>
      updateGroup(groupId, (g) => ({
        ...g,
        conditions: g.conditions.map((c) => (c.id === cond.id ? { ...c, ...patch } : c)),
      }));

    return (
      <div
        key={cond.id}
        className="p-2.5 rounded-xl bg-surface border border-subtle flex flex-wrap items-center gap-2"
      >
        {/* Field Selector */}
        <select
          value={cond.field}
          onChange={(e) => {
            const nextField = e.target.value as FilterConditionField;
            const fresh = defaultConditionForField(
              nextField,
              activeProjects,
              labels,
              customFields
            );
            updateGroup(groupId, (g) => ({
              ...g,
              conditions: g.conditions.map((c) => (c.id === cond.id ? fresh : c)),
            }));
          }}
          className="min-h-[38px] px-2.5 rounded-lg bg-elevated border border-subtle text-xs font-semibold text-primary"
        >
          {(Object.keys(t.savedFilters.fields) as FilterConditionField[]).map((fKey) => {
            if (fKey === 'customField' && (!flags.customFields || customFields.length === 0)) {
              return null;
            }
            if (fKey === 'isRoutine' && !flags.dailyRoutines) return null;
            return (
              <option key={fKey} value={fKey}>
                {t.savedFilters.fields[fKey]}
              </option>
            );
          })}
        </select>

        {/* Field-specific operator & value */}
        {cond.field === 'project' && (
          <>
            <select
              value={cond.operator}
              onChange={(e) => updateCond({ operator: e.target.value as 'is' | 'is_not' })}
              className="min-h-[38px] px-2 rounded-lg bg-elevated border border-subtle text-xs text-primary"
            >
              <option value="is">{language === 'ar' ? 'هو' : 'Is'}</option>
              <option value="is_not">{language === 'ar' ? 'ليس' : 'Is not'}</option>
            </select>
            <select
              value={String(cond.value ?? '')}
              onChange={(e) => updateCond({ value: e.target.value })}
              className="flex-1 min-w-[120px] min-h-[38px] px-2.5 rounded-lg bg-elevated border border-subtle text-xs text-primary"
            >
              <option value="">{t.nav.inbox}</option>
              {activeProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </>
        )}

        {cond.field === 'label' && (
          <>
            <select
              value={cond.operator}
              onChange={(e) =>
                updateCond({ operator: e.target.value as 'includes' | 'excludes' })
              }
              className="min-h-[38px] px-2 rounded-lg bg-elevated border border-subtle text-xs text-primary"
            >
              <option value="includes">{language === 'ar' ? 'يحتوي' : 'Includes'}</option>
              <option value="excludes">{language === 'ar' ? 'لا يحتوي' : 'Excludes'}</option>
            </select>
            <select
              value={String(cond.value ?? '')}
              onChange={(e) => updateCond({ value: e.target.value })}
              className="flex-1 min-w-[120px] min-h-[38px] px-2.5 rounded-lg bg-elevated border border-subtle text-xs text-primary"
            >
              {labels.map((l) => (
                <option key={l.id} value={l.id}>
                  @{l.name}
                </option>
              ))}
            </select>
          </>
        )}

        {cond.field === 'priority' && (
          <>
            <select
              value={cond.operator}
              onChange={(e) =>
                updateCond({
                  operator: e.target.value as 'is' | 'is_not' | 'lte' | 'gte',
                })
              }
              className="min-h-[38px] px-2 rounded-lg bg-elevated border border-subtle text-xs text-primary"
            >
              <option value="is">{language === 'ar' ? 'يساوي' : 'Is'}</option>
              <option value="is_not">{language === 'ar' ? 'لا يساوي' : 'Is not'}</option>
              <option value="lte">{language === 'ar' ? 'أعلى أو يساوي' : 'At least (!1..N)'}</option>
              <option value="gte">{language === 'ar' ? 'أدنى أو يساوي' : 'At most (N..!4)'}</option>
            </select>
            <select
              value={String(cond.value ?? 1)}
              onChange={(e) => updateCond({ value: Number(e.target.value) as Priority })}
              className="flex-1 min-w-[110px] min-h-[38px] px-2.5 rounded-lg bg-elevated border border-subtle text-xs text-primary"
            >
              {([1, 2, 3, 4] as Priority[]).map((p) => (
                <option key={p} value={p}>
                  {getPriorityLabel(p, language, priorityStyles)}
                </option>
              ))}
            </select>
          </>
        )}

        {cond.field === 'status' && (
          <>
            <select
              value={cond.operator}
              onChange={(e) => updateCond({ operator: e.target.value as 'is' | 'is_not' })}
              className="min-h-[38px] px-2 rounded-lg bg-elevated border border-subtle text-xs text-primary"
            >
              <option value="is">{language === 'ar' ? 'هو' : 'Is'}</option>
              <option value="is_not">{language === 'ar' ? 'ليس' : 'Is not'}</option>
            </select>
            <select
              value={String(cond.value ?? 'active')}
              onChange={(e) => updateCond({ value: e.target.value })}
              className="flex-1 min-w-[110px] min-h-[38px] px-2.5 rounded-lg bg-elevated border border-subtle text-xs text-primary"
            >
              <option value="active">{t.taskDetail.activeStatus}</option>
              <option value="completed">{t.taskDetail.completedStatus}</option>
              <option value="someday">{t.taskDetail.somedayStatus}</option>
              <option value="archived">{t.actions.archive}</option>
            </select>
          </>
        )}

        {cond.field === 'dueDate' && (
          <>
            <select
              value={cond.dueDateMode ?? 'today'}
              onChange={(e) => updateCond({ dueDateMode: e.target.value as FilterDueDateMode })}
              className="flex-1 min-w-[120px] min-h-[38px] px-2.5 rounded-lg bg-elevated border border-subtle text-xs text-primary"
            >
              {(Object.keys(t.savedFilters.dueModes) as FilterDueDateMode[]).map((mode) => (
                <option key={mode} value={mode}>
                  {t.savedFilters.dueModes[mode]}
                </option>
              ))}
            </select>
            {cond.dueDateMode === 'custom_range' && (
              <div className="flex items-center gap-1.5 w-full sm:w-auto">
                <input
                  type="date"
                  value={cond.dateFrom ?? ''}
                  onChange={(e) => updateCond({ dateFrom: e.target.value })}
                  className="min-h-[38px] px-2 rounded-lg bg-elevated border border-subtle text-xs text-primary tabular-nums"
                />
                <span className="text-xs text-muted">→</span>
                <input
                  type="date"
                  value={cond.dateTo ?? ''}
                  onChange={(e) => updateCond({ dateTo: e.target.value })}
                  className="min-h-[38px] px-2 rounded-lg bg-elevated border border-subtle text-xs text-primary tabular-nums"
                />
              </div>
            )}
          </>
        )}

        {(cond.field === 'hasReminder' ||
          cond.field === 'hasSubtasks' ||
          cond.field === 'isRoutine') && (
          <select
            value={cond.value === false || cond.value === 'false' ? 'false' : 'true'}
            onChange={(e) => updateCond({ value: e.target.value === 'true' })}
            className="flex-1 min-w-[100px] min-h-[38px] px-2.5 rounded-lg bg-elevated border border-subtle text-xs text-primary"
          >
            <option value="true">{language === 'ar' ? 'نعم' : 'Yes'}</option>
            <option value="false">{language === 'ar' ? 'لا' : 'No'}</option>
          </select>
        )}

        {cond.field === 'estimatedDuration' && (
          <>
            <select
              value={cond.operator}
              onChange={(e) =>
                updateCond({
                  operator: e.target.value as 'lte' | 'gte' | 'equals' | 'none',
                })
              }
              className="min-h-[38px] px-2 rounded-lg bg-elevated border border-subtle text-xs text-primary"
            >
              <option value="lte">≤</option>
              <option value="gte">≥</option>
              <option value="equals">=</option>
              <option value="none">{language === 'ar' ? 'غير محدد' : 'None'}</option>
            </select>
            {cond.operator !== 'none' && (
              <input
                type="number"
                min={1}
                value={Number(cond.value ?? 30)}
                onChange={(e) => updateCond({ value: Math.max(1, Number(e.target.value) || 15) })}
                className="w-20 min-h-[38px] px-2.5 rounded-lg bg-elevated border border-subtle text-xs text-primary tabular-nums"
              />
            )}
          </>
        )}

        {cond.field === 'customField' && renderCustomFieldConditionInputs(groupId, cond)}

        <button
          type="button"
          onClick={() =>
            updateGroup(groupId, (g) => ({
              ...g,
              conditions: g.conditions.filter((c) => c.id !== cond.id),
            }))
          }
          aria-label={t.actions.delete}
          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-muted hover:text-rose-500 ms-auto"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    );
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={editingFilter ? t.savedFilters.editFilter : t.savedFilters.newFilter}
      maxWidthClass="md:max-w-2xl"
    >
      <form onSubmit={handleSave} className="space-y-4">
        {/* Name, Icon, Color */}
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">
              {t.savedFilters.filterName}
            </span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={language === 'ar' ? 'مثلاً: مهام العمل العاجلة' : 'e.g. Urgent Work'}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-elevated border border-subtle text-sm font-semibold text-primary"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-muted block">
                {t.savedFilters.iconLabel}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {FILTER_ICONS.map(({ id, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setIcon(id)}
                    aria-label={id}
                    className={`min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center border ${
                      icon === id
                        ? 'accent-soft-bg border-[var(--accent)]'
                        : 'bg-elevated border-subtle text-muted'
                    }`}
                  >
                    <Icon className="w-4 h-4" style={icon === id ? { color } : undefined} />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-muted block">
                {t.savedFilters.colorLabel}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {FILTER_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    aria-label={c}
                    className={`w-8 h-8 rounded-full border-2 ${
                      color === c ? 'border-primary scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Root Operator */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-subtle">
          <div className="inline-flex p-1 rounded-xl bg-elevated border border-subtle">
            <button
              type="button"
              onClick={() => setRootOperator('AND')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold ${
                rootOperator === 'AND' ? 'bg-surface text-primary shadow-sm' : 'text-muted'
              }`}
            >
              {t.savedFilters.matchAllGroups}
            </button>
            <button
              type="button"
              onClick={() => setRootOperator('OR')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold ${
                rootOperator === 'OR' ? 'bg-surface text-primary shadow-sm' : 'text-muted'
              }`}
            >
              {t.savedFilters.matchAnyGroup}
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              setGroups((prev) => [
                ...prev,
                {
                  id: createId('grp'),
                  operator: 'AND',
                  conditions: [makeDefaultCondition(projects.length, customFields)],
                },
              ])
            }
            className="min-h-[38px] px-3 rounded-xl accent-soft-bg text-xs font-bold flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.savedFilters.addGroup}</span>
          </button>
        </div>

        {/* Condition Groups */}
        <div className="space-y-3">
          {groups.map((grp, idx) => (
            <div
              key={grp.id}
              className="p-3 rounded-2xl bg-elevated border border-subtle space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-primary">
                    {t.savedFilters.groupLabel} #{idx + 1}
                  </span>
                  <div className="inline-flex p-0.5 rounded-lg bg-surface border border-subtle">
                    <button
                      type="button"
                      onClick={() =>
                        updateGroup(grp.id, (g) => ({ ...g, operator: 'AND' }))
                      }
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                        grp.operator === 'AND' ? 'accent-bg' : 'text-muted'
                      }`}
                    >
                      {t.savedFilters.groupAll}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateGroup(grp.id, (g) => ({ ...g, operator: 'OR' }))
                      }
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                        grp.operator === 'OR' ? 'accent-bg' : 'text-muted'
                      }`}
                    >
                      {t.savedFilters.groupAny}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      updateGroup(grp.id, (g) => ({
                        ...g,
                        conditions: [
                          ...g.conditions,
                          makeDefaultCondition(projects.length, customFields),
                        ],
                      }))
                    }
                    className="min-h-[34px] px-2.5 rounded-lg bg-surface border border-subtle text-xs font-semibold text-primary flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5 accent-text" />
                    <span>{t.savedFilters.addCondition}</span>
                  </button>
                  {groups.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setGroups((prev) => prev.filter((g) => g.id !== grp.id))}
                      aria-label={t.actions.delete}
                      className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-muted hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                {grp.conditions.map((cond) => renderConditionRow(grp.id, cond))}
              </div>
            </div>
          ))}
        </div>

        {/* Sort & Group Options */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-subtle">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">{t.customFields.sortBy}</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as FilterSortBy)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-elevated border border-subtle text-xs text-primary"
            >
              <option value="order">{language === 'ar' ? 'الترتيب الافتراضي' : 'Manual order'}</option>
              <option value="dueDate">{t.taskDetail.dueDate}</option>
              <option value="priority">{t.taskDetail.priority}</option>
              <option value="title">{language === 'ar' ? 'العنوان' : 'Title'}</option>
              <option value="createdAt">{language === 'ar' ? 'تاريخ الإنشاء' : 'Created date'}</option>
              {flags.customFields && customFields.length > 0 && (
                <option value="customField">{t.savedFilters.fields.customField}</option>
              )}
            </select>
          </label>

          {sortBy === 'customField' && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted">
                {t.savedFilters.fields.customField}
              </span>
              <select
                value={sortFieldId || customFields[0]?.id || ''}
                onChange={(e) => setSortFieldId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-elevated border border-subtle text-xs text-primary"
              >
                {customFields.map((cf) => (
                  <option key={cf.id} value={cf.id}>
                    {cf.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">
              {language === 'ar' ? 'اتجاه الترتيب' : 'Direction'}
            </span>
            <select
              value={sortDir}
              onChange={(e) => setSortDir(e.target.value as 'asc' | 'desc')}
              className="w-full min-h-[42px] px-3 rounded-xl bg-elevated border border-subtle text-xs text-primary"
            >
              <option value="asc">{t.savedFilters.sortAsc}</option>
              <option value="desc">{t.savedFilters.sortDesc}</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">{t.customFields.groupBy}</span>
            <select
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value as FilterGroupBy)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-elevated border border-subtle text-xs text-primary"
            >
              <option value="none">{t.savedFilters.groupNone}</option>
              <option value="dueDate">{t.taskDetail.dueDate}</option>
              <option value="priority">{t.taskDetail.priority}</option>
              <option value="project">{t.taskDetail.project}</option>
              <option value="label">{t.taskDetail.labels}</option>
              {flags.customFields && customFields.length > 0 && (
                <option value="customField">{t.savedFilters.fields.customField}</option>
              )}
            </select>
          </label>

          {groupBy === 'customField' && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted">
                {t.savedFilters.fields.customField}
              </span>
              <select
                value={groupFieldId || customFields[0]?.id || ''}
                onChange={(e) => setGroupFieldId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-elevated border border-subtle text-xs text-primary"
              >
                {customFields.map((cf) => (
                  <option key={cf.id} value={cf.id}>
                    {cf.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {/* Pinning Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-subtle">
          <label className="flex items-center gap-2 p-2.5 rounded-xl bg-elevated border border-subtle text-xs font-semibold text-primary cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={pinToSidebar}
              onChange={(e) => setPinToSidebar(e.target.checked)}
              className="w-4 h-4 accent-[var(--accent)]"
            />
            <span>{t.savedFilters.pinToSidebar}</span>
          </label>

          <label className="flex items-center gap-2 p-2.5 rounded-xl bg-elevated border border-subtle text-xs font-semibold text-primary cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={pinToBottomNav}
              onChange={(e) => setPinToBottomNav(e.target.checked)}
              className="w-4 h-4 accent-[var(--accent)]"
            />
            <span>{t.savedFilters.pinToBottomNav}</span>
          </label>

          <label className="flex items-center gap-2 p-2.5 rounded-xl bg-elevated border border-subtle text-xs font-semibold text-primary cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={showOnToday}
              onChange={(e) => setShowOnToday(e.target.checked)}
              className="w-4 h-4 accent-[var(--accent)]"
            />
            <span>{t.savedFilters.showOnToday}</span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl bg-elevated text-sm font-semibold text-secondary"
          >
            {t.actions.cancel}
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-xl accent-bg text-sm font-bold"
          >
            {t.actions.save}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
}
