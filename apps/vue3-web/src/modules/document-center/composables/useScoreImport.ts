import {ref, type ComputedRef, type ShallowRef} from 'vue';
import {ElMessage} from 'element-plus';
import type {Editor} from '@tiptap/vue-3';
import {listGradeRecords, type GradeformsMode, type GradeRecord} from '@emis/plugin-gradeforms/client';
import type {DocumentCenterContext, DocumentRecord} from '../document-center-api';
import type {DocumentNrsFaceInsertPayload, DocumentScoreImportRecord} from '../DocumentScoreImportDialog.vue';
import {createProtectedImportHtml, type DocumentProtectedSourceKind} from '../document-protected-content';
import {allDefinitionFields, assessmentDefinitionMap, recordFields} from '../../gradeforms/assessment-data';
import type {AssessmentDefinition, AssessmentField, AssessmentValue, AssessmentValues} from '../../gradeforms/assessment-types';
import {getPreTriageDictionaries, getPreTriagePatientByEmgSeq, lookupPreTriagePatient, preTriageOptionLabel, preTriageOptionValue, type PreTriageDictionaryOption} from '../../pre-triage/pre-triage-api';
import {getNrsPainLevel, NRS_TYPE_OPTIONS} from '../../pre-triage/pre-triage-nrs';
import {GRADEFORM_MODES, errorText, escapeHtml, recordValue, type EditorInsertTarget} from './document-platform-shared';

type PatientContext = {patientId?: number; emgSeq?: string; patientName: string; visitNo: string};
type Deps = {
  context: ComputedRef<DocumentCenterContext>; patientContext: ComputedRef<PatientContext>;
  documentDraft: Partial<DocumentRecord> & {templateId: number; contentHtml: string};
  editor: ShallowRef<Editor | null>; templateEditor: ShallowRef<Editor | null>;
  closeContextMenu: () => void; finishEditorInsertion: (message: string) => void; finishTemplateInsertion: (message: string) => void;
  insertHtmlFragments: (contents: readonly string[], successMessage: string, kind: DocumentProtectedSourceKind, target: EditorInsertTarget) => void;
  isRequestContextCurrent: (requestContext: DocumentCenterContext) => boolean;
};

