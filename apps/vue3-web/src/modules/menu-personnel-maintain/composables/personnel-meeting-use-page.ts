import {computed, onMounted, reactive, ref, watch, type ComputedRef} from 'vue';
import {ElMessage, ElMessageBox} from 'element-plus';
import type {PersonnelMaintainApiContext, PersonnelPermissions} from '../personnel-maintain-api';
import {
  deletePersonnelMorningMeeting,
  emptyMorningMeetingInput,
  importPersonnelMorningMeetingPatients,
  listPersonnelMorningMeetings,
  loadPersonnelMorningMeetingClinicalInfo,
  savePersonnelMorningMeeting,
  type PersonnelMorningMeeting,
  type PersonnelMorningMeetingInput
} from '../personnel-meeting-api';
import {handoverErrorText, isMessageBoxCancel, todayDate} from './personnel-handover-shared';

type DialogMode = 'create' | 'edit' | null;

export function usePersonnelMeetingPage(context: ComputedRef<PersonnelMaintainApiContext>) {
  const rows = ref<PersonnelMorningMeeting[]>([]);
  const total = ref(0);
  const pageNum = ref(1);
  const pageSize = ref(20);
  const beginDate = ref(todayDate());
  const patientName = ref('');
  const bedPlace = ref('');
  const permissions = ref<PersonnelPermissions>({query: false, create: false, update: false, delete: false});
  const isLoading = ref(false);
  const isSaving = ref(false);
  const deletingId = ref<number | null>(null);
  const errorMessage = ref('');
  const formError = ref('');
  const dialog = ref<DialogMode>(null);
  const form = reactive<PersonnelMorningMeetingInput>(emptyMorningMeetingInput(todayDate()));

  const dialogOpen = computed({
    get: () => dialog.value !== null,
    set: (value: boolean) => {
      if (!value) closeDialog();
    }
  });
  const canCreate = computed(() => permissions.value.create);
  const canUpdate = computed(() => permissions.value.update);
  const canDelete = computed(() => permissions.value.delete);

  function closeDialog() {
    dialog.value = null;
    Object.assign(form, emptyMorningMeetingInput(beginDate.value));
    formError.value = '';
  }

  async function loadRows() {
    if (!context.value.projectId) {
      rows.value = [];
      errorMessage.value = '未获取项目上下文，页面不会发起晨会交接请求';
      return;
    }
    isLoading.value = true;
    errorMessage.value = '';
    try {
      const page = await listPersonnelMorningMeetings(context.value, {
        beginDate: beginDate.value,
        cstNam: patientName.value,
        bedPlace: bedPlace.value,
        pageNum: pageNum.value,
        pageSize: pageSize.value
      });
      rows.value = page.rows;
      total.value = page.total;
      permissions.value = page.permissions;
    } catch (error) {
      rows.value = [];
      total.value = 0;
      errorMessage.value = handoverErrorText(error, '晨会交接列表加载失败');
    } finally {
      isLoading.value = false;
    }
  }

  function openCreate() {
    Object.assign(form, emptyMorningMeetingInput(beginDate.value), {
      sourceReference: `manual-${Date.now()}`,
      bedPlace: bedPlace.value
    });
    formError.value = '';
    dialog.value = 'create';
  }

  function openEdit(row: PersonnelMorningMeeting) {
    Object.assign(form, {
      id: row.id,
      meetingDate: row.meetingDate,
      sourceReference: row.sourceReference,
      emgSeq: row.emgSeq,
      vstCad: row.vstCad,
      bedNum: row.bedNum,
      bedPlace: row.bedPlace,
      cstNam: row.cstNam,
      cstSex: row.cstSex,
      cstAge: row.cstAge,
      ryDate: row.ryDate,
      rqDate: row.rqDate,
      hzzd: row.hzzd,
      preDgnCod: row.preDgnCod,
      ycxm: row.ycxm,
      bqbh: row.bqbh,
      jjcs: row.jjcs,
      zdnr: row.zdnr,
      version: row.version
    });
    formError.value = '';
    dialog.value = 'edit';
  }

  async function importPatients(place = '') {
    errorMessage.value = '';
    try {
      await importPersonnelMorningMeetingPatients(context.value, place ? {bedPlace: place} : {});
      await loadRows();
    } catch (error) {
      errorMessage.value = handoverErrorText(error, '在床患者导入失败');
    }
  }

  async function importClinicalInfo(row: PersonnelMorningMeeting) {
    errorMessage.value = '';
    try {
      await loadPersonnelMorningMeetingClinicalInfo(context.value, row.emgSeq);
    } catch (error) {
      errorMessage.value = handoverErrorText(error, '临床信息导入失败');
    }
  }

  async function save() {
    if (!form.cstNam.trim()) {
      formError.value = '请填写患者姓名';
      return;
    }
    if (dialog.value === 'create' && !form.sourceReference.trim()) {
      formError.value = '缺少来源标识，无法新增晨会记录';
      return;
    }
    isSaving.value = true;
    formError.value = '';
    try {
      await savePersonnelMorningMeeting(context.value, {...form});
      ElMessage.success(dialog.value === 'edit' ? '晨会记录已保存' : '晨会记录已新增');
      closeDialog();
      await loadRows();
    } catch (error) {
      formError.value = handoverErrorText(error, '晨会记录保存失败');
    } finally {
      isSaving.value = false;
    }
  }

  async function remove(row: PersonnelMorningMeeting) {
    if (!canDelete.value || deletingId.value !== null) return;
    try {
      await ElMessageBox.confirm(`确认删除“${row.cstNam}”的晨会记录吗？`, '删除晨会记录', {
        type: 'warning',
        confirmButtonText: '确认删除',
        cancelButtonText: '取消'
      });
    } catch (error) {
      if (!isMessageBoxCancel(error)) errorMessage.value = handoverErrorText(error, '删除确认失败');
      return;
    }
    deletingId.value = row.id;
    try {
      await deletePersonnelMorningMeeting(context.value, row.id, row.version);
      ElMessage.success('晨会记录已删除');
      if (rows.value.length === 1 && pageNum.value > 1) pageNum.value -= 1;
      await loadRows();
    } catch (error) {
      errorMessage.value = handoverErrorText(error, '晨会记录删除失败');
    } finally {
      deletingId.value = null;
    }
  }

  function search() {
    pageNum.value = 1;
    void loadRows();
  }

  watch(() => [context.value.projectId, context.value.accessToken], () => {
    pageNum.value = 1;
    rows.value = [];
    void loadRows();
  });

  onMounted(() => void loadRows());

  return {
    rows, total, pageNum, pageSize, beginDate, patientName, bedPlace, permissions,
    isLoading, isSaving, deletingId, errorMessage, formError, dialog, dialogOpen,
    canCreate, canUpdate, canDelete, form, loadRows, search, openCreate, openEdit,
    importPatients, importClinicalInfo, save, remove, closeDialog
  };
}
