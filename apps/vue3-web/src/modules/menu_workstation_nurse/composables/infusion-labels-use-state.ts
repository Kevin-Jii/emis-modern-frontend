import {computed, reactive, ref} from 'vue';
import type {PaginationModel} from '@emis/ui-vue';
import type {
  InfusionLabel,
  InfusionLabelApiContext,
  InfusionLabelPermissionSet
} from '../infusion-label-api';
import type {NursePatient} from '../nurse-workstation-api';
import {
  DEFAULT_PAGE_SIZE,
  localDateText,
  patientBed,
  patientBedArea,
  type Props
} from './infusion-labels-shared';

export type InfusionLabelsStateDeps = {props: Props};

export function useInfusionLabelsState(deps: InfusionLabelsStateDeps) {
  const {props} = deps;

  const context = computed<InfusionLabelApiContext>(() => ({
    apiBaseUrl: props.apiBaseUrl,
    projectId: props.projectId,
    accessToken: props.accessToken
  }));
  const filters = reactive({
    bedArea: '',
    patientSearch: '',
    executionDate: localDateText(new Date()),
    printStatus: 'UNPRINTED' as 'UNPRINTED' | 'PRINTED',
    pageNum: 1,
    pageSize: DEFAULT_PAGE_SIZE
  });
  const patients = ref<NursePatient[]>([]);
  const labels = ref<InfusionLabel[]>([]);
  const total = ref(0);
  const selectedEncounterSequence = ref<number>();
  const selectedPrescriptionNumbers = ref<string[]>([]);
  const permissions = ref<InfusionLabelPermissionSet>({
    query: false,
    create: false,
    update: false,
    delete: false,
    export: false
  });
  const qrCodeUrls = ref<Record<string, string>>({});
  const isInitialLoading = ref(true);
  const isPatientLoading = ref(false);
  const isLabelLoading = ref(false);
  const isSorting = ref(false);
  const printModeInProgress = ref<'PREVIEW' | 'PRINT'>();
  const listError = ref('');
  const patientError = ref('');
  const listErrorCode = ref('');
  const draggingPrescriptionNumber = ref('');
  const previewVisible = ref(false);
  const previewUrl = ref('');
  const previewFileName = ref('输液贴预览.pdf');

  const visiblePatients = computed(() => {
    const keyword = filters.patientSearch.trim().toLowerCase();
    return patients.value.filter(patient => {
      const inArea = !filters.bedArea || patientBedArea(patient) === filters.bedArea;
      if (!inArea) {
        return false;
      }
      if (!keyword) {
        return true;
      }
      return [patient.cstNam, patient.vstCad, patientBed(patient)]
        .some(value => String(value || '').toLowerCase().includes(keyword));
    });
  });
  const selectedPatient = computed(() => patients.value.find(patient => Number(patient.emgSeq) === selectedEncounterSequence.value));
  const allPageLabelsSelected = computed(() => (
    labels.value.length > 0 && labels.value.every(label => selectedPrescriptionNumbers.value.includes(label.prescriptionNumber))
  ));
  const isPrintSubmitting = computed(() => Boolean(printModeInProgress.value));
  const isPermissionDenied = computed(() => listErrorCode.value === 'PERMISSION_DENIED');
  const isExternalUnavailable = computed(() => [
    'EXTERNAL_SYSTEM_UNAVAILABLE',
    'EXTERNAL_SYSTEM_TIMEOUT',
    'EXTERNAL_SYSTEM_ERROR'
  ].includes(listErrorCode.value));
  const pageConfig = computed<PaginationModel>({
    get: () => ({total: total.value, currentPage: filters.pageNum, pageSize: filters.pageSize}),
    set: value => {
      filters.pageNum = value.currentPage ?? value.pageNum ?? 1;
      filters.pageSize = value.pageSize;
    }
  });

  return {
    context,
    filters,
    patients,
    labels,
    total,
    selectedEncounterSequence,
    selectedPrescriptionNumbers,
    permissions,
    qrCodeUrls,
    isInitialLoading,
    isPatientLoading,
    isLabelLoading,
    isSorting,
    printModeInProgress,
    listError,
    patientError,
    listErrorCode,
    draggingPrescriptionNumber,
    previewVisible,
    previewUrl,
    previewFileName,
    visiblePatients,
    selectedPatient,
    allPageLabelsSelected,
    isPrintSubmitting,
    isPermissionDenied,
    isExternalUnavailable,
    pageConfig
  };
}

export type InfusionLabelsState = ReturnType<typeof useInfusionLabelsState>;
