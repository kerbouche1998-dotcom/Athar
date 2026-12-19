import type {
  CustomFieldDefinition,
  CustomFieldOption,
  CustomFieldValue,
  Language,
  Task,
} from '../types';

export function isFieldVisibleForProject(
  field: CustomFieldDefinition,
  projectId: string | null | undefined
): boolean {
  if (!field.projectIds || field.projectIds.length === 0) return true;
  if (!projectId) return false;
  return field.projectIds.includes(projectId);
}

export function getFieldsForProject(
  fields: CustomFieldDefinition[],
  projectId: string | null | undefined
): CustomFieldDefinition[] {
  return [...fields]
    .filter((f) => isFieldVisibleForProject(f, projectId))
    .sort((a, b) => a.order - b.order);
}

export function hasCustomFieldValue(
  field: CustomFieldDefinition,
  value: CustomFieldValue | undefined
): boolean {
  if (value === undefined || value === null) return false;
  if (field.type === 'checkbox') return value === true;
  if (field.type === 'multi_select') return Array.isArray(value) && value.length > 0;
  if (field.type === 'number' || field.type === 'rating') {
    return typeof value === 'number' && !Number.isNaN(value) && value !== 0;
  }
  return String(value).trim().length > 0;
}

export function getOptionById(
  field: CustomFieldDefinition,
  optionId: string
): CustomFieldOption | undefined {
  return field.options.find((opt) => opt.id === optionId);
}

