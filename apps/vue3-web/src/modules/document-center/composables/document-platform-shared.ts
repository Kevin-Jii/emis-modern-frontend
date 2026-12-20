import {DocumentCenterApiError, type DocumentCenterContext, type DocumentRecord, type DocumentStatus, type DocumentTemplate, type PaperSize, type TemplateStatus} from '../document-center-api';
import type {LocationQuery} from 'vue-router';
import type {AuthUser} from '@emis/shared-store';
import type {GradeformsMode} from '@emis/plugin-gradeforms/client';

export type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null; embedded?: boolean; templateDesignerOnly?: boolean};
export type ViewKey = 'workspace' | 'editor' | 'templates' | 'template-designer' | 'rendering';
export type TemplateDesignerRegion = 'body' | 'header' | 'footer';
export type EditorInsertTarget = 'document' | 'template';
export type PermissionAction = 'create' | 'delete' | 'update' | 'query' | 'import' | 'export';
export type PatientImportKind = 'vitals' | 'exam' | 'imaging';
export type PatientImportItem = {id: string; title: string; meta: string; summary: string; html: string};
export type DocumentTableOptions = {rows: number; cols: number; withHeaderRow: boolean};
export type TemplateLoadOptions = {refreshCatalog?: boolean};
export type TemplateSaveOptions = {updateRoute?: boolean; showSuccess?: boolean};
export type TemplateDesignerRouteSnapshot = {
  path: string;
  fullPath: string;
  templateId: number;
  templateCode: string;
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
};
export type TemplateInfoRequestSnapshot = {
  sequence: number;
  fullPath: string;
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
};
export const UNSAVED_DOCUMENT_MESSAGE = '文书还未保存，确定要刷新页面吗？';
export const UNSAVED_TEMPLATE_MESSAGE = '模板还未保存，确定要关闭吗？';
export const DEFAULT_TEMPLATE_BODY_HTML = '<article><h1 data-template-fixed-field="document-title">{{document.title}}</h1><p data-template-fixed-field="patient-summary"><strong>患者：</strong>{{patient.name}}　<strong>就诊号：</strong>{{patient.visitNo}}　<strong>记录日期：</strong>{{document.date}}</p><hr><h2 data-template-fixed-field="chief-complaint">主诉</h2><div>{{document.content}}</div><hr><p data-template-fixed-field="author-summary"><strong>记录医师：</strong>{{doctor.name}}　<strong>记录时间：</strong>{{document.date}}</p></article>';
export const DEFAULT_TEMPLATE_PRINT_CSS = 'body { font-family: serif; font-size: 14px; line-height: 1.7; }\nh1 { text-align: center; font-size: 22px; }';
export const DEFAULT_TEMPLATE_PROTECTED_FIELDS = [
  {id: 'document-title', label: '文书标题', kind: 'template', source: 'bodyHtml', locked: true, allowRemarks: false},
  {id: 'patient-summary', label: '患者信息', kind: 'template', source: 'bodyHtml', locked: true, allowRemarks: false},
  {id: 'chief-complaint', label: '主诉', kind: 'template', source: 'bodyHtml', locked: true, allowRemarks: false},
  {id: 'author-summary', label: '记录医师与时间', kind: 'template', source: 'bodyHtml', locked: true, allowRemarks: false}
] satisfies DocumentTemplate['protectedFields'];
export const SURGERY_KNOWLEDGE_PATTERN = /(?:手术|术式|手术编码|cm3|icd[-_ ]?9[-_ ]?pcs|operation|surgery|procedure)/i;
export const DISEASE_KNOWLEDGE_PATTERN = /(?:疾病|诊断|病种|icd[-_ ]?10|disease|diagnos)/i;
export const KNOWLEDGE_SEARCH_OPTION_LIMIT = 80;
export const KNOWLEDGE_CATEGORY_RESULT_LIMIT = 160;
export const GRADEFORM_MODES: GradeformsMode[] = ['braden', 'rating', 'sys-assess'];
export const permissionOptions: Array<{key: PermissionAction; label: string; bit: number}> = [
  {key: 'create', label: '增', bit: 1},
  {key: 'delete', label: '删', bit: 3},
  {key: 'update', label: '改', bit: 2},
  {key: 'query', label: '查', bit: 0},
  {key: 'import', label: '导入', bit: 5},
  {key: 'export', label: '导出', bit: 4}
];
export const templateRegionOptions: Array<{value: TemplateDesignerRegion; label: string}> = [
  {value: 'body', label: '正文'},
  {value: 'header', label: '页眉'},
  {value: 'footer', label: '页脚'}
];
export const commonTemplateTypes = [
  '门急诊病历', '急诊留观记录', '会诊记录', '病案首页', '入院记录', '出院记录', '住院医嘱', '手术记录',
  '检查记录', '检验记录', '病理报告', '病程记录', '首次病程', '日常病程', '体温单', '护理记录',
  '评估量表', '知情同意书', '出院小结', '死亡记录', '行业规范标准', '其他'
] as const;
export function errorText(error: unknown, fallback: string) { return error instanceof DocumentCenterApiError ? error.message : error instanceof Error ? error.message : fallback; }
export function statusLabel(status: TemplateStatus | DocumentStatus) { return {DRAFT: '草稿', PUBLISHED: '已发布', ARCHIVED: '已归档', FINAL: '已定稿', VOID: '已作废', RENDERING: '渲染中', READY: '可打印'}[status] || status; }
export function statusClass(status: string) { return 'is-' + status.toLowerCase(); }
export function paperLabel(size: PaperSize) { return {A3: 'A3', A4: 'A4', LABEL: '标签纸'}[size]; }
export function formatDate(value?: string) { return value ? value.replace('T', ' ').slice(0, 16) : '未记录'; }
export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character] || character));
}
export function recordValue(record: Record<string, unknown>, ...keys: string[]) {
  const sources = [record, record.fields].filter((value): value is Record<string, unknown> => Boolean(value && typeof value === 'object' && !Array.isArray(value)));
  for (const source of sources) {
    for (const key of keys) {
      const direct = source[key];
      if (direct !== undefined && direct !== null && String(direct).trim()) return String(direct).trim();
      const matchedKey = Object.keys(source).find(candidate => candidate.toLowerCase() === key.toLowerCase());
      const matched = matchedKey ? source[matchedKey] : undefined;
      if (matched !== undefined && matched !== null && String(matched).trim()) return String(matched).trim();
    }
  }
  return '';
}

