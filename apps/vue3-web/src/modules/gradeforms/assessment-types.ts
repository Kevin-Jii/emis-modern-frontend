export type AssessmentValue = string | number | boolean | null | undefined | string[];
export type AssessmentValues = Record<string, AssessmentValue>;

export type AssessmentOption = {
  label: string;
  value: string;
  score?: number;
  detail?: string;
};

export type AssessmentFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'datetime'
  | 'radio'
  | 'select'
  | 'checkbox-group'
  | 'boolean'
  | 'blocked'
  | 'score-scale';

export type AssessmentField = {
  key: string;
  label: string;
  type: AssessmentFieldType;
  options?: AssessmentOption[];
  placeholder?: string;
  required?: boolean;
  readonly?: boolean;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  message?: string;
  wide?: boolean;
  showWhen?: {key: string; values: Array<string | number | boolean>};
};

export type AssessmentSection = {
  key: string;
  title: string;
  fields: AssessmentField[];
  note?: string;
};

export type AssessmentRisk = {
  level: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
  measures?: string;
};

export type AssessmentScore = number | string | null;

export type AssessmentDefinition = {
  kind: string;
  legacyFormKey: string;
  title: string;
  shortTitle: string;
  category: '综合评估' | '基础能力' | '风险评估' | '专科评分';
  timestampKey: string;
  scoreField?: string;
  sections: AssessmentSection[];
  prepareValues?: (values: AssessmentValues) => AssessmentValues;
  calculateScore?: (values: AssessmentValues) => AssessmentScore;
  calculateRisk?: (score: AssessmentScore, values: AssessmentValues) => AssessmentRisk | null;
  validate?: (values: AssessmentValues) => string | null;
  blockedActions?: Array<{
    key: 'print' | 'signature';
    label: string;
    message: string;
  }>;
};

export type AssessmentRecordPermissions = {
  query: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
};