export function formatCustomFieldDisplay(
  field: CustomFieldDefinition,
  value: CustomFieldValue | undefined,
  lang: Language
): string {
  if (!hasCustomFieldValue(field, value)) return '';
  switch (field.type) {
    case 'checkbox':
      return value === true ? (lang === 'ar' ? 'نعم' : 'Yes') : '';
    case 'rating':
      return `${Number(value)}/5 ★`;
    case 'single_select': {
      const opt = getOptionById(field, String(value));
      return opt ? opt.label : String(value);
    }
    case 'multi_select': {
      const ids = Array.isArray(value) ? value : [];
      return ids
        .map((id) => getOptionById(field, id)?.label ?? id)
        .filter(Boolean)
        .join('، ');
    }
    case 'number':
      return String(value);
    case 'date':
      return String(value);
    case 'url': {
      const raw = String(value).trim();
      return raw.replace(/^https?:\/\//i, '').slice(0, 28);
    }
    default:
      return String(value).trim();
  }
}

export function getCustomFieldChipColor(
  field: CustomFieldDefinition,
  value: CustomFieldValue | undefined
): string | null {
  if (field.type === 'single_select' && typeof value === 'string') {
    return getOptionById(field, value)?.color ?? null;
  }
  if (field.type === 'multi_select' && Array.isArray(value) && value.length > 0) {
    return getOptionById(field, value[0])?.color ?? null;
  }
  return null;
}

export function matchesCustomFieldCondition(
  field: CustomFieldDefinition,
  rawValue: CustomFieldValue | undefined,
  operator: string,
  expected: string | number | boolean | null | undefined
): boolean {
  const isSet = hasCustomFieldValue(field, rawValue);
  if (operator === 'is_set') return isSet;
  if (operator === 'is_empty') return !isSet;
  if (!isSet) return false;

  if (field.type === 'number' || field.type === 'rating') {
    const numVal = Number(rawValue);
    const expNum = Number(expected);
    if (Number.isNaN(numVal) || Number.isNaN(expNum)) return false;
    if (operator === 'equals' || operator === 'is') return numVal === expNum;
    if (operator === 'gt' || operator === 'gte') return operator === 'gt' ? numVal > expNum : numVal >= expNum;
    if (operator === 'lt' || operator === 'lte') return operator === 'lt' ? numVal < expNum : numVal <= expNum;
  }

  if (field.type === 'checkbox') {
    const boolVal = rawValue === true;
    const expBool = expected === true || expected === 'true';
    return operator === 'is_not' ? boolVal !== expBool : boolVal === expBool;
  }

  if (field.type === 'multi_select') {
    const arr = Array.isArray(rawValue) ? rawValue : [];
    const expStr = String(expected ?? '');
    if (operator === 'includes' || operator === 'equals' || operator === 'is') {
      return arr.includes(expStr);
    }
    if (operator === 'excludes' || operator === 'is_not') {
      return !arr.includes(expStr);
    }
    if (operator === 'contains') {
      const q = expStr.toLowerCase();
      return arr.some((id) => (getOptionById(field, id)?.label ?? id).toLowerCase().includes(q));
    }
  }

  if (field.type === 'single_select') {
    const strVal = String(rawValue ?? '');
    const expStr = String(expected ?? '');
    if (operator === 'is' || operator === 'equals') return strVal === expStr;
    if (operator === 'is_not') return strVal !== expStr;
    if (operator === 'contains') {
      const lbl = getOptionById(field, strVal)?.label ?? strVal;
      return lbl.toLowerCase().includes(expStr.toLowerCase());
    }
  }

  if (field.type === 'date') {
    const d = String(rawValue ?? '');
    const exp = String(expected ?? '');
    if (operator === 'equals' || operator === 'is') return d === exp;
    if (operator === 'gt') return d > exp;
    if (operator === 'lt') return d < exp;
    if (operator === 'gte') return d >= exp;
    if (operator === 'lte') return d <= exp;
  }

  const textVal = String(rawValue ?? '').toLowerCase();
  const expText = String(expected ?? '').toLowerCase();
  if (operator === 'equals' || operator === 'is') return textVal === expText;
  if (operator === 'is_not') return textVal !== expText;
  if (operator === 'contains') return textVal.includes(expText);
  return false;
}

export function compareTaskCustomFieldValues(
  a: Task,
  b: Task,
  field: CustomFieldDefinition
): number {
  const va = a.customFields?.[field.id];
  const vb = b.customFields?.[field.id];
  const hasA = hasCustomFieldValue(field, va);
  const hasB = hasCustomFieldValue(field, vb);
  if (!hasA && !hasB) return 0;
  if (!hasA) return 1;
  if (!hasB) return -1;

  if (field.type === 'number' || field.type === 'rating') {
    return Number(va) - Number(vb);
  }
  if (field.type === 'checkbox') {
    return (va === true ? 0 : 1) - (vb === true ? 0 : 1);
  }
  if (field.type === 'single_select') {
    const la = getOptionById(field, String(va))?.label ?? String(va);
    const lb = getOptionById(field, String(vb))?.label ?? String(vb);
    return la.localeCompare(lb);
  }
  if (field.type === 'multi_select') {
    const la = Array.isArray(va) ? va.map((id) => getOptionById(field, id)?.label ?? id).join(',') : '';
    const lb = Array.isArray(vb) ? vb.map((id) => getOptionById(field, id)?.label ?? id).join(',') : '';
    return la.localeCompare(lb);
  }
  return String(va).localeCompare(String(vb));
}

export function getCustomFieldGroupKey(
  task: Task,
  field: CustomFieldDefinition,
  lang: Language
): { key: string; label: string } {
  const val = task.customFields?.[field.id];
  if (!hasCustomFieldValue(field, val)) {
    return {
      key: '__empty__',
      label: lang === 'ar' ? 'غير محدد' : 'Unset',
    };
  }
  if (field.type === 'single_select') {
    const id = String(val);
    return {
      key: id,
      label: getOptionById(field, id)?.label ?? id,
    };
  }
  if (field.type === 'multi_select' && Array.isArray(val) && val.length > 0) {
    const firstId = val[0];
    return {
      key: firstId,
      label: getOptionById(field, firstId)?.label ?? firstId,
    };
  }
  const formatted = formatCustomFieldDisplay(field, val, lang);
  return {
    key: String(val),
    label: formatted,
  };
}
