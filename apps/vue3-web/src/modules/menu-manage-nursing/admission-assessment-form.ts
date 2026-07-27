import admissionAssessmentTemplate from '../../../../../docs/dynamic-forms/admission-nursing-assessment-form.json';
import {
  DEFAULT_FORM_SETTINGS,
  flattenFormFields,
  normalizeFormFields,
  type DynamicFormDefinition,
  type DynamicFormField,
  type DynamicFormSettings,
  type DynamicFormTableRow,
  type DynamicFormValue,
  type DynamicFormValues
} from '../dynamic-form-designer/dynamic-form-types';
import type {NursingRecord} from './nursing-api';

type AdmissionAssessmentTemplate = {
  code: string;
  name: string;
  description: string;
  fields: DynamicFormField[];
  settings: Partial<DynamicFormSettings>;
};

const template = admissionAssessmentTemplate as unknown as AdmissionAssessmentTemplate;
const fields = normalizeFormFields(template.fields);
const settings: DynamicFormSettings = {...DEFAULT_FORM_SETTINGS, ...template.settings};
const inputFields = flattenFormFields(fields).filter(field => !['section', 'divider', 'layout'].includes(field.type));

export const admissionNursingAssessmentForm: DynamicFormDefinition = {
  id: 'builtin_admission_nursing_assessment',
  projectId: '',
  code: template.code,
  name: template.name,
  description: template.description,
  status: 'published',
  draftVersion: 1,
  publishedVersion: 1,
  fields,
  settings,
  versions: [],
  createdAt: '',
  updatedAt: '',
  updatedBy: 'system'
};

export function mapAdmissionAssessmentRecord(
  record: NursingRecord,
  fallbackAssessorName = ''
): DynamicFormValues {
  const source = unwrapLegacyRecord(record);
  const values: DynamicFormValues = {};

  for (const field of inputFields) {
    if (!Object.prototype.hasOwnProperty.call(source, field.key)) continue;
    values[field.key] = normalizeValue(field, source[field.key]);
  }

  if (!String(values.homeDate ?? '').trim() && record.RSSJ !== undefined && record.RSSJ !== null) {
    values.homeDate = String(record.RSSJ);
  }

  const scores = parseScoreRecord(source.pfjl);
  assignScore(values, 'bradenScore', scores.score_Braden, scores.score_BradenQs, scores.score_NSARS);
  assignScore(values, 'fallRiskScore', scores.score_DD);
  assignScore(values, 'painScore', scores.score_TT);

  const assessorName = String(values.createName ?? '').trim();
  if (!assessorName && fallbackAssessorName.trim()) values.createName = fallbackAssessorName.trim();

  return values;
}

function unwrapLegacyRecord(record: NursingRecord): NursingRecord {
  for (const key of ['RYHLPG', 'ryhlpg', 'assessment']) {
    const nested = record[key];
    if (isRecord(nested)) return {...record, ...nested};
  }
  return record;
}

function normalizeValue(field: DynamicFormField, value: unknown): DynamicFormValue {
  if (field.type === 'number' || field.type === 'score' || field.type === 'face-score') return numericValue(value);
  if (field.type === 'checkbox' || field.type === 'image') return stringArrayValue(value);
  if (field.type === 'table') return tableRowsValue(value);
  if (field.type === 'switch') return Boolean(value);
  if (value === undefined || value === null) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function tableRowsValue(value: unknown): DynamicFormTableRow[] {
  const source = typeof value === 'string' && value.trim().startsWith('[') ? parseJson(value) : value;
  if (!Array.isArray(source)) return [];
  return source.filter(item => isRecord(item)).map(item => {
    return Object.fromEntries(Object.entries(item).map(([key, cell]) => {
      if (Array.isArray(cell)) return [key, cell.map(String)];
      if (typeof cell === 'number' || typeof cell === 'boolean' || cell === null) return [key, cell];
      return [key, String(cell ?? '')];
    }));
  });
}

function parseJson(value: string): unknown {
  try { return JSON.parse(value) as unknown; } catch { return value; }
}

function numericValue(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const text = String(value ?? '').trim();
  if (!text || text === '未评') return null;
  const number = Number(text.endsWith('分') ? text.slice(0, -1).trim() : text);
  return Number.isFinite(number) ? number : null;
}

function stringArrayValue(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(item => String(item).trim()).filter(Boolean);
  const text = String(value ?? '').trim();
  if (!text) return [];
  if (text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text) as unknown;
      if (Array.isArray(parsed)) return parsed.map(item => String(item).trim()).filter(Boolean);
    } catch {
      // Fall through to the legacy comma-delimited format.
    }
  }
  return text.split(/[,，]/).map(item => item.trim()).filter(Boolean);
}

function parseScoreRecord(value: unknown): NursingRecord {
  if (isRecord(value)) return value;
  if (typeof value !== 'string' || !value.trim()) return {};
  try {
    const parsed = JSON.parse(value) as unknown;
    return isRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function assignScore(
  values: DynamicFormValues,
  key: 'bradenScore' | 'fallRiskScore' | 'painScore',
  ...candidates: unknown[]
) {
  if (typeof values[key] === 'number') return;
  for (const candidate of candidates) {
    const score = numericValue(candidate);
    if (score !== null) {
      values[key] = score;
      return;
    }
  }
}

function isRecord(value: unknown): value is NursingRecord {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}
