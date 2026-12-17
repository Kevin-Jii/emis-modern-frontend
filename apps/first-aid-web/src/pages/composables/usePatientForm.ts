import {reactive, ref, type ComputedRef, type Ref} from 'vue';
import {ElMessage, type FormInstance} from 'element-plus';
import {
  createFirstAidPatient,
  FirstAidPatientApiError,
  updateFirstAidPatient,
  type FirstAidCenterType,
  type FirstAidEncounter,
  type FirstAidPatientDetail,
  type FirstAidPatientRecord
} from '../../api/first-aid-patient-api';
import {
  apiErrorMessage,
  currentDateTimeValue,
  emptyPatientForm,
  formRules,
  type PatientFormModel,
  type PatientWorkspaceContext
} from './patient-workspace-shared';

export type PatientFormDeps = {
  apiContext: ComputedRef<PatientWorkspaceContext>;
  centerType: ComputedRef<FirstAidCenterType | null>;
  detail: Ref<FirstAidPatientDetail | null>;
  selectedEncounter: ComputedRef<FirstAidEncounter | null>;
  detailOpen: Ref<boolean>;
  loadList: () => Promise<void>;
  loadDetail: (patientId: number, encounterId?: number) => Promise<void>;
};

export function usePatientForm(deps: PatientFormDeps) {
  const {apiContext, centerType, detail, selectedEncounter, detailOpen, loadList, loadDetail} = deps;

  const formOpen = ref(false);
  const formMode = ref<'create' | 'edit'>('create');
  const formSaving = ref(false);
  const formRef = ref<FormInstance>();
  const form = reactive<PatientFormModel>(emptyPatientForm());
  const editingRecord = ref<FirstAidPatientRecord | null>(null);

  function resetForm() {
    Object.assign(form, emptyPatientForm());
    editingRecord.value = null;
    formRef.value?.clearValidate();
  }

  function openCreate() {
    resetForm();
    formMode.value = 'create';
    formOpen.value = true;
  }

  function fillForm(record: FirstAidPatientRecord) {
    Object.assign(form, {
      mpiPatientId: record.patient.mpiPatientId || '',
      medicalRecordNo: record.patient.medicalRecordNo || '',
      patientName: record.patient.patientName || '',
      gender: record.patient.gender || '',
      birthDate: record.patient.birthDate || '',
      identityNumber: record.patient.identityNumber || '',
      phone: record.patient.phone || '',
      address: record.patient.address || '',
      legacyEmgSeq: record.encounter.legacyEmgSeq || '',
      visitNo: record.encounter.visitNo || '',
      arrivedAt: record.encounter.arrivedAt || currentDateTimeValue(),
      diagnosis: record.encounter.diagnosis || '',
      remark: record.encounter.remark || ''
    });
  }

  function openEdit(record?: FirstAidPatientRecord) {
    const target = record || (detail.value && selectedEncounter.value ? {patient: detail.value.patient, encounter: selectedEncounter.value} : null);
    if (!target) return;
    editingRecord.value = target;
    fillForm(target);
    formMode.value = 'edit';
    formOpen.value = true;
  }

  async function savePatient() {
    if (!centerType.value || !formRef.value || !(await formRef.value.validate().catch(() => false))) return;
    formSaving.value = true;
    try {
      let saved: FirstAidPatientDetail;
      if (formMode.value === 'edit' && editingRecord.value) {
        const current = editingRecord.value;
        saved = await updateFirstAidPatient(apiContext.value, current.patient.patientId, centerType.value, {
          patientVersion: current.patient.version,
          encounterId: current.encounter.encounterId,
          encounterVersion: current.encounter.version,
          mpiPatientId: form.mpiPatientId.trim(),
          medicalRecordNo: form.medicalRecordNo.trim(),
          patientName: form.patientName.trim(),
          gender: form.gender,
          birthDate: form.birthDate,
          identityNumber: form.identityNumber.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          visitNo: form.visitNo.trim(),
          arrivedAt: form.arrivedAt,
          diagnosis: form.diagnosis.trim(),
          remark: form.remark.trim()
        });
      } else {
        saved = await createFirstAidPatient(apiContext.value, {
          ...form,
          centerType: centerType.value,
          patientName: form.patientName.trim(),
          mpiPatientId: form.mpiPatientId.trim(),
          medicalRecordNo: form.medicalRecordNo.trim(),
          identityNumber: form.identityNumber.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          legacyEmgSeq: form.legacyEmgSeq.trim(),
          visitNo: form.visitNo.trim(),
          diagnosis: form.diagnosis.trim(),
          remark: form.remark.trim()
        });
      }
      formOpen.value = false;
      ElMessage.success(formMode.value === 'edit' ? '患者信息已更新' : '患者已登记');
      await loadList();
      if (detailOpen.value) await loadDetail(saved.patient.patientId, saved.encounters[0]?.encounterId);
    } catch (error) {
      if (error instanceof FirstAidPatientApiError && error.status === 409 && editingRecord.value) {
        ElMessage.warning('患者信息已被其他人员更新，已重新加载最新数据');
        formOpen.value = false;
        await Promise.all([loadList(), loadDetail(editingRecord.value.patient.patientId, editingRecord.value.encounter.encounterId)]);
      } else {
        ElMessage.error(apiErrorMessage(error, '保存患者失败'));
      }
    } finally {
      formSaving.value = false;
    }
  }

  function openTableRowEdit(row: unknown) {
    openEdit(row as FirstAidPatientRecord);
  }

  return {
    formOpen,
    formMode,
    formSaving,
    formRef,
    form,
    editingRecord,
    formRules,
    resetForm,
    openCreate,
    fillForm,
    openEdit,
    savePatient,
    openTableRowEdit
  };
}
