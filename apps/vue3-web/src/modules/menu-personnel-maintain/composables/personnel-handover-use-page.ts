import {computed, onMounted, reactive, ref, watch, type ComputedRef} from 'vue';
import {ElMessage, ElMessageBox} from 'element-plus';
import {listPersonnelStaff, type PersonnelMaintainApiContext, type PersonnelPermissions} from '../personnel-maintain-api';
import {listPersonnelShifts, type PersonnelShift} from '../personnel-shift-maintenance-api';
import {
  affirmPersonnelHandover,
  createPersonnelHandover,
  deletePersonnelHandover,
  emptyHandoverDetail,
  getPersonnelHandover,
  importPersonnelHandoverPatients,
  listPersonnelHandovers,
  searchPersonnelDoctors,
  updatePersonnelHandover,
  type PersonnelDoctorOption,
  type PersonnelHandover,
  type PersonnelHandoverDetail,
  type PersonnelHandoverInput,
  type PersonnelHandoverKind
} from '../personnel-handover-api';
import {handoverErrorText, isMessageBoxCancel, todayDate} from './personnel-handover-shared';

type DialogMode = 'create' | 'edit' | 'view' | null;

export function usePersonnelHandoverPage(
  context: ComputedRef<PersonnelMaintainApiContext>,
  kind: ComputedRef<PersonnelHandoverKind>
) {
  const rows = ref<PersonnelHandover[]>([]);
  const total = ref(0);
  const pageNum = ref(1);
  const pageSize = ref(20);
  const dateRange = ref<[string, string]>([todayDate(), todayDate()]);
  const permissions = ref<PersonnelPermissions>({query: false, create: false, update: false, delete: false});
  const isLoading = ref(false);
  const isSaving = ref(false);
  const deletingId = ref<number | null>(null);
  const errorMessage = ref('');
  const formError = ref('');
  const dialog = ref<DialogMode>(null);
  const doctors = ref<PersonnelDoctorOption[]>([]);
  const shifts = ref<PersonnelShift[]>([]);
  const form = reactive<PersonnelHandoverInput>(emptyForm());

  const dialogOpen = computed({
    get: () => dialog.value !== null,
    set: (value: boolean) => {
      if (!value) closeDialog();
    }
  });
  const dialogTitle = computed(() => {
    if (dialog.value === 'view') return '查看交接班';
    if (dialog.value === 'edit') return '编辑交接班';
    return '新增交接班';
  });
  const readOnly = computed(() => dialog.value === 'view');
  const canCreate = computed(() => permissions.value.create);
  const canUpdate = computed(() => permissions.value.update);
  const canDelete = computed(() => permissions.value.delete);

  function emptyForm(): PersonnelHandoverInput {
    return {
      jjid: 0,
      jobFlag: kind.value === 'doctor' ? 0 : 1,
      jjbc: undefined,
      outgoingEmployeeNumbers: [],
      successorEmployeeNumbers: [],
      fzrsTjms: '',
      announcements: '',
      details: [],
      version: 0
    };
  }

  function resetForm() {
    Object.assign(form, emptyForm());
    formError.value = '';
  }

  function closeDialog() {
    dialog.value = null;
    resetForm();
  }

  async function loadDoctors() {
    try {
      if (kind.value === 'doctor') {
        doctors.value = await searchPersonnelDoctors(context.value);
        return;
      }
      const staff = await listPersonnelStaff(context.value, {pageNum: 1, pageSize: 200});
      doctors.value = staff.rows.map(item => ({
        userId: item.userId,
        USERNO: item.empId,
        USERNAME: item.empName,
        departmentId: item.departmentId,
        departmentName: item.departmentName,
        roleKeys: item.roleKeys
      }));
    } catch (error) {
      doctors.value = [];
      formError.value = handoverErrorText(error, '人员目录加载失败');
    }
  }

  async function loadShifts() {
    if (kind.value === 'doctor') {
      shifts.value = [];
      return;
    }
    try {
      const page = await listPersonnelShifts(context.value, {pageNum: 1, pageSize: 200, useflag: 1});
      shifts.value = page.rows;
    } catch (error) {
      shifts.value = [];
      formError.value = handoverErrorText(error, '班次目录加载失败');
    }
  }

  async function loadRows() {
    if (!context.value.projectId) {
      rows.value = [];
      errorMessage.value = '未获取项目上下文，页面不会发起交接班请求';
      return;
    }
    isLoading.value = true;
    errorMessage.value = '';
    try {
      const [startDate, endDate] = dateRange.value;
      const page = await listPersonnelHandovers(context.value, kind.value, {
        startDate,
        endDate,
        pageNum: pageNum.value,
        pageSize: pageSize.value
      });
      rows.value = page.rows;
      total.value = page.total;
      permissions.value = page.permissions;
    } catch (error) {
      rows.value = [];
      total.value = 0;
      errorMessage.value = handoverErrorText(error, '交接班列表加载失败');
    } finally {
      isLoading.value = false;
    }
  }

  async function openCreate() {
    resetForm();
    dialog.value = 'create';
    await Promise.all([loadDoctors(), loadShifts()]);
  }

  async function openRecord(row: PersonnelHandover, mode: 'edit' | 'view') {
    formError.value = '';
    dialog.value = mode;
    try {
      const detail = await getPersonnelHandover(context.value, kind.value, row.jjid);
      Object.assign(form, {
        jjid: detail.jjid,
        jobFlag: detail.jobFlag,
        jjbc: detail.jjbc,
        outgoingEmployeeNumbers: [...(detail.outgoingEmployeeNumbers || [])],
        successorEmployeeNumbers: [...(detail.successorEmployeeNumbers || [])],
        fzrsTjms: detail.fzrsTjms || '',
        announcements: detail.announcements || '',
        details: (detail.jieBanMxList || []).map(item => ({...emptyHandoverDetail(), ...item})),
        version: detail.version
      });
      await Promise.all([loadDoctors(), loadShifts()]);
    } catch (error) {
      closeDialog();
      errorMessage.value = handoverErrorText(error, '交接班详情加载失败');
    }
  }

  function addDetail() {
    form.details.push(emptyHandoverDetail());
  }

  function removeDetail(index: number) {
    form.details.splice(index, 1);
  }

  async function importPatients() {
    formError.value = '';
    try {
      await importPersonnelHandoverPatients(context.value, kind.value, {
        jjbc: form.jjbc,
        startDate: dateRange.value[0],
        endDate: dateRange.value[1]
      });
    } catch (error) {
      formError.value = handoverErrorText(error, '在床患者导入失败');
    }
  }

  async function save() {
    if (readOnly.value) return;
    if (kind.value === 'doctor' && form.outgoingEmployeeNumbers.length === 0) {
      formError.value = '请选择交班人';
      return;
    }
    if (form.successorEmployeeNumbers.length === 0) {
      formError.value = '请选择接班人';
      return;
    }
    isSaving.value = true;
    formError.value = '';
    try {
      const payload: PersonnelHandoverInput = {
        ...form,
        jobFlag: kind.value === 'doctor' ? 0 : 1,
        details: form.details.map(item => ({...item}))
      };
      if (dialog.value === 'edit') {
        await updatePersonnelHandover(context.value, kind.value, payload);
        ElMessage.success('交接班已保存');
      } else {
        await createPersonnelHandover(context.value, kind.value, payload);
        ElMessage.success('交接班已新增');
      }
      closeDialog();
      await loadRows();
    } catch (error) {
      formError.value = handoverErrorText(error, '交接班保存失败');
    } finally {
      isSaving.value = false;
    }
  }

  async function affirm(row: PersonnelHandover) {
    if (kind.value !== 'doctor' || !canUpdate.value) return;
    try {
      await affirmPersonnelHandover(context.value, row.jjid, row.version);
      ElMessage.success('已确认接班');
      await loadRows();
    } catch (error) {
      errorMessage.value = handoverErrorText(error, '确认接班失败');
    }
  }

  async function remove(row: PersonnelHandover) {
    if (!canDelete.value || deletingId.value !== null) return;
    try {
      await ElMessageBox.confirm('确认删除当前交接班记录吗？', '删除交接班', {
        type: 'warning',
        confirmButtonText: '确认删除',
        cancelButtonText: '取消'
      });
    } catch (error) {
      if (!isMessageBoxCancel(error)) errorMessage.value = handoverErrorText(error, '删除确认失败');
      return;
    }
    deletingId.value = row.jjid;
    try {
      await deletePersonnelHandover(context.value, kind.value, row.jjid, row.version);
      ElMessage.success('交接班已删除');
      if (rows.value.length === 1 && pageNum.value > 1) pageNum.value -= 1;
      await loadRows();
    } catch (error) {
      errorMessage.value = handoverErrorText(error, '交接班删除失败');
    } finally {
      deletingId.value = null;
    }
  }

  function search() {
    pageNum.value = 1;
    void loadRows();
  }

  watch(() => [context.value.projectId, context.value.accessToken, kind.value], () => {
    pageNum.value = 1;
    rows.value = [];
    void loadRows();
  });

  onMounted(() => void loadRows());

  return {
    rows, total, pageNum, pageSize, dateRange, permissions, isLoading, isSaving, deletingId,
    errorMessage, formError, dialog, dialogOpen, dialogTitle, readOnly, canCreate, canUpdate, canDelete,
    doctors, shifts, form, loadRows, search, openCreate, openRecord, addDetail, removeDetail,
    importPatients, save, affirm, remove, closeDialog
  };
}
