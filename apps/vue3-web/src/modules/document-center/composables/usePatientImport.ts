import {computed, ref, type ComputedRef, type Ref, type ShallowRef} from 'vue';
import {ElMessage} from 'element-plus';
import type {Editor} from '@tiptap/vue-3';
import {listPatientExamResults, listPatientVitalSigns, type DocumentCenterContext, type DocumentRecord, type PatientExamResult, type PatientVitalSign} from '../document-center-api';
import {createProtectedImportHtml, type DocumentProtectedSourceKind} from '../document-protected-content';
import {errorText, escapeHtml, recordValue, type PatientImportItem, type PatientImportKind, type Props} from './document-platform-shared';

type PatientContext = {patientId?: number; emgSeq?: string; patientName: string; visitNo: string};
type Deps = {
  context: ComputedRef<DocumentCenterContext>; props: Props; patientContext: ComputedRef<PatientContext>;
  documentDraft: Partial<DocumentRecord> & {templateId: number; contentHtml: string};
  editor: ShallowRef<Editor | null>; selectedDocumentId: Ref<number | undefined>; isDirty: Ref<boolean>;
  contextMenu: {visible: boolean; x: number; y: number; insertPos: number};
  closeContextMenu: () => void;
  documentPositionIsEditable: (instance: Editor, position: number) => boolean;
  nextProtectedImportInstanceId: (kind: DocumentProtectedSourceKind) => string;
};

