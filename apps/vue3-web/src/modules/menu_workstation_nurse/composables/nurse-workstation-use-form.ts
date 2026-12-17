import {reactive, ref, type ComputedRef} from 'vue';
import {ElMessage} from 'element-plus';
import {
  createNurseRecord, updateNurseRecord,
  type NursePatient, type NurseRecord, type NurseRecordInput, type NurseWorkstationApiContext
} from '../nurse-workstation-api';
import type {NurseWorkstationPageContract} from '../nurse-workstation-contract';
import {
  emptyValue, nowText, patientBed, valueText, type DisplayRow
} from './nurse-workstation-shared';

export interface NurseWorkstationFormDeps {
  context: ComputedRef<NurseWorkstationApiContext>;
  currentPage: ComputedRef<NurseWorkstationPageContract>;
  selectedPatient: ComputedRef<NursePatient | undefined>;
  loadRows: () => Promise<void>;
}

export function useNurseWorkstationForm({context, currentPage, selectedPatient, loadRows}: NurseWorkstationFormDeps) {
  const formVisible = ref(false);
  const formSaving = ref(false);
  const formMode = ref<'create' | 'edit'>('create');
  const editingRecord = ref<NurseRecord>();
  const formData = reactive<Record<string, unknown>>({});

  function openCreate() {
    formMode.value = 'create';
    editingRecord.value = undefined;
    resetFormData();
    formVisible.value = true;
  }

  function openEdit(row: DisplayRow) {
    formMode.value = 'edit';
    editingRecord.value = row as unknown as NurseRecord;
    resetFormData();
    Object.assign(formData, row.fields || {}, {occurredAt: row.occurredAt || nowText()});
    formVisible.value = true;
  }

  function resetFormData() {
    Object.keys(formData).forEach(key => delete formData[key]);
    formData.occurredAt = nowText();
    currentPage.value.formFields?.forEach(field => {
      if (field.kind === 'number') formData[field.key] = field.key === 'sl' ? 1 : 0;
      else if (formData[field.key] === undefined) formData[field.key] = '';
    });
  }

  function recordInput(): NurseRecordInput {
    const patient = selectedPatient.value;
    const existing = editingRecord.value;
    const fields = Object.fromEntries((currentPage.value.formFields || []).map(field => [field.key, formData[field.key]]));
    if (currentPage.value.resource === 'shifts' && patient) {
      Object.assign(fields, {
        jzkh: patient.vstCad || '', cstNam: patient.cstNam || '', sexNam: patient.cstSexCodName || '',
        age: `${patient.cstAge || ''}${patient.cstAgeCodeNam || ''}`, bedNum: patientBed(patient), emgDat: patient.emgDat || ''
      });
    }
    return {
      emgSeq: existing?.emgSeq || (patient?.emgSeq ? Number(patient.emgSeq) : undefined),
      patientId: existing?.patientId || (patient?.patientId ? Number(patient.patientId) : undefined),
      vstCad: existing?.vstCad || patient?.vstCad || '', patientName: existing?.patientName || patient?.cstNam || '',
      businessNo: existing?.businessNo || '', occurredAt: String(formData.occurredAt || nowText()), fields,
      version: existing?.version
    };
  }

  function validateForm() {
    const missing = (currentPage.value.formFields || []).find(field => field.required && emptyValue(formData[field.key]));
    if (missing) {
      ElMessage.warning(`请填写${missing.label}`);
      return false;
    }
    if (currentPage.value.patientScoped && !editingRecord.value && !selectedPatient.value) {
      ElMessage.warning('请先选择患者');
      return false;
    }
    return true;
  }

  async function saveForm() {
    if (!validateForm()) return;
    formSaving.value = true;
    try {
      if (formMode.value === 'edit' && editingRecord.value) {
        await updateNurseRecord(context.value, currentPage.value.permissionModule, currentPage.value.resource, editingRecord.value.recordId, recordInput());
        ElMessage.success('保存成功');
      } else {
        await createNurseRecord(context.value, currentPage.value.permissionModule, currentPage.value.resource, recordInput());
        ElMessage.success('新增成功');
      }
      formVisible.value = false;
      await loadRows();
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      formSaving.value = false;
    }
  }

  function textField(key: string) { return valueText(formData[key]); }
  function numberField(key: string) { const value = Number(formData[key]); return Number.isFinite(value) ? value : 0; }
  function setField(key: string, value: unknown) { formData[key] = value ?? ''; }

  return {
    formVisible, formSaving, formMode, editingRecord, formData,
    openCreate, openEdit, resetFormData, recordInput, validateForm, saveForm,
    textField, numberField, setField
  };
}
