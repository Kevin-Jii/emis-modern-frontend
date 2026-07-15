export type LegacyValue = string | number | boolean | null | undefined;

export type LegacyOption = {
  infocode?: LegacyValue;
  info?: string;
  remark?: string;
  extendtype?: string;
  [key: string]: unknown;
};

export type DoubleBindData = {
  wordvalue?: LegacyValue;
  valuename?: string;
  wordArr?: LegacyValue[];
  [key: string]: unknown;
};

export type DateRangeValue = {
  start: string;
  end: string;
};

export type PaginationConfig = {
  total: number;
  currentPage?: number;
  pageNum?: number;
  pageSize: number;
};

export type SearchPageConfig = {
  total: number;
  pageNum: number;
  pageSize: number;
};

export type SearchResult = {
  data?: Record<string, unknown>[];
  page?: {total?: number};
};

export type FormOption = {
  infocode?: LegacyValue;
  info?: string;
  label?: string;
  value?: LegacyValue;
  [key: string]: unknown;
};

export type FormField = {
  key?: string;
  name?: string;
  required?: boolean;
  options?: FormOption[];
  explain?: {label?: string; key?: string};
  [key: string]: unknown;
};

export type PrintTableHead = {
  prop: string;
  label: string;
  width?: string;
};

export type NrsOptionGroup = {
  label: string;
  options: LegacyOption[];
};

export const optionValue = (option: LegacyOption, valueField = 'infocode'): LegacyValue => option[valueField] as LegacyValue;

export const optionLabel = (option: LegacyOption, labelField = 'info'): string => {
  const value = option[labelField];
  return value === null || value === undefined ? '' : String(value);
};

export const valueKey = (value: LegacyValue): string => value === null || value === undefined ? '' : String(value);

export const toValueArray = (value: LegacyValue | LegacyValue[] | undefined): LegacyValue[] => {
  if (Array.isArray(value)) return value;
  if (value === null || value === undefined || value === '') return [];
  return String(value).split(',').filter(Boolean);
};
