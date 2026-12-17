import {computed, reactive, ref, type ComputedRef} from 'vue';
import type {PaginationModel, WorkstationPatient} from '@emis/ui-vue';
import {ElMessage} from 'element-plus';
import {
  listDepartmentStatistics, listNursePatients, listNurseRecords,
  type NurseListQuery, type NursePatient, type NursePermissionSet, type NurseWorkstationApiContext
} from '../nurse-workstation-api';
import type {NurseWorkstationPageContract} from '../nurse-workstation-contract';
import {
  flattenRow, patientArea, readValue, today, weekAgo, workstationAreas,
  type DisplayRow, type Props
} from './nurse-workstation-shared';

export interface NurseWorkstationListDeps {
  props: Props;
  context: ComputedRef<NurseWorkstationApiContext>;
  currentPage: ComputedRef<NurseWorkstationPageContract>;
  isDocumentPrintingPage: ComputedRef<boolean>;
}

export function useNurseWorkstationList({props, context, currentPage, isDocumentPrintingPage}: NurseWorkstationListDeps) {
  const filters = reactive({condition: '', dateRange: [weekAgo(), today()] as [string, string], state: '', pageNum: 1, pageSize: 20});
  const patients = ref<NursePatient[]>([]);
  const rows = ref<DisplayRow[]>([]);
  const total = ref(0);
  const permissions = ref<NursePermissionSet>({query: false, create: false, update: false, delete: false, export: false});
  const selectedEmgSeq = ref<number>();
  const patientSearch = ref('');
  const loadingPatients = ref(false);
  const loadingRows = ref(false);
  const initialLoading = ref(true);
  const errorMessage = ref('');

  const selectedPatient = computed(() => patients.value.find(patient => Number(patient.emgSeq) === selectedEmgSeq.value));
  const showPatientPanel = computed(() => Boolean(currentPage.value.patientScoped));
  const canCreate = computed(() => Boolean(
    currentPage.value.formFields?.length && permissions.value.create
    && (!currentPage.value.patientScoped || selectedPatient.value)
  ));
  const hasRowOperations = computed(() => Boolean(
    (permissions.value.update && (currentPage.value.actions?.length || currentPage.value.formFields?.length))
    || (permissions.value.delete && currentPage.value.formFields?.length)
  ));

  const pageConfig = computed<PaginationModel>({
    get: () => ({total: total.value, currentPage: filters.pageNum, pageSize: filters.pageSize}),
    set: value => {
      filters.pageNum = value.currentPage ?? value.pageNum ?? 1;
      filters.pageSize = value.pageSize;
    }
  });

  function listQuery(): NurseListQuery {
    return {
      condition: filters.condition.trim(), emgSeq: selectedEmgSeq.value,
      startDate: filters.dateRange[0], endDate: filters.dateRange[1], state: filters.state,
      pageNum: filters.pageNum, pageSize: filters.pageSize
    };
  }

  async function loadPatients() {
    if (!showPatientPanel.value || !props.projectId) {
      patients.value = [];
      return;
    }
    loadingPatients.value = true;
    try {
      const pageSize = 100;
      const result = await listNursePatients(context.value, currentPage.value.permissionModule, {
        pageNum: 1, pageSize, startDate: '', endDate: ''
      });
      const patientRows = [...result.rows];
      let pageNum = 2;
      while (patientRows.length < result.total && pageNum <= 100) {
        const next = await listNursePatients(context.value, currentPage.value.permissionModule, {
          pageNum, pageSize, startDate: '', endDate: ''
        });
        patientRows.push(...next.rows);
        if (!next.rows.length) break;
        pageNum += 1;
      }
      patients.value = patientRows;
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
    loadingRows.value = true;
    errorMessage.value = '';
    try {
      const result = currentPage.value.resource === 'department-statistics'
        ? await listDepartmentStatistics(context.value, currentPage.value.permissionModule, listQuery())
        : await listNurseRecords(context.value, currentPage.value.permissionModule, currentPage.value.resource, listQuery());
      rows.value = result.rows.map(row => flattenRow(row));
      total.value = result.total;
      permissions.value = result.permissions;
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
    if (isDocumentPrintingPage.value) {
      initialLoading.value = false;
      return;
    }
    initialLoading.value = true;
    await loadPatients();
    await loadRows();
  }

  function selectPatient(patient?: WorkstationPatient) {
    selectedEmgSeq.value = patient?.emgSeq ? Number(patient.emgSeq) : undefined;
    filters.pageNum = 1;
    void loadRows();
  }

  function submitFilters() {
    filters.pageNum = 1;
    void loadRows();
  }

  function resetFilters() {
    Object.assign(filters, {condition: '', dateRange: [weekAgo(), today()], state: '', pageNum: 1, pageSize: 20});
    void loadRows();
  }

  function handlePageChange(page: number) {
    filters.pageNum = page;
    void loadRows();
  }

  function handlePageSizeChange(size: number) {
    filters.pageSize = size;
    filters.pageNum = 1;
    void loadRows();
  }

  function exportCsv() {
    if (!rows.value.length) {
      ElMessage.warning('当前没有可导出的数据');
      return;
    }
    const columns = currentPage.value.columns;
    const csvCell = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const csv = [columns.map(column => column.label), ...rows.value.map(row => columns.map(column => readValue(row, column.key)))]
      .map(values => values.map(value => csvCell(String(value))).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], {type: 'text/csv;charset=utf-8'}));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${currentPage.value.title}-${today()}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return {
    filters, patients, rows, total, permissions, selectedEmgSeq, patientSearch,
    loadingPatients, loadingRows, initialLoading, errorMessage,
    selectedPatient, showPatientPanel, canCreate, hasRowOperations, pageConfig,
    listQuery, loadPatients, loadRows, loadPage, selectPatient,
    submitFilters, resetFilters, handlePageChange, handlePageSizeChange, exportCsv
  };
}
