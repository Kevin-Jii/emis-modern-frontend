/**
 * 工作站患者模块的院区差异配置。
 *
 * 页面和控制器只能读取这里定义的业务能力，不应直接比较 hospitalCode。
 * 新院区上线时优先增加配置覆盖；只有接口参数、校验或提交流程确实不同时，
 * 才应在独立 strategy 中扩展行为。
 */
export type WorkstationPatientVariantConfig = Readonly<{
  directory: Readonly<{
    patientIdentifier: 'visit-card' | 'medical-record';
    showEmergencyBedColumns: boolean;
    showTemporaryInfusionColumn: boolean;
    showModifiedByColumn: boolean;
    preliminaryDiagnosisLabel: string;
  }>;
  filters: Readonly<{
    showFirstDiagnosisStatus: boolean;
    showSignatureStatus: boolean;
    showDepartment: boolean;
    showUnwrittenMedicalRecord: boolean;
    showTemporaryInfusion: boolean;
  }>;
  actions: Readonly<{
    primaryActionsLocation: 'direct' | 'more';
    showNursingManagementDirectForNurse: boolean;
    showNursingManagementMoreForNurse: boolean;
    showNursingManagementMoreForDoctor: boolean;
    showOutcomeRegisterForNurse: boolean;
    showOutcomeRecordForNurse: boolean;
    showGreenChannel: boolean;
    showVisitHistory: boolean;
    showExamResults: boolean;
  }>;
  outcome: Readonly<{
    transferredHospitalControl: 'text' | 'dictionary';
    showDeathDiagnosis: boolean;
    showDisposal: boolean;
    showRemark: boolean;
    showRosc: boolean;
    showIntubation: boolean;
  }>;
}>;

export type WorkstationPatientVariantOverride = {
  directory?: Partial<WorkstationPatientVariantConfig['directory']>;
  filters?: Partial<WorkstationPatientVariantConfig['filters']>;
  actions?: Partial<WorkstationPatientVariantConfig['actions']>;
  outcome?: Partial<WorkstationPatientVariantConfig['outcome']>;
};

const DEFAULT_VARIANT: WorkstationPatientVariantConfig = {
  directory: {
    patientIdentifier: 'visit-card',
    showEmergencyBedColumns: true,
    showTemporaryInfusionColumn: false,
    showModifiedByColumn: true,
    preliminaryDiagnosisLabel: '初步印象'
  },
  filters: {
    showFirstDiagnosisStatus: false,
    showSignatureStatus: true,
    showDepartment: false,
    showUnwrittenMedicalRecord: false,
    showTemporaryInfusion: false
  },
  actions: {
    primaryActionsLocation: 'direct',
    showNursingManagementDirectForNurse: true,
    showNursingManagementMoreForNurse: true,
    showNursingManagementMoreForDoctor: false,
    showOutcomeRegisterForNurse: false,
    showOutcomeRecordForNurse: false,
    showGreenChannel: false,
    showVisitHistory: false,
    showExamResults: false
  },
  outcome: {
    transferredHospitalControl: 'text',
    showDeathDiagnosis: false,
    showDisposal: false,
    showRemark: false,
    showRosc: false,
    showIntubation: false
  }
};

// 这里只保存相对默认行为的差异，避免复制整份页面配置。
const HOSPITAL_VARIANT_OVERRIDES: Readonly<Record<string, WorkstationPatientVariantOverride>> = {
  '8': {
    actions: {showOutcomeRecordForNurse: true}
  },
  '11': {
    outcome: {showDisposal: true}
  },
  '12': {
    directory: {preliminaryDiagnosisLabel: '主诉'},
    actions: {
      showNursingManagementMoreForNurse: false,
      showOutcomeRegisterForNurse: true,
      showOutcomeRecordForNurse: true
    },
    outcome: {showRemark: true}
  },
  '13': {
    filters: {
      showFirstDiagnosisStatus: true,
      showSignatureStatus: false,
      showDepartment: true,
      showUnwrittenMedicalRecord: true
    },
    actions: {
      primaryActionsLocation: 'more',
      showNursingManagementDirectForNurse: false,
      showNursingManagementMoreForDoctor: true,
      showOutcomeRegisterForNurse: true,
      showOutcomeRecordForNurse: true,
      showGreenChannel: true,
      showVisitHistory: true
    },
    outcome: {
      transferredHospitalControl: 'dictionary',
      showDeathDiagnosis: true,
      showRosc: true,
      showIntubation: true
    }
  },
  '14': {
    directory: {
      patientIdentifier: 'medical-record',
      showEmergencyBedColumns: false,
      showTemporaryInfusionColumn: true,
      showModifiedByColumn: false
    },
    filters: {showTemporaryInfusion: true},
    actions: {
      showOutcomeRegisterForNurse: true,
      showOutcomeRecordForNurse: true,
      showExamResults: true
    }
  }
};

function normalizedHospitalCode(value: string | number | undefined) {
  const code = Number(value);
  return Number.isFinite(code) ? String(code) : '';
}

/**
 * 解析工作站的最终院区配置。
 *
 * runtimeOverride 为宿主或后端项目配置预留，不需要改组件模板即可动态覆盖能力。
 * 每个业务域执行浅合并，返回值及子对象冻结，防止页面运行时意外修改共享规则。
 */
export function resolveWorkstationPatientVariant(
  hospitalCode?: string | number,
  runtimeOverride: WorkstationPatientVariantOverride = {}
): WorkstationPatientVariantConfig {
  const hospitalOverride = HOSPITAL_VARIANT_OVERRIDES[normalizedHospitalCode(hospitalCode)] || {};
  return Object.freeze({
    directory: Object.freeze({
      ...DEFAULT_VARIANT.directory,
      ...hospitalOverride.directory,
      ...runtimeOverride.directory
    }),
    filters: Object.freeze({
      ...DEFAULT_VARIANT.filters,
      ...hospitalOverride.filters,
      ...runtimeOverride.filters
    }),
    actions: Object.freeze({
      ...DEFAULT_VARIANT.actions,
      ...hospitalOverride.actions,
      ...runtimeOverride.actions
    }),
    outcome: Object.freeze({
      ...DEFAULT_VARIANT.outcome,
      ...hospitalOverride.outcome,
      ...runtimeOverride.outcome
    })
  });
}