export type PatientContext = {patientId?: number; emgSeq?: string; patientName: string; visitNo: string};
export type DocumentDraft = Partial<DocumentRecord> & {templateId: number; contentHtml: string};
export type TemplateDraft = Omit<Partial<DocumentTemplate>, 'margins'> & Pick<DocumentTemplate, 'code' | 'name' | 'paperSize' | 'orientation' | 'margins' | 'headerHtml' | 'footerHtml' | 'bodyHtml' | 'printCss'>;
export function isRequestContextCurrent(props: Props, requestContext: DocumentCenterContext) {
  return requestContext.projectId === props.projectId
    && requestContext.apiBaseUrl === props.apiBaseUrl
    && requestContext.accessToken === props.accessToken;
}
export function viewForPath(path: string): ViewKey {
  const normalized = decodeURIComponent(path).toLowerCase().replaceAll('_', '-');
  if (/print-?jobs?|doc-print|render(?:ing)?|archive/.test(normalized)) return 'rendering';
  if (/templates?\/designer|template-designer|design-editor/.test(normalized)) return 'template-designer';
  if (/template/.test(normalized)) return 'templates';
  if (/documents?\/records?|clinical-?documents?|document-?printing/.test(normalized)) return 'editor';
  return 'workspace';
}
export function templateCenterQuery(query: LocationQuery) {
  const next = {...query};
  delete next.patientId;
  delete next.emgSeq;
  delete next.patientName;
  delete next.vstCad;
  delete next.mode;
  delete next.templateId;
  delete next.templateCode;
  return next;
}
export function sanitizeTemplateHtml(source: string) {
  const parsed = new DOMParser().parseFromString(source, 'text/html');
  parsed.querySelectorAll('script, style, link, iframe, object, embed, base, meta[http-equiv]').forEach(node => node.remove());
  parsed.querySelectorAll<HTMLElement>('*').forEach(node => {
    for (const attribute of Array.from(node.attributes)) {
      const value = attribute.value.trim().toLowerCase();
      if (attribute.name.toLowerCase().startsWith('on') || ((attribute.name === 'src' || attribute.name === 'href' || attribute.name === 'xlink:href') && value.startsWith('javascript:'))) {
        node.removeAttribute(attribute.name);
      }
    }
  });
  return parsed.body.innerHTML;
}
export function resolveTemplateFragment(source: string, values: Record<string, string>) {
  return sanitizeTemplateHtml(source.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (placeholder, token: string) => values[token] ?? placeholder));
}
