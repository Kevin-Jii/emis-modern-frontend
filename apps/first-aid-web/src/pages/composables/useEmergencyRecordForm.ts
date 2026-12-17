import {ElMessage, type FormInstance} from 'element-plus';
import {reactive, ref, type ComputedRef, type Ref} from 'vue';
import {
  createEmergencyRecord,
  EmergencyCoordinationApiError,
  searchEmergencyPatients,
  searchEmergencyProjectUsers,
  updateEmergencyRecord,
  type EmergencyPatient,
  type EmergencyPermissions,
  type EmergencyProjectUser,
  type EmergencyRecord
} from '../../api/emergency-coordination-api';
import type {EmergencyResource} from '../../emergency/emergency-coordination';
import {
  apiErrorMessage,
  emergencyFormRules as formRules,
  emptyRecordForm,
  toPickerValue,
  type EmergencyCoordinationContext,
  type EmergencyModuleDefinition,
  type RecordFormModel
} from './emergency-coordination-shared';

export type EmergencyRecordFormDeps = {
  apiContext: ComputedRef<EmergencyCoordinationContext>;
  resource: ComputedRef<EmergencyResource>;
  moduleDefinition: ComputedRef<EmergencyModuleDefinition>;
  permissions: Ref<EmergencyPermissions>;
  selectedRecord: Ref<EmergencyRecord | null>;
  detailOpen: Ref<boolean>;
  refreshWorkspace: () => Promise<void>;
  loadDetail: (recordId: number) => Promise<void>;
};

export function useEmergencyRecordForm(deps: EmergencyRecordFormDeps) {
  const {
    apiContext,
    resource,
    moduleDefinition,
    permissions,
    selectedRecord,
    detailOpen,
    refreshWorkspace,
    loadDetail
  } = deps;

  const formOpen = ref(false);
  const formSaving = ref(false);
  const formMode = ref<'create' | 'edit'>('create');
  const formRef = ref<FormInstance>();
  const recordForm = reactive<RecordFormModel>(emptyRecordForm());
  const patientOptions = ref<EmergencyPatient[]>([]);
  const patientLoading = ref(false);
  const selectedPatient = ref<EmergencyPatient | null>(null);
  const userOptions = ref<EmergencyProjectUser[]>([]);
  const userLoading = ref(false);

  function resetRecordForm() {
    Object.assign(recordForm, emptyRecordForm());
    selectedPatient.value = null;
    patientOptions.value = [];
    moduleDefinition.value.details.forEach(field => {
      recordForm.details[field.key] = '';
    });
    formRef.value?.clearValidate();
  }

  function detailNumberValue(key: string) {
    const value = recordForm.details[key];
    return typeof value === 'number' ? value : undefined;
  }

  function updateDetailNumber(key: string, value: number | undefined) {
    recordForm.details[key] = value ?? '';
  }

  async function searchPatients(query: string) {
    if (formMode.value === 'edit' || query.trim().length < 1) {
      patientOptions.value = [];
      return;
    }
    patientLoading.value = true;
    try {
      patientOptions.value = await searchEmergencyPatients(apiContext.value, query.trim());
    } catch (error) {
      patientOptions.value = [];
      ElMessage.error(apiErrorMessage(error, '患者查询失败'));
    } finally {
      patientLoading.value = false;
    }
  }

  function selectPatient(emgSeq?: number) {
    selectedPatient.value = patientOptions.value.find(patient => patient.emgSeq === emgSeq) || null;
  }

  async function searchUsers(query = '') {
    userLoading.value = true;
    try {
      userOptions.value = await searchEmergencyProjectUsers(apiContext.value, query);
    } catch {
      userOptions.value = [];
    } finally {
      userLoading.value = false;
    }
  }

  function openCreate() {
    if (!permissions.value.canCreate) return;
    formMode.value = 'create';
    resetRecordForm();
    formOpen.value = true;
    void searchUsers();
  }

  function openEdit() {
    const record = selectedRecord.value;
    if (!record || !permissions.value.canUpdate) return;
    formMode.value = 'edit';
    resetRecordForm();
    Object.assign(recordForm, {
      emgSeq: record.emgSeq,
      title: record.title,
      priority: record.priority,
      currentNode: record.currentNode || '',
      location: record.location || '',
      assignedUserId: record.assignedUserId || undefined,
      dueAt: toPickerValue(record.dueAt),
      details: Object.fromEntries(moduleDefinition.value.details.map(field => [field.key, String(record.details?.[field.key] ?? '')]))
    });
    selectedPatient.value = {emgSeq: record.emgSeq, cstNam: record.patientName, vstCad: record.visitCard};
    patientOptions.value = [selectedPatient.value];
    formOpen.value = true;
    void searchUsers().then(() => {
      if (record.assignedUserId && !userOptions.value.some(user => user.userId === record.assignedUserId)) {
        userOptions.value.push({
          userId: record.assignedUserId,
          employeeNo: '',
          userName: '',
          realName: record.assignedName || `人员 ${record.assignedUserId}`,
          departmentId: 0,
          departmentName: ''
        });
      }
    });
  }

  function normalizedDetails() {
    return Object.fromEntries(
      Object.entries(recordForm.details)
        .map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])
        .filter(([, value]) => value !== '' && value !== undefined && value !== null)
    );
  }

  async function saveRecord() {
    if (!formRef.value || !(await formRef.value.validate().catch(() => false))) return;
    const current = selectedRecord.value;
    formSaving.value = true;
    try {
      const common = {
        title: recordForm.title.trim(),
        priority: recordForm.priority,
        currentNode: recordForm.currentNode.trim(),
        location: recordForm.location.trim(),
        assignedUserId: recordForm.assignedUserId || 0,
        dueAt: recordForm.dueAt || '',
        details: normalizedDetails()
      };
      let saved: EmergencyRecord;
      if (formMode.value === 'edit' && current) {
        saved = await updateEmergencyRecord(apiContext.value, resource.value, current.recordId, {
          ...common,
          version: current.version
        });
      } else {
        saved = await createEmergencyRecord(apiContext.value, resource.value, {
          ...common,
          emgSeq: Number(recordForm.emgSeq)
        });
      }
      formOpen.value = false;
      ElMessage.success(formMode.value === 'edit' ? '协同记录已更新' : '协同记录已创建');
      await refreshWorkspace();
      if (detailOpen.value) await loadDetail(saved.recordId);
    } catch (error) {
      if (error instanceof EmergencyCoordinationApiError && error.status === 409) {
        ElMessage.warning('记录已被其他人员更新，已重新加载最新数据');
        if (current) await loadDetail(current.recordId);
      } else {
        ElMessage.error(apiErrorMessage(error, '保存失败'));
      }
    } finally {
      formSaving.value = false;
    }
  }

  return {
    formOpen,
    formSaving,
    formMode,
    formRef,
    recordForm,
    formRules,
    patientOptions,
    patientLoading,
    selectedPatient,
    userOptions,
    userLoading,
    detailNumberValue,
    updateDetailNumber,
    searchPatients,
    selectPatient,
    searchUsers,
    openCreate,
    openEdit,
    saveRecord
  };
}
