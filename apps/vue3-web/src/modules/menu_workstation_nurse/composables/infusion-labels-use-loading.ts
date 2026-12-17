import * as QRCode from 'qrcode';
import {
  InfusionLabelApiError,
  listInfusionLabels,
  type InfusionLabel
} from '../infusion-label-api';
import {listNursePatients, type NursePatient} from '../nurse-workstation-api';
import {
  DEFAULT_PAGE_SIZE,
  INFUSION_LABEL_MODULE,
  localDateText,
  type Props
} from './infusion-labels-shared';
import type {InfusionLabelsState} from './infusion-labels-use-state';

export type InfusionLabelsLoadingDeps = {props: Props; state: InfusionLabelsState};

export function useInfusionLabelsLoading(deps: InfusionLabelsLoadingDeps) {
  const {props} = deps;
  const {
    context, filters, patients, labels, total, selectedEncounterSequence,
    selectedPrescriptionNumbers, permissions, qrCodeUrls, isInitialLoading,
    isPatientLoading, isLabelLoading, listError, patientError, listErrorCode
  } = deps.state;

  /** 查询当前权限范围内的在床患者，供输液贴按急诊序号筛选。 */
  async function loadPatients() {
    if (!props.projectId) {
      patients.value = [];
      patientError.value = '缺少项目上下文';
      return;
    }
    isPatientLoading.value = true;
    patientError.value = '';
    try {
      const result = await listNursePatients(context.value, INFUSION_LABEL_MODULE, {
        pageNum: 1,
        pageSize: 100,
        startDate: '',
        endDate: ''
      });
      patients.value = result.rows || [];
      if (selectedEncounterSequence.value && !patients.value.some(patient => Number(patient.emgSeq) === selectedEncounterSequence.value)) {
        selectedEncounterSequence.value = undefined;
      }
    } catch (error) {
      patients.value = [];
      patientError.value = error instanceof Error ? error.message : '在床患者查询失败';
    } finally {
      isPatientLoading.value = false;
    }
  }

  /** 按患者、执行日期和打印状态查询输液贴，并重建当前页二维码。 */
  async function loadLabels() {
    if (!props.projectId) {
      labels.value = [];
      total.value = 0;
      listError.value = '缺少项目上下文';
      listErrorCode.value = 'PROJECT_CONTEXT_MISSING';
      isInitialLoading.value = false;
      return;
    }
    isLabelLoading.value = true;
    listError.value = '';
    listErrorCode.value = '';
    selectedPrescriptionNumbers.value = [];
    try {
      const result = await listInfusionLabels(context.value, {
        emgSeq: selectedEncounterSequence.value,
        executionDate: filters.executionDate,
        printStatus: filters.printStatus,
        pageNum: filters.pageNum,
        pageSize: filters.pageSize
      });
      labels.value = result.rows || [];
      total.value = result.total || 0;
      permissions.value = result.permissions || permissions.value;
      await buildQrCodes(labels.value);
    } catch (error) {
      labels.value = [];
      total.value = 0;
      qrCodeUrls.value = {};
      listError.value = error instanceof Error ? error.message : '输液贴查询失败';
      listErrorCode.value = error instanceof InfusionLabelApiError ? error.code : 'INFUSION_LABEL_ERROR';
    } finally {
      isLabelLoading.value = false;
      isInitialLoading.value = false;
    }
  }

  /** 并行生成当前页处方二维码，二维码只包含 cfh 兼容标识与处方号。 */
  async function buildQrCodes(rows: InfusionLabel[]) {
    const entries = await Promise.all(rows.map(async label => {
      try {
        const url = await QRCode.toDataURL(`cfh:${label.prescriptionNumber}`, {
          width: 88,
          margin: 0,
          errorCorrectionLevel: 'M',
          color: {dark: '#172033', light: '#FFFFFF'}
        });
        return [label.prescriptionNumber, url] as const;
      } catch {
        return [label.prescriptionNumber, ''] as const;
      }
    }));
    qrCodeUrls.value = Object.fromEntries(entries);
  }

  /** 选择患者并回到第一页，随后只查询该次急诊就诊的输液贴。 */
  function selectPatient(patient?: NursePatient) {
    selectedEncounterSequence.value = patient?.emgSeq ? Number(patient.emgSeq) : undefined;
    filters.pageNum = 1;
    void loadLabels();
  }

  /** 提交顶部筛选条件，保留当前患者并回到第一页。 */
  function submitFilters() {
    filters.pageNum = 1;
    void loadLabels();
  }

  /** 恢复当天未打印条件并清除患者筛选。 */
  function resetFilters() {
    Object.assign(filters, {
      bedArea: '',
      patientSearch: '',
      executionDate: localDateText(new Date()),
      printStatus: 'UNPRINTED',
      pageNum: 1,
      pageSize: DEFAULT_PAGE_SIZE
    });
    selectedEncounterSequence.value = undefined;
    void loadLabels();
  }

  /** 切换页码后重新查询，选中状态不会跨页保留。 */
  function changePage(page: number) {
    filters.pageNum = page;
    void loadLabels();
  }

  /** 切换每页数量后回到第一页，避免请求不存在的页码。 */
  function changePageSize(pageSize: number) {
    filters.pageSize = pageSize;
    filters.pageNum = 1;
    void loadLabels();
  }

  return {
    loadPatients,
    loadLabels,
    buildQrCodes,
    selectPatient,
    submitFilters,
    resetFilters,
    changePage,
    changePageSize
  };
}

export type InfusionLabelsLoading = ReturnType<typeof useInfusionLabelsLoading>;