export function usePatientImport(deps: Deps) {
  const {context, props, patientContext, documentDraft, editor, selectedDocumentId, isDirty, contextMenu, closeContextMenu, documentPositionIsEditable, nextProtectedImportInstanceId} = deps;
  let importRequestSequence = 0;

const importDrawerVisible = ref(false);
const importLoading = ref(false);
const importError = ref('');
const importKind = ref<PatientImportKind>('vitals');
const importItems = ref<PatientImportItem[]>([]);
const selectedImportIds = ref<string[]>([]);
const importSourceKey = ref('');
const importDrawerTitle = computed(() => ({vitals: '导入生命体征', exam: '导入检查检验', imaging: '导入影像检查'}[importKind.value]));
}
function vitalImportItem(record: PatientVitalSign, index: number): PatientImportItem {
  const time = recordValue(record, 'recordedAt', 'occurredAt', 'recordTime', 'recorded_at');
  const temperature = recordValue(record, 'temperature', 'tmpNbr', 'tiwen', 'cstTemp');
  const pulse = recordValue(record, 'pulse', 'maibo', 'cstMaibo');
  const heartRate = recordValue(record, 'heartRate', 'heart_rate', 'hrtRte');
  const breathing = recordValue(record, 'respiratoryRate', 'breathing', 'breNbr', 'cstHxpv');
  const systolic = recordValue(record, 'systolicPressure', 'systolic', 'sbpupNbr', 'cstSsy');
  const diastolic = recordValue(record, 'diastolicPressure', 'diastolic', 'sbpdownNbr', 'cstSzy');
  const oxygen = recordValue(record, 'oxygenSaturation', 'oxygen', 'oxyNbr', 'xy', 'cstXy');
  const pain = recordValue(record, 'painScore', 'nrs', 'nrsSco');
  const intake = recordValue(record, 'intake');
  const output = recordValue(record, 'output');
  const weight = recordValue(record, 'weight');
  const source = recordValue(record, 'source');
  const values = [
    temperature && `体温 ${temperature} ℃`,
    pulse && `脉搏 ${pulse} 次/分`,
    heartRate && `心率 ${heartRate} 次/分`,
    breathing && `呼吸 ${breathing} 次/分`,
    (systolic || diastolic) && `血压 ${systolic || '-'}/${diastolic || '-'} mmHg`,
    oxygen && `血氧 ${oxygen}%`,
    pain && `疼痛 ${pain} 分`,
    intake && `入量 ${intake} ml`,
    output && `出量 ${output} ml`,
    weight && `体重 ${weight} kg`
  ].filter((value): value is string => Boolean(value));
  const summary = values.join('；') || '未记录具体数值';
  const meta = [time || '时间未记录', source].filter(Boolean).join(' · ');
  return {
    id: `vital-${time || 'unknown'}-${index}`,
    title: time ? `生命体征 · ${time}` : `生命体征 #${index + 1}`,
    meta,
    summary,
    html: `<h3>生命体征</h3><p><strong>记录时间：</strong>${escapeHtml(time || '未记录')}</p><p>${escapeHtml(summary)}</p>`
  };
}
function examImportItem(record: PatientExamResult, index: number, kind: 'exam' | 'imaging'): PatientImportItem {
  const reportNo = recordValue(record, 'SERIALNO', 'businessNo', 'recordId', 'accessionNo');
  const name = recordValue(record, 'JIANYANTC', 'JIANCHAXM', 'XIANGMUMC', 'itemName', 'examName') || '未命名报告';
  const time = recordValue(record, 'JIANYANSJ', 'JCSJ', 'occurredAt', 'reportTime');
  const result = recordValue(record, 'JIEGUOZ', 'result', 'resultValue', 'JIANCHAJG', 'findings', 'impression', 'diagnosis');
  const unit = recordValue(record, 'JIEGUODW', 'unit');
  const lower = recordValue(record, 'XIAXIAN', 'lowerLimit');
  const upper = recordValue(record, 'SHANGXIAN', 'upperLimit');
  const doctor = recordValue(record, 'YISHENGXM', 'doctorName');
  const reference = lower || upper ? `${lower || '-'} - ${upper || '-'}` : '';
  const resultText = [result, unit].filter(Boolean).join(' ') || '未记录结果';
  const details = [
    reportNo && `<strong>报告序号：</strong>${escapeHtml(reportNo)}`,
    time && `<strong>报告时间：</strong>${escapeHtml(time)}`,
    doctor && `<strong>报告医生：</strong>${escapeHtml(doctor)}`
  ].filter(Boolean).join('　');
  const referenceHtml = reference ? `<p><strong>参考范围：</strong>${escapeHtml(reference)}</p>` : '';
  const heading = kind === 'imaging' ? '影像检查' : '检查检验';
  return {
    id: `${kind}-${reportNo || record.recordId || index}-${index}`,
    title: name,
    meta: [time || '时间未记录', reportNo && `报告 ${reportNo}`].filter(Boolean).join(' · '),
    summary: [resultText, reference && `参考 ${reference}`].filter(Boolean).join('；'),
    html: `<h3>${heading}：${escapeHtml(name)}</h3>${details ? `<p>${details}</p>` : ''}<p><strong>结果：</strong>${escapeHtml(resultText)}</p>${referenceHtml}`
  };
}
function isLikelyImaging(record: PatientExamResult) {
  const explicit = recordValue(record, 'modality', 'studyUID', 'accessionNo', 'pacsUrl', 'imageUrl', 'imagingType');
  if (explicit) return true;
  const name = recordValue(record, 'JIANCHAXM', 'JIANYANTC', 'XIANGMUMC', 'itemName', 'examName');
  return /(\b(?:CT|MRI?|DR)\b|X线|X光|超声|彩超|放射|影像|核磁|造影)/i.test(name);
}
function currentImportSourceKey() {
  return [
    props.projectId,
    patientContext.value.emgSeq || '',
    patientContext.value.patientId || '',
    patientContext.value.visitNo,
    selectedDocumentId.value || `draft:${documentDraft.templateId}`
  ].join('|');
}
function invalidatePatientImport() {
  importRequestSequence += 1;
  importDrawerVisible.value = false;
  importSourceKey.value = '';
  importItems.value = [];
  selectedImportIds.value = [];
}
async function openPatientImport(kind: PatientImportKind) {
  closeContextMenu();
  const emgSeq = patientContext.value.emgSeq;
  if (!emgSeq) {
    ElMessage.warning('当前文书缺少患者 emgSeq，无法导入患者数据。');
    return;
  }
  const sequence = ++importRequestSequence;
  const sourceKey = currentImportSourceKey();
  importKind.value = kind;
  importSourceKey.value = sourceKey;
  importDrawerVisible.value = true;
  importLoading.value = true;
  importError.value = '';
  importItems.value = [];
  selectedImportIds.value = [];
  try {
    let items: PatientImportItem[];
    if (kind === 'vitals') {
      items = (await listPatientVitalSigns(context.value, emgSeq)).map(vitalImportItem);
    } else {
      const rows = await listPatientExamResults(context.value, emgSeq);
      const visibleRows = kind === 'imaging' ? rows.filter(isLikelyImaging) : rows.filter(row => !isLikelyImaging(row));
      items = visibleRows.map((row, index) => examImportItem(row, index, kind));
    }
    if (sequence !== importRequestSequence || sourceKey !== currentImportSourceKey() || !importDrawerVisible.value) return;
    importItems.value = items;
  } catch (error) {
    if (sequence !== importRequestSequence || sourceKey !== currentImportSourceKey()) return;
    importError.value = errorText(error, `${importDrawerTitle.value}失败`);
  } finally {
    if (sequence === importRequestSequence) importLoading.value = false;
  }
}
function insertSelectedPatientData() {
  if (!importSourceKey.value || importSourceKey.value !== currentImportSourceKey()) {
    invalidatePatientImport();
    ElMessage.error('患者或文书已切换，请重新选择导入数据。');
    return;
  }
  const instance = editor.value;
  const selected = new Set(selectedImportIds.value);
  const items = importItems.value.filter(item => selected.has(item.id));
  if (!instance || !items.length) {
    ElMessage.warning('请至少选择一条记录。');
    return;
  }
  const maxPosition = instance.state.doc.content.size;
  const position = Math.max(1, Math.min(contextMenu.insertPos, maxPosition));
  if (!documentPositionIsEditable(instance, position)) {
    invalidatePatientImport();
    ElMessage.error('当前插入位置已不在可填写正文中，请重新右键选择。');
    return;
  }
  const protectedHtml = items.map(item => createProtectedImportHtml(item.html, {
    id: nextProtectedImportInstanceId(importKind.value),
    kind: importKind.value,
    label: item.title,
    sourceId: item.id
  })).join('');
  const inserted = instance.chain().focus().setTextSelection(position).insertContent(protectedHtml).run();
  if (!inserted) {
    ElMessage.error('当前插入位置不可用，请在正文中重新右键选择。');
    return;
  }
  documentDraft.contentHtml = instance.getHTML();
  isDirty.value = true;
  importDrawerVisible.value = false;
  ElMessage.success(`已插入 ${items.length} 条只读患者记录，可在每条记录下方填写备注`);
  function cancelPatientImportRequest() { importRequestSequence += 1; importSourceKey.value = ''; }
  return {cancelPatientImportRequest, importDrawerVisible, importLoading, importError, importKind, importItems, selectedImportIds, importSourceKey, importDrawerTitle, invalidatePatientImport, openPatientImport, insertSelectedPatientData};
}
