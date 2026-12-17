import {computed, reactive, ref, type ComputedRef} from 'vue';
import {ElMessage} from 'element-plus';
import type {WorkstationPatient} from '@emis/ui-vue';
import type {BusinessApplicationProps, DoctorWorkstationPageContract} from '@emis/runtime-contract';
import {
  listDoctorPatients, listDoctorRecords,
  type DoctorListQuery, type DoctorPatient, type DoctorPermissionSet, type DoctorWorkstationApiContext
} from '../doctor-workstation-api';
import {
  flattenRecord, patientArea, stateLabel, text, today, weekAgo, workstationAreas, type DisplayRow
} from './doctor-workstation-shared';

export interface DoctorWorkstationListDeps {
  props: BusinessApplicationProps;
  context: ComputedRef<DoctorWorkstationApiContext>;
  currentPage: ComputedRef<DoctorWorkstationPageContract>;
}

export function useDoctorWorkstationList({props, context, currentPage}: DoctorWorkstationListDeps) {
  const patients = ref<DoctorPatient[]>([]);
  const rows = ref<DisplayRow[]>([]);
  const total = ref(0);
  const selectedEmgSeq = ref<number>();
  const patientSearch = ref('');
  const loadingPatients = ref(false);
  const loadingRows = ref(false);
  const initialLoading = ref(true);
  const errorMessage = ref('');
  const permissions = ref<DoctorPermissionSet>({query: false, create: false, update: false, delete: false, export: false});
  const filters = reactive({condition: '', dateRange: [weekAgo(), today()] as [string, string], state: '', pageNum: 1, pageSize: 20});

  const selectedRevocations = ref<DisplayRow[]>([]);

  const selectedPatient = computed(() => patients.value.find(patient => Number(patient.emgSeq) === selectedEmgSeq.value));
  const isOrderPage = computed(() => currentPage.value.key === 'doctor-orders');
  const isRevocationPage = computed(() => currentPage.value.key === 'doctor-order-revocations');
  const isChargePage = computed(() => currentPage.value.key === 'doctor-fee-cancellations');
  const stateOptions = computed(() => isChargePage.value
    ? [['PENDING', '待处理'], ['ACTIVE', '进行中'], ['CHARGED', '已收费'], ['CANCELLED', '已撤销']]
    : [['PENDING', '待处理'], ['ACTIVE', '进行中'], ['SPLIT', '已拆分'], ['EXECUTED', '已执行'], ['STOPPED', '已停止'], ['CANCELLED', '已撤销']]
  );

  function listQuery(): DoctorListQuery {
    return {
      condition: filters.condition.trim(), emgSeq: selectedEmgSeq.value,
      startDate: filters.dateRange?.[0] || '', endDate: filters.dateRange?.[1] || '', state: filters.state,
      pageNum: filters.pageNum, pageSize: filters.pageSize
    };
  }

  async function loadPatients() {
    if (!props.projectId) return;
    loadingPatients.value = true;
    try {
      const pageSize = 100;
      const result = await listDoctorPatients(context.value, currentPage.value.permissionModule, {pageNum: 1, pageSize});
      const patientRows = [...result.rows];
      let pageNum = 2;
      while (patientRows.length < result.total && pageNum <= 100) {
        const next = await listDoctorPatients(context.value, currentPage.value.permissionModule, {pageNum, pageSize});
        patientRows.push(...next.rows);
        permissions.value = next.permissions;
        if (!next.rows.length) break;
        pageNum += 1;
      }
      patients.value = patientRows;
      permissions.value = result.permissions;
      const stillExists = selectedEmgSeq.value !== undefined
        && patients.value.some(patient => Number(patient.emgSeq) === selectedEmgSeq.value);
      if (!stillExists) {
        const firstPatient = workstationAreas
          .map(area => patients.value.find(patient => patientArea(patient) === area))
          .find(Boolean);
        selectedEmgSeq.value = firstPatient?.emgSeq ? Number(firstPatient.emgSeq) : undefined;
      }
    } catch (error) {
      patients.value = [];
      selectedEmgSeq.value = undefined;
      errorMessage.value = error instanceof Error ? error.message : '在床患者查询失败';
    } finally {
      loadingPatients.value = false;
    }
  }

  async function loadRows() {
    if (!props.projectId) {
      errorMessage.value = '缺少项目上下文';
      initialLoading.value = false;
      return;
    }
    if (!selectedEmgSeq.value) {
      rows.value = [];
      total.value = 0;
      initialLoading.value = false;
      return;
    }
    loadingRows.value = true;
    errorMessage.value = '';
    try {
      const result = await listDoctorRecords(
        context.value, currentPage.value.permissionModule, currentPage.value.resource, listQuery()
      );
      rows.value = result.rows.map(flattenRecord);
      total.value = result.total;
      permissions.value = result.permissions;
      selectedRevocations.value = [];
    } catch (error) {
      rows.value = [];
      total.value = 0;
      errorMessage.value = error instanceof Error ? error.message : `${currentPage.value.title}查询失败`;
    } finally {
      loadingRows.value = false;
      initialLoading.value = false;
    }
  }

  async function loadPage() {
    initialLoading.value = true;
    await loadPatients();
    await loadRows();
  }

  function selectPatient(patient: WorkstationPatient) {
    selectedEmgSeq.value = Number(patient.emgSeq);
    filters.pageNum = 1;
    void loadRows();
  }

  function submitFilters() {
    filters.pageNum = 1;
    void loadRows();
  }

  function resetFilters() {
    filters.condition = '';
    filters.dateRange = [weekAgo(), today()];
    filters.state = '';
    filters.pageNum = 1;
    void loadRows();
  }

  function exportCsv() {
    if (!rows.value.length) {
      ElMessage.warning('当前没有可导出的数据');
      return;
    }
    const columns = isChargePage.value
      ? [['businessNo', '费用编号'], ['xmmc', '项目名称'], ['fymc', '费用名称'], ['sl', '数量'], ['dw', '单位'], ['dj', '单价'], ['jine', '金额'], ['state', '状态']]
      : [['businessNo', '医嘱编号'], ['orderName', '医嘱名称'], ['ypgg', '规格'], ['drugQuan', '剂量'], ['zxdw', '单位'], ['frequName', '频次'], ['supplyName', '给药方式'], ['state', '状态']];
    const quote = (value: unknown) => `"${text(value).replace(/"/g, '""')}"`;
    const csv = [columns.map(column => column[1]), ...rows.value.map(row => columns.map(column => column[0] === 'state' ? stateLabel(row.state) : row[column[0]]))]
      .map(line => line.map(quote).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], {type: 'text/csv;charset=utf-8'}));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${currentPage.value.title}-${today()}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return {
    patients, rows, total, selectedEmgSeq, patientSearch, loadingPatients, loadingRows,
    initialLoading, errorMessage, permissions, filters, selectedRevocations,
    selectedPatient, isOrderPage, isRevocationPage, isChargePage, stateOptions,
    loadPatients, loadRows, loadPage, selectPatient, submitFilters, resetFilters, exportCsv
  };
}