export function useScoreImport(deps: Deps) {
  const {context, patientContext, documentDraft, editor, templateEditor, closeContextMenu, finishEditorInsertion, finishTemplateInsertion, insertHtmlFragments, isRequestContextCurrent} = deps;

const scoreDialogVisible = ref(false);
const scoreInsertTarget = ref<EditorInsertTarget>('document');
const scoreLoading = ref(false);
const scoreError = ref('');
const scoreImportRecords = ref<DocumentScoreImportRecord[]>([]);
let scoreRequestSequence = 0;
function hasAssessmentValue(value: AssessmentValue) {
  return Array.isArray(value) ? value.length > 0 : value !== undefined && value !== null && String(value).trim() !== '';
}
function assessmentOptionValues(field: AssessmentField, value: AssessmentValue) {
  const values = Array.isArray(value)
    ? value.map(String)
    : field.type === 'checkbox-group'
      ? String(value ?? '').split(',').map(item => item.trim()).filter(Boolean)
      : [String(value ?? '')];
  return values.map(item => field.options?.find(option => option.value === item)?.label || item).filter(Boolean);
}
function assessmentDisplayValue(field: AssessmentField, value: AssessmentValue) {
  if (!hasAssessmentValue(value)) return '';
  if (field.type === 'boolean') {
    const normalized = String(value).toLowerCase();
    return ['true', '1', 'yes', 'y'].includes(normalized) ? '是' : ['false', '0', 'no', 'n'].includes(normalized) ? '否' : String(value);
  }
  const formatted = assessmentOptionValues(field, value).join('、');
  return field.suffix && formatted ? `${formatted} ${field.suffix}` : formatted;
}
function gradeRecordDefinition(mode: GradeformsMode, fields: AssessmentValues) {
  if (mode === 'braden') return assessmentDefinitionMap.get('braden');
  if (mode === 'rating') return assessmentDefinitionMap.get('fall-bed-zcdd');
  const kind = String(fields.assessmentKind || '').trim() || 'daily-system-assessment';
  return assessmentDefinitionMap.get(kind) || assessmentDefinitionMap.get('daily-system-assessment');
}
function gradeRecordScore(definition: AssessmentDefinition, fields: AssessmentValues) {
  if (definition.kind === 'daily-system-assessment' && definition.calculateScore) {
    try {
      const summary = definition.calculateScore(fields);
      if (summary !== undefined && summary !== null && String(summary).trim()) return String(summary);
    } catch {
      // Fall back to persisted score fields when a legacy record cannot be summarized.
    }
  }
  const scoreKeys = [definition.scoreField, 'assessmentScore', 'bradenSco', 'zcddexpfSco', 'nrsSco', 'gcsSco'].filter((key): key is string => Boolean(key));
  for (const key of scoreKeys) {
    const value = fields[key];
    if (hasAssessmentValue(value)) return String(value);
  }
  if (definition.kind !== 'daily-system-assessment' && definition.calculateScore) {
    const calculated = definition.calculateScore(fields);
    if (calculated !== undefined && calculated !== null && String(calculated).trim()) return String(calculated);
  }
  return '已记录';
}
function gradeRecordRows(definition: AssessmentDefinition, fields: AssessmentValues) {
  const seen = new Set<string>();
  return allDefinitionFields(definition).flatMap(field => {
    if (seen.has(field.key)) return [];
    seen.add(field.key);
    const value = fields[field.key];
    const display = assessmentDisplayValue(field, value);
    return display ? [{label: field.label, value: display}] : [];
  });
}
function scoreRecordTable(rows: readonly {label: string; value: string}[]) {
  if (!rows.length) return '';
  return `<table class="document-score-table"><thead><tr><th>评估项目</th><th>记录结果</th></tr></thead><tbody>${rows.map(row => `<tr><td>${escapeHtml(row.label)}</td><td>${escapeHtml(row.value)}</td></tr>`).join('')}</tbody></table>`;
}
function gradeRecordImportItem(mode: GradeformsMode, record: GradeRecord, index: number): DocumentScoreImportRecord {
  const fields = recordFields(record);
  const definition = gradeRecordDefinition(mode, fields) || ({
    kind: mode,
    title: mode === 'braden' ? 'Braden 评分' : mode === 'rating' ? '跌倒 / 坠床风险评分' : '系统评估',
    shortTitle: '评分',
    category: '综合评估',
    legacyFormKey: '',
    timestampKey: 'crtDat',
    sections: []
  } satisfies AssessmentDefinition);
  const score = gradeRecordScore(definition, fields);
  const date = String(fields[definition.timestampKey] || fields.crtDat || fields.hlDate || record.createTime || '').trim();
  let risk = String(fields.assessmentRiskLevel || '').trim();
  if (!risk && definition.calculateRisk && /^-?\d+(?:\.\d+)?$/.test(score)) {
    try { risk = definition.calculateRisk(Number(score), fields)?.level || ''; } catch { risk = ''; }
  }
  const evaluator = String(fields.xtpgHs || fields.hsName || fields.cratName || fields.dzqmNur || '').trim();
  const summary = String(fields.xtpgJlhz || fields.assessmentTitle || '').trim();
  const detail = [risk, evaluator && `评估人：${evaluator}`, summary].filter(Boolean).join(' · ');
  const rows = gradeRecordRows(definition, fields);
  const recordId = record.recordId ?? record.id ?? record.xtpgSeq ?? record.pgId ?? `${index}`;
  const meta = [date && `<p><strong>评估时间：</strong>${escapeHtml(date)}</p>`, risk && `<p><strong>风险等级：</strong>${escapeHtml(risk)}</p>`].filter(Boolean).join('');
  return {
    id: `${mode}:${String(recordId)}`,
    title: definition.title,
    score,
    date,
    detail,
    contentHtml: `<section class="document-score-record" data-score-kind="${escapeHtml(definition.kind)}" data-score-record-id="${escapeHtml(String(recordId))}"><h3>${escapeHtml(definition.title)}</h3><p><strong>评分：</strong>${escapeHtml(score)}${/^-?\d+(?:\.\d+)?$/.test(score) ? ' 分' : ''}</p>${meta}${scoreRecordTable(rows)}</section>`
  };
}
const PRE_TRIAGE_SCORE_LABELS: Record<string, Record<string, string>> = {
  eyeRctCod: {'4': '自动睁眼', '3': '呼唤睁眼', '2': '疼痛刺激睁眼', '1': '无睁眼'},
  lanRctCod: {'5': '回答正确', '4': '回答错误', '3': '言语错乱', '2': '只能发声', '1': '无反应'},
  actRctCod: {'6': '按吩咐动作', '5': '定位疼痛', '4': '逃避疼痛', '3': '异常屈曲', '2': '异常伸展', '1': '无反应'},
  cirLvlCod: {'2': '毛细血管充盈正常', '1': '充盈延迟', '0': '无充盈'},
  breLvlCod: {'2': '正常', '1': '费力或浅慢', '0': '无自主呼吸'},
  bdyLvlCod: {'2': '无压痛', '1': '有压痛', '0': '连枷胸或板状腹'},
  sptLvlCod: {'2': '正常', '1': '只对疼痛反应', '0': '无反应'},
  lanLvlCod: {'2': '正常', '1': '错乱', '0': '无可理解语言'}
};
function preTriageScoreLabel(source: Record<string, unknown>, key: string) {
  const value = recordValue(source, key);
  return PRE_TRIAGE_SCORE_LABELS[key]?.[value] || value;
}
function preTriageDictionaryLabels(
  dictionaries: Record<string, PreTriageDictionaryOption[]>,
  typeCode: string,
  value: string
) {
  const labels = new Map((dictionaries[typeCode] || []).map(option => [
    preTriageOptionValue(option),
    preTriageOptionLabel(option)
  ]));
  return value.split(',').map(item => item.trim()).filter(Boolean).map(code => labels.get(code) || code).join('、');
}
function preTriageValueWithOther(value: string, other: string) {
  return [value, other ? `其他：${other}` : ''].filter(Boolean).join('、');
}
function preTriageScoreRecords(
  result: {registration?: Record<string, unknown>; fields?: Record<string, unknown>},
  dictionaries: Record<string, PreTriageDictionaryOption[]> = {}
) {
  const source: Record<string, unknown> = {...(result.registration || {}), ...(result.fields || {})};
  const date = recordValue(source, 'emgDat', 'registerDate', 'crtDat', 'createTime');
  const definitions: Array<{
    key: string;
    title: string;
    kind: string;
    detail: (score: number) => string;
    fields: Array<readonly [label: string, value: () => string]>;
  }> = [
    {
      key: 'nrsSco',
      title: 'NRS 疼痛评分（预检）',
      kind: 'pre-triage-nrs',
      detail: (score: number) => getNrsPainLevel(score).label,
      fields: [
        ['评分类型', () => NRS_TYPE_OPTIONS.find(option => option.value === recordValue(source, 'nrsType'))?.label || recordValue(source, 'nrsType')],
        ['评估分项', () => recordValue(source, 'nrsXmbg')],
        ['疼痛部位', () => preTriageValueWithOther(
          preTriageDictionaryLabels(dictionaries, 'nrs_ttbw', recordValue(source, 'nrsTtbw')),
          recordValue(source, 'nrsTtbwQt')
        )],
        ['疼痛性质', () => preTriageValueWithOther(
          preTriageDictionaryLabels(dictionaries, 'nrs_ttxz', recordValue(source, 'nrsTtxz')),
          recordValue(source, 'nrsTtxzQt')
        )],
        ['疼痛时间', () => preTriageDictionaryLabels(dictionaries, 'nrs_ttsj', recordValue(source, 'nrsTtsj'))],
        ['控制方式', () => preTriageDictionaryLabels(dictionaries, 'nrs_ttkz', recordValue(source, 'nrsTtkz'))],
        ['备注', () => recordValue(source, 'nrsMemo')]
      ]
    },
    {
      key: 'mewsSco', title: 'MEWS 早期预警评分（预检）', kind: 'pre-triage-mews',
      detail: (score: number) => score > 9 ? '死亡危险明显增加，需评估 ICU 治疗' : score >= 5 ? '病情变化危险增大' : '多数不需住院',
      fields: [
        ['体温', () => recordValue(source, 'tmpNbr')], ['心率', () => recordValue(source, 'hrtRte')],
        ['呼吸', () => recordValue(source, 'breNbr')], ['收缩压', () => recordValue(source, 'sbpupNbr')],
        ['血氧', () => recordValue(source, 'oxyNbr')]
      ]
    },
    {
      key: 'gcsSco', title: 'GCS 昏迷评分（预检）', kind: 'pre-triage-gcs',
      detail: (score: number) => score <= 8 ? '重度意识障碍' : score <= 12 ? '中度意识障碍' : '轻度或意识清醒',
      fields: [
        ['睁眼反应', () => preTriageScoreLabel(source, 'eyeRctCod')],
        ['语言反应', () => preTriageScoreLabel(source, 'lanRctCod')],
        ['运动反应', () => preTriageScoreLabel(source, 'actRctCod')]
      ]
    },
    {
      key: 'cramsSco', title: 'CRAMS 创伤评分（预检）', kind: 'pre-triage-crams',
      detail: (score: number) => score <= 6 ? '重伤风险' : '持续观察',
      fields: [
        ['循环', () => preTriageScoreLabel(source, 'cirLvlCod')],
        ['呼吸', () => preTriageScoreLabel(source, 'breLvlCod')],
        ['胸腹', () => preTriageScoreLabel(source, 'bdyLvlCod')],
        ['运动', () => preTriageScoreLabel(source, 'sptLvlCod')],
        ['语言', () => preTriageScoreLabel(source, 'lanLvlCod')]
      ]
    },
    {
      key: 'zcddexpfSco', title: '跌倒 / 坠床风险评分（预检）', kind: 'pre-triage-fall',
      detail: (score: number) => score >= 14 ? '高危' : score >= 6 ? '中危' : '低危',
      fields: [['备注', () => recordValue(source, 'zcddexpfMemo')]]
    }
  ];
  return definitions.flatMap(definition => {
    const scoreText = recordValue(source, definition.key);
    if (!scoreText) return [];
    const numericScore = Number(scoreText);
    const detail = Number.isFinite(numericScore) ? definition.detail(numericScore) : '';
    const rows = definition.fields.map(([label, value]) => ({label, value: value()})).filter(row => row.value);
    return [{
      id: `pre-triage:${definition.key}`,
      title: definition.title,
      score: scoreText,
      date,
      detail,
      contentHtml: `<section class="document-score-record" data-score-kind="${definition.kind}"><h3>${definition.title}</h3><p><strong>评分：</strong>${escapeHtml(scoreText)} 分</p>${date ? `<p><strong>评估时间：</strong>${escapeHtml(date)}</p>` : ''}${detail ? `<p><strong>评估提示：</strong>${escapeHtml(detail)}</p>` : ''}${scoreRecordTable(rows)}</section>`
    } satisfies DocumentScoreImportRecord];
  });
}
function isScoreImportCurrent(sequence: number, requestContext: DocumentCenterContext) {
  return sequence === scoreRequestSequence
    && isRequestContextCurrent(requestContext)
    && scoreDialogVisible.value;
}
async function listAllGradeRecords(
  requestContext: DocumentCenterContext,
  mode: GradeformsMode,
  emgSeq: string,
  isCurrent: () => boolean
) {
  if (!isCurrent()) return {rows: [] as GradeRecord[], incomplete: false};
  const firstPage = await listGradeRecords(requestContext, mode, emgSeq, {pageNum: 1, pageSize: 100});
  const rows = [...firstPage.rows];
  const pageSize = Math.max(1, firstPage.pageSize || 100);
  const totalPages = Math.max(1, Math.ceil(Math.max(firstPage.total, rows.length) / pageSize));
  let incomplete = false;
  for (let pageNum = 2; pageNum <= totalPages; pageNum += 1) {
    if (!isCurrent()) break;
    try {
      const page = await listGradeRecords(requestContext, mode, emgSeq, {pageNum, pageSize});
      rows.push(...page.rows);
    } catch {
      if (!isCurrent()) break;
      incomplete = true;
      break;
    }
  }
  if (isCurrent() && rows.length < Math.max(0, firstPage.total)) incomplete = true;
  return {rows, incomplete};
}
function invalidateScoreImport() {
  scoreRequestSequence += 1;
  scoreDialogVisible.value = false;
  scoreLoading.value = false;
  scoreError.value = '';
  scoreImportRecords.value = [];
}
async function openScoreImport(target: EditorInsertTarget = 'document') {
  closeContextMenu();
  const targetEditor = target === 'template' ? templateEditor.value : editor.value;
  if (!targetEditor) {
    ElMessage.warning('请先选择模板并打开文书编辑器。');
    return;
  }
  scoreInsertTarget.value = target;
  const sequence = ++scoreRequestSequence;
  const requestContext = context.value;
  const routeEmgSeq = patientContext.value.emgSeq;
  const visitNo = String(documentDraft.visitNo || patientContext.value.visitNo || '').trim();
  scoreDialogVisible.value = true;
  scoreLoading.value = Boolean(routeEmgSeq || visitNo);
  scoreError.value = '';
  scoreImportRecords.value = [];
  if (!routeEmgSeq && !visitNo) {
    scoreError.value = '当前文书缺少患者 emgSeq 和就诊号，无法读取评分记录；NRS 脸谱仍可直接插入。';
    return;
  }
  try {
    let preTriageResult: Awaited<ReturnType<typeof lookupPreTriagePatient>> | undefined;
    let preTriageError: unknown;
    if (routeEmgSeq) {
      try {
        preTriageResult = await getPreTriagePatientByEmgSeq(requestContext, routeEmgSeq);
      } catch (error) {
        preTriageError = error;
      }
    } else if (visitNo) {
      try {
        preTriageResult = await lookupPreTriagePatient(requestContext, visitNo);
      } catch (error) {
        preTriageError = error;
      }
    }
    const lookupEmgSeq = Number(preTriageResult?.emgSeq || 0);
    const emgSeq = routeEmgSeq || (Number.isInteger(lookupEmgSeq) && lookupEmgSeq > 0 ? String(lookupEmgSeq) : '');
    if (!isScoreImportCurrent(sequence, requestContext)) return;
    let dictionaryError: unknown;
    const dictionaryPromise: Promise<Record<string, PreTriageDictionaryOption[]>> = preTriageResult
      ? getPreTriageDictionaries(requestContext).catch(error => {
          dictionaryError = error;
          return {};
        })
      : Promise.resolve({});
    const [gradeResults, dictionaries] = await Promise.all([
      emgSeq
        ? Promise.allSettled(GRADEFORM_MODES.map(mode => listAllGradeRecords(
            requestContext,
            mode,
            emgSeq,
            () => isScoreImportCurrent(sequence, requestContext)
          )))
        : Promise.resolve([]),
      dictionaryPromise
    ]);
    if (!isScoreImportCurrent(sequence, requestContext)) return;
    const records: DocumentScoreImportRecord[] = [];
    const failures: string[] = [];
    gradeResults.forEach((result, index) => {
      const mode = GRADEFORM_MODES[index];
      if (!mode) return;
      if (result.status === 'rejected') {
        failures.push({braden: 'Braden', rating: '跌倒坠床', 'sys-assess': '系统评估'}[mode]);
        return;
      }
      records.push(...result.value.rows.map((record, recordIndex) => gradeRecordImportItem(mode, record, recordIndex)));
      if (result.value.incomplete) failures.push(`${{braden: 'Braden', rating: '跌倒坠床', 'sys-assess': '系统评估'}[mode]}部分历史`);
    });
    if (preTriageResult) records.unshift(...preTriageScoreRecords(preTriageResult, dictionaries));
    else if (preTriageError) failures.push('预检评分');
    if (preTriageResult && dictionaryError) failures.push('预检评分字典（已保留原编码）');
    if (!emgSeq) failures.push('患者评分（未找到 emgSeq）');
    scoreImportRecords.value = records.sort((left, right) => right.date.localeCompare(left.date));
    if (failures.length) scoreError.value = `${failures.join('、')} 加载失败，已显示其他可用记录。`;
  } catch (error) {
    if (!isScoreImportCurrent(sequence, requestContext)) return;
    scoreError.value = errorText(error, '评分记录加载失败');
  } finally {
    if (sequence === scoreRequestSequence) scoreLoading.value = false;
  }
}
function insertScoreRecords(contents: string[]) {
  insertHtmlFragments(contents, `已插入 ${contents.length} 条评分记录`, 'score', scoreInsertTarget.value);
}
function insertDocumentNrsFace(payload: DocumentNrsFaceInsertPayload) {
  const target = scoreInsertTarget.value;
  const instance = target === 'template' ? templateEditor.value : editor.value;
  if (!instance) return;
  const imageHtml = `<p><img src="${escapeHtml(payload.src)}" alt="${escapeHtml(payload.alt || `NRS ${payload.score} 分`)}" width="${Math.round(payload.width)}" height="${Math.round(payload.height)}" data-document-image="true" data-image-kind="nrs-face" data-image-content="${payload.score}"> ${payload.score}分（${escapeHtml(payload.label)}）</p>`;
  const content = target === 'template'
    ? imageHtml
    : createProtectedImportHtml(imageHtml, {kind: 'nrs-face', label: 'NRS 疼痛脸谱', sourceId: payload.score});
  const inserted = instance.chain().focus().insertContent(content).run();
  if (!inserted) {
    ElMessage.error('当前插入位置不可用，请将光标放在正文段落中。');
    return;
  }
  if (target === 'template') finishTemplateInsertion(`NRS ${payload.score} 分脸谱已插入模板`);
  else finishEditorInsertion(`NRS ${payload.score} 分脸谱已作为只读内容插入，可填写备注`);
}
  function cancelScoreImport() { scoreRequestSequence += 1; scoreLoading.value = false; }
  return {cancelScoreImport, scoreDialogVisible, scoreInsertTarget, scoreLoading, scoreError, scoreImportRecords, invalidateScoreImport, openScoreImport, insertScoreRecords, insertDocumentNrsFace};
}
