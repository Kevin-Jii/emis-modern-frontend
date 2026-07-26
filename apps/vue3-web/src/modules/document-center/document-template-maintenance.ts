import type {TemplateStatus} from './document-center-api';

export type DocumentTemplateMaintenanceMode = 'type' | 'department';
export type DocumentTemplateMaintenanceKey = string | number;

export type DocumentTemplateMaintenanceFilter = {
  key: string;
  label: string;
  count?: number;
  disabled?: boolean;
};

export type DocumentTemplateMaintenanceRow = {
  id: DocumentTemplateMaintenanceKey;
  code: string;
  name: string;
  sortOrder?: number | null;
  departmentName?: string;
  templateType?: string;
  documentType?: string;
  status: TemplateStatus | string;
  enabled?: boolean;
  version?: number;
  paperSize?: string;
  updatedBy?: string;
  updatedAt?: string;
};

export type DocumentTemplateMaintenanceQuery = {
  mode: DocumentTemplateMaintenanceMode;
  filterKey: string;
  keyword: string;
  pageNum: number;
  pageSize: number;
};

export type DocumentTemplateMaintenanceStatusChange = {
  row: DocumentTemplateMaintenanceRow;
  enabled: boolean;
};

export function templateMaintenanceKey(value: DocumentTemplateMaintenanceKey) {
  return `${typeof value}:${String(value)}`;
}

export function isTemplateMaintenanceRowEnabled(row: DocumentTemplateMaintenanceRow) {
  if (typeof row.enabled === 'boolean') return row.enabled;
  return ['1', 'ACTIVE', 'ENABLED', 'PUBLISHED'].includes(String(row.status).toUpperCase());
}

export function formatTemplateMaintenanceDate(value?: string) {
  const normalized = String(value || '').trim();
  if (!normalized) return '--';
  return normalized.replace('T', ' ').replace(/Z$/, '').slice(0, 16);
}

export function withAllTemplateMaintenanceFilter(
  filters: DocumentTemplateMaintenanceFilter[],
  total: number,
  allLabel = '全部'
) {
  const all = filters.find(item => item.key === 'all');
  const remaining = filters.filter(item => item.key !== 'all');
  return [
    {
      key: 'all',
      label: all?.label || allLabel,
      count: all?.count ?? Math.max(0, total),
      disabled: all?.disabled
    },
    ...remaining
  ];
}
