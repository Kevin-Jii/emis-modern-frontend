import type {
  AssessmentDefinition,
  AssessmentField,
  AssessmentOption,
  AssessmentScore,
  AssessmentValues
} from './assessment-types';
import {dailySystemAssessmentDefinition} from './daily-system-definition';
import {standaloneAssessmentDefinitions} from './scale-definitions';

const controlledKeys = new Set([
  'recordId', 'id', 'projectId', 'formType', 'emgSeq', 'emgSeqStr', 'version', 'fields',
  'departmentId', 'ownerUserId', 'status', 'createTime', 'updateTime', 'xtpgSeq', 'pgId', 'gcsSeq'
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function isPrimitive(value: unknown): value is string | number | boolean | null | undefined {
  return value === null || value === undefined || ['string', 'number', 'boolean'].includes(typeof value);
}

export const assessmentDefinitions: AssessmentDefinition[] = [
  dailySystemAssessmentDefinition,
  ...standaloneAssessmentDefinitions
];

export const assessmentDefinitionMap = new Map(assessmentDefinitions.map((item) => [item.kind, item]));

export function recordFields(record: Record<string, unknown>): AssessmentValues {
  const result: AssessmentValues = {};
  if (isRecord(record.fields)) {
    for (const [key, value] of Object.entries(record.fields)) {
      if (isPrimitive(value) || (Array.isArray(value) && value.every(isPrimitive))) {
        result[key] = value as AssessmentValues[string];
      }
    }
  }
  for (const [key, value] of Object.entries(record)) {
    if (controlledKeys.has(key) || result[key] !== undefined) continue;
    if (isPrimitive(value) || (Array.isArray(value) && value.every(isPrimitive))) {
      result[key] = value as AssessmentValues[string];
    }
  }
  return result;
}

export function allDefinitionFields(definition: AssessmentDefinition): AssessmentField[] {
  return definition.sections.flatMap((section) => section.fields);
}

export function hydrateAssessmentValues(
  definition: AssessmentDefinition,
  source: AssessmentValues
): AssessmentValues {
  const result: AssessmentValues = {...source};
  for (const field of allDefinitionFields(definition)) {
    if (field.type === 'checkbox-group') {
      const value = source[field.key];
      result[field.key] = Array.isArray(value)
        ? value.map(String)
        : String(value ?? '').split(',').map((item) => item.trim()).filter(Boolean);
    }
  }
  return result;
}

export function serializeAssessmentValues(values: AssessmentValues): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    if (controlledKeys.has(key) || key.startsWith('nrsCriterion_') || value === undefined) continue;
    if (Array.isArray(value)) {
      result[key] = value.map(String).filter(Boolean).join(',');
      continue;
    }
    if (!isPrimitive(value)) {
      throw new Error(`字段 ${key} 包含后端不接受的嵌套对象`);
    }
    result[key] = value;
  }
  return result;
}

export function optionScore(options: AssessmentOption[] | undefined, value: unknown) {
  const match = options?.find((option) => option.value === String(value ?? ''));
  return match?.score ?? 0;
}

export function numberValue(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function sumNumericFields(values: AssessmentValues, keys: string[]) {
  return keys.reduce((sum, key) => sum + numberValue(values[key]), 0);
}

export function sumSelectedOptions(values: AssessmentValues, fields: AssessmentField[]) {
  return fields.reduce((sum, field) => {
    const value = values[field.key];
    if (Array.isArray(value)) {
      return sum + value.reduce((fieldSum, item) => fieldSum + optionScore(field.options, item), 0);
    }
    const selected = String(value ?? '').split(',').filter(Boolean);
    return sum + selected.reduce((fieldSum, item) => fieldSum + optionScore(field.options, item), 0);
  }, 0);
}

export function hasAssessmentInput(definition: AssessmentDefinition, values: AssessmentValues) {
  return allDefinitionFields(definition).some((field) => {
    if (field.readonly || field.key === definition.timestampKey || ['crtDat', 'hlDate', 'pgDate', 'morsePfsj'].includes(field.key)) {
      return false;
    }
    const value = values[field.key];
    return Array.isArray(value) ? value.length > 0 : value !== undefined && value !== null && String(value).trim() !== '';
  });
}

export function scoreText(score: AssessmentScore) {
  if (score === null || score === undefined || score === '') return '未计分';
  return typeof score === 'number' ? `${score} 分` : score;
}
