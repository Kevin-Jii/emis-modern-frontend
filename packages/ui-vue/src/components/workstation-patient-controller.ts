import {
  resolveWorkstationPatientVariant,
  type WorkstationPatientVariantConfig,
  type WorkstationPatientVariantOverride
} from './workstation-patient-variants';

export type WorkstationPatientRole = 'doctor' | 'nurse';

export type WorkstationPatientDirectoryActionKey =
  | 'edit-information'
  | 'delete-patient'
  | 'sign-patient'
  | 'nursing-management'
  | 'document-management'
  | 'temperature-sheet'
  | 'outcome-register'
  | 'outcome-record'
  | 'consultation-register'
  | 'temporary-order'
  | 'long-term-order'
  | 'bed-allocation'
  | 'wristband-print'
  | 'health-education'
  | 'medical-order-print'
  | 'patient-overview'
  | 'green-channel'
  | 'visit-history'
  | 'exam-results';

export type WorkstationPatientDirectoryRow = Record<string, unknown> & {
  patientId?: string | number;
  emgSeq?: string | number;
  bingrenid?: string;
  vstCad?: string;
  mzh?: string;
  binganhao?: string;
  cstNam?: string;
  cstSexCod?: string;
  cstSexCodName?: string;
  idNbr?: string;
  pheNbr?: string;
  cstAdr?: string;
  bthDat?: string;
  cstAge?: string | number;
  cstAgeCod?: string;
  cstAgeCodeNam?: string;
  emgDat?: string;
  emgDepCod?: string;
  emgDepCodName?: string;
  emgFkCodName?: string;
  emgFkCode?: string;
  cstDspCod?: string;
  preDgnCod?: string;
  hisYsZd?: string;
  cstDspCodName?: string;
  cstDspCodNameNew?: string;
  cstHzqx?: string;
  unFinishWsNum?: string | number;
  grnChl?: string | number;
  hlNum?: string | number;
  wsNum?: string | number;
  rqDate?: string;
  rgDate?: string;
  sqlDat?: string;
  sqlInpatientNum?: string;
  lqBedNam?: string;
  fssBedNam?: string;
  lgBedNam?: string;
  cyBed?: string;
  preUsrNam?: string;
  doctorName?: string;
  modUsrNam?: string;
  shenqianr?: string | number;
  shenqianrName?: string;
  shenqianStatus?: string | number;
  lssyFlag?: string | number;
  version?: string | number;
  signedAt?: string;
};

export type WorkstationPatientDirectoryFilters = {
  startTime: string;
  endTime: string;
  cstNam: string;
  vstCad: string;
  szStatus: string;
  cstDspCod: string;
  shenqianStatus: string;
  emgFkCode: string;
  usingBed: boolean;
  max24hzlflag: boolean;
  noWriteWs: boolean;
  lssyFlag: boolean;
  pageNum: number;
  pageSize: number;
};

export type WorkstationPatientColumn = {
  key: string;
  label: string;
  width?: number;
  minWidth?: number;
};

export type WorkstationPatientDirectoryAction = {
  key: WorkstationPatientDirectoryActionKey;
  label: string;
  disabled: boolean;
  reason: string;
  danger?: boolean;
};

export type WorkstationPatientDictionaryOption = Record<string, unknown> & {
  infocode?: string | number;
  info?: string;
  value?: string | number;
  label?: string;
};

export type WorkstationPatientDictionaries = Record<string, WorkstationPatientDictionaryOption[]>;

export type WorkstationPatientDirectoryContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type WorkstationPatientDirectoryOptions = {
  role: WorkstationPatientRole;
  hospitalCode?: string | number;
  /** 宿主从项目会话或模块配置取得的运行时能力覆盖。 */
  variantConfig?: WorkstationPatientVariantOverride;
};

export type WorkstationPatientRegistrationDetail = Record<string, unknown> & {
  emgSeq?: string | number;
  patientId?: string | number;
  version?: string | number;
  fields?: Record<string, unknown>;
};

export type WorkstationPatientDepartment = {
  id: string | number;
  comno: string;
  comcname: string;
};

export type WorkstationPatientUser = {
  userId: string | number;
  employeeNo: string;
  userName: string;
  realName: string;
  departmentId: string | number;
  departmentName: string;
};

export type WorkstationPatientPage<T> = {
  rows: T[];
  total: number;
  pageNum?: number;
  pageSize?: number;
};

export type WorkstationPatientOutcome = Record<string, unknown> & {
  sqlSeq?: string | number;
  emgSeq?: string | number;
  sqlDat?: string;
  sqlStaCod?: string;
  sqlDepCod?: string;
  sqlBed?: string;
  sqlInpatientNum?: string;
  sqlDes?: string;
  sqlNurNam?: string;
  sqlRemark?: string;
  remark?: string;
  fields?: Record<string, unknown>;
  version?: string | number;
};

export type WorkstationPatientRecord = Record<string, unknown> & {
  recordId?: string | number;
  occurredAt?: string;
  state?: string;
  version?: string | number;
  fields?: Record<string, unknown>;
};

export type WorkstationPatientBed = WorkstationPatientDirectoryRow & {
  bedid?: string | number;
  bedNum?: string;
  bedPlace?: string;
  type?: string;
  assignedAt?: string;
  version?: string | number;
};

export type WorkstationPatientBedMoveResult = {
  oldBedId: string | number;
  newBedId: string | number;
  emgSeq: string | number;
  oldBedVersion: number;
  newBedVersion: number;
};

export type WorkstationPatientHealthEducation = Record<string, unknown> & {
  eduSeq?: string | number;
  eduDat?: string;
  eduCont?: string;
  eduItem?: string;
  eduObj?: string;
  eduTime?: string;
  eduMethod?: string;
  eduRes?: string;
  eduOther?: string;
  version?: string | number;
};

export type WorkstationPatientHealthEducationCatalogNode = {
  id: string;
  label: string;
  content: string;
  disabled?: boolean;
  children?: WorkstationPatientHealthEducationCatalogNode[];
};

export type WorkstationPatientHealthEducationCatalog = {
  tree: WorkstationPatientHealthEducationCatalogNode[];
  options: Record<string, WorkstationPatientDictionaryOption[]>;
};

export type WorkstationPatientVitalSign = Record<string, unknown> & {
  recordedAt?: string;
  temperature?: string;
  pulse?: string;
  heartRate?: string;
  respiratoryRate?: string;
  systolicPressure?: string;
  diastolicPressure?: string;
  oxygenSaturation?: string;
  painScore?: string;
  intake?: string;
  output?: string;
  weight?: string;
  source?: string;
};

export type WorkstationPatientStatistics = {
  total: number;
  signed: number;
  unsigned: number;
  over72Hours: number;
  types: Array<{code: string; name: string; count: number}>;
};

export type WorkstationPatientPrintJob = {
  printJobId: string | number;
  type: 'WRISTBAND' | 'MEDICAL_ORDER';
  status: string;
  payload: Record<string, unknown>;
};

type PatientListEnvelope = {
  code?: number | string;
  message?: string;
  msg?: string;
  data?: unknown;
  errorCode?: string;
  page?: {total?: number; pageNum?: number; pageSize?: number};
  total?: number;
};

type PatientRequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
};

type ProjectDictionaryPayload = {
  itemsByType?: Record<string, WorkstationPatientDictionaryOption[]>;
};

export class WorkstationPatientController {
  private readonly variantConfig: WorkstationPatientVariantConfig;

  constructor(
    private readonly context: WorkstationPatientDirectoryContext,
    private readonly options: WorkstationPatientDirectoryOptions
  ) {
    this.variantConfig = resolveWorkstationPatientVariant(options.hospitalCode, options.variantConfig);
  }

  createDefaultFilters(reference = new Date()): WorkstationPatientDirectoryFilters {
    const start = new Date(reference);
    start.setDate(reference.getDate() - 2);
    return {
      startTime: this.dateText(start),
      endTime: this.dateText(reference),
      cstNam: '',
      vstCad: '',
      szStatus: '',
      cstDspCod: '',
      shenqianStatus: '-1',
      emgFkCode: '',
      usingBed: false,
      max24hzlflag: false,
      noWriteWs: false,
      lssyFlag: false,
      pageNum: 1,
      pageSize: 15
    };
  }

  // Vue 页面只消费语义化能力，不暴露解析该能力的院区编码。
  features() {
    return this.variantConfig;
  }

  patientColumns(): WorkstationPatientColumn[] {
    const config = this.variantConfig.directory;
    const usesMedicalRecord = config.patientIdentifier === 'medical-record';
    return [
      {key: 'hlNum', label: '护', width: 50},
      {key: 'wsNum', label: '文', width: 50},
      {key: 'emgDat', label: '预检日期', minWidth: 135},
      usesMedicalRecord
        ? {key: 'binganhao', label: '病历号', minWidth: 96}
        : {key: 'vstCad', label: '门诊号', minWidth: 96},
      {key: 'cstNam', label: '姓名', width: 68},
      {key: 'cstSexCodName', label: '性别', width: 54},
      {key: 'pheNbr', label: '电话号码', minWidth: 104},
      {key: 'bthDat', label: '出生年月', width: 92},
      {key: 'age', label: '年龄', width: 66},
      {key: 'emgDepCodName', label: '分级', minWidth: 70},
      {key: 'rqDate', label: '入抢时间', minWidth: 140},
      ...(config.showEmergencyBedColumns ? [
        {key: 'lqBedNam', label: '抢-床', width: 62},
        {key: 'fssBedNam', label: '复-床', width: 62}
      ] : []),
      {key: 'rgDate', label: '入观时间', minWidth: 140},
      ...(config.showEmergencyBedColumns ? [{key: 'lgBedNam', label: '留-床', width: 58}] : []),
      {key: 'cyBed', label: '出-床', width: 62},
      {key: 'cstDspCodName', label: '首诊', minWidth: 82},
      {key: 'emgFkCodName', label: '分科', minWidth: 88},
      ...(config.showTemporaryInfusionColumn ? [{key: 'lssyFlag', label: '临时输液', width: 76}] : []),
      {key: 'cstDspCodNameNew', label: '转归', minWidth: 88},
      {key: 'sqlDat', label: '转归时间', minWidth: 140},
      {key: 'preDgnCod', label: config.preliminaryDiagnosisLabel, minWidth: 132},
      {key: 'hisYsZd', label: '医生诊断', minWidth: 120},
      {key: 'preUsrNam', label: '分诊护士', minWidth: 88},
      {key: 'doctorName', label: '负责医生', minWidth: 88},
      ...(config.showModifiedByColumn ? [{key: 'modUsrNam', label: '修改人', minWidth: 80}] : []),
      {key: 'shenqianrName', label: '审签人', minWidth: 80}
    ];
  }

  directActions(row: WorkstationPatientDirectoryRow): WorkstationPatientDirectoryAction[] {
    const config = this.variantConfig.actions;
    if (config.primaryActionsLocation === 'more') return [];
    const actions = [
      this.action('edit-information', '修改信息'),
      this.action('delete-patient', '删除', row, {danger: true}),
      this.action('sign-patient', '审签', row, {
        forceDisabled: this.isSigned(row),
        forceReason: this.isSigned(row) ? '当前患者已审签' : ''
      })
    ];
    if (this.options.role === 'nurse' && config.showNursingManagementDirectForNurse) {
      actions.push(this.action('nursing-management', '护理管理', row));
    }
    return actions;
  }

  moreActions(row: WorkstationPatientDirectoryRow): WorkstationPatientDirectoryAction[] {
    const role = this.options.role;
    const config = this.variantConfig.actions;
    const actions: WorkstationPatientDirectoryAction[] = [];

    if (config.primaryActionsLocation === 'more') {
      actions.push(this.action('edit-information', '修改信息'));
      actions.push(this.action('delete-patient', '删除', row, {danger: true}));
      if (!this.isSigned(row)) actions.push(this.action('sign-patient', '审签', row));
      if (role === 'doctor' && config.showNursingManagementMoreForDoctor) {
        actions.push(this.action('nursing-management', '护理管理', row));
      }
    }
    if (role !== 'nurse') actions.push(this.action('document-management', '文书管理', row));
    actions.push(this.action('temperature-sheet', '体温单', row));
    if (role === 'doctor' || config.showOutcomeRegisterForNurse) {
      actions.push(this.action('outcome-register', '转归登记', row));
    }
    if (role === 'doctor' || config.showOutcomeRecordForNurse) {
      actions.push(this.action('outcome-record', '转归记录', row));
    }
    if (role !== 'nurse') actions.push(this.action('consultation-register', '会诊登记', row));
    if (role !== 'doctor') {
      actions.push(this.action('temporary-order', '临时医嘱', row));
      actions.push(this.action('long-term-order', '长期医嘱', row));
      actions.push(this.action('bed-allocation', '调配床位', row));
      actions.push(this.action('wristband-print', '腕带打印', row));
      if (config.showNursingManagementMoreForNurse) {
        actions.push(this.action('nursing-management', '护理管理', row));
      }
    }
    actions.push(this.action('health-education', '健康宣教', row));
    actions.push(this.action('medical-order-print', '医嘱打印', row));
    actions.push(this.action('patient-overview', '患者一览', row));

    const greenChannel = String(row.grnChl ?? '');
    if (config.showGreenChannel && (greenChannel === '0' || greenChannel === '1')) {
      actions.push(this.action('green-channel', greenChannel === '0' ? '开通绿通' : '关闭绿通', row));
    }
    if (config.showVisitHistory) actions.push(this.action('visit-history', '历史就诊', row));
    if (config.showExamResults) actions.push(this.action('exam-results', '检查检验结果', row));
    return actions;
  }

  readValue(row: WorkstationPatientDirectoryRow, key: string) {
    if (key === 'age') {
      const age = this.text(row.cstAge);
      return age ? `${age}${this.text(row.cstAgeCodeNam) || '岁'}` : '';
    }
    if (key === 'cstSexCodName') {
      return this.text(row.cstSexCodName) || ({'0': '男', '1': '女'} as Record<string, string>)[this.text(row.cstSexCod)] || '';
    }
    if (key === 'lssyFlag') return this.text(row.lssyFlag) === '1' ? '临' : '';
    return this.text(row[key]);
  }

  gradeTitle(row: WorkstationPatientDirectoryRow) {
    return this.text(row.emgDepCodName) || this.text(row.emgDepCod) || '未分级';
  }

  optionLabel(option: WorkstationPatientDictionaryOption) {
    return this.text(option.info ?? option.label ?? option.value ?? option.infocode);
  }

  optionValue(option: WorkstationPatientDictionaryOption) {
    return this.text(option.infocode ?? option.value);
  }

  outcomeOptions(dictionaries: WorkstationPatientDictionaries) {
    return dictionaries.LQ_ZG_CS_PX || [];
  }

  firstDiagnosisOptions(dictionaries: WorkstationPatientDictionaries) {
    return (dictionaries.CST_DSP_COD || []).filter(option => ['6', '11'].includes(this.optionValue(option)));
  }

  departmentOptions(dictionaries: WorkstationPatientDictionaries) {
    return (dictionaries.fenke || []).filter(option => ['急诊内科', '急诊外科'].includes(this.optionLabel(option)));
  }

  async listPatients(filters: WorkstationPatientDirectoryFilters) {
    const payload = await this.requestEnvelope<unknown>(`/patients?${this.patientQuery(filters)}`);
    const data = payload.data;
    let rows: unknown = data;
    let total = Number(payload.page?.total ?? payload.total ?? 0);
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      const source = data as {rows?: unknown; list?: unknown; total?: number};
      rows = source.rows ?? source.list;
      total = Number(source.total ?? total);
    }
    return {
      rows: Array.isArray(rows) ? rows as WorkstationPatientDirectoryRow[] : [],
      total: Number.isFinite(total) ? total : 0
    };
  }

  async listDictionaries(): Promise<WorkstationPatientDictionaries> {
    try {
      const groups = await this.request<WorkstationPatientDictionaries>('/pre-triage/dictionaries');
      const firstAvailable = (...keys: string[]) => keys
        .map(key => groups[key])
        .find(options => Array.isArray(options) && options.length) || [];
      return {
        ...groups,
        LQ_ZG_CS_PX: firstAvailable('LQ_ZG_CS_PX', 'lq_zg_cs_px', 'brqx', 'CST_DSP_COD'),
        CST_DSP_COD: firstAvailable('CST_DSP_COD', 'brqx', 'cst_dsp_cod', 'LQ_ZG_CS_PX'),
        fenke: firstAvailable('fenke', 'FENKE', 'EMG_FK_COD', 'emg_fk_cod')
      };
    } catch {
      const typeCodes = ['LQ_ZG_CS_PX', 'CST_DSP_COD', 'BRQX', 'FENKE', 'EMG_FK_COD', 'HZDJ_HZFS'].join(',');
      const data = await this.request<ProjectDictionaryPayload>(
        `/dictionaries/items?${new URLSearchParams({typeCodes})}`
      );
      const groups = data.itemsByType || {};
      const firstAvailable = (...keys: string[]) => keys
        .map(key => groups[key])
        .find(options => Array.isArray(options) && options.length) || [];
      return {
        LQ_ZG_CS_PX: firstAvailable('LQ_ZG_CS_PX', 'CST_DSP_COD', 'BRQX'),
        CST_DSP_COD: firstAvailable('CST_DSP_COD', 'BRQX', 'LQ_ZG_CS_PX'),
        fenke: firstAvailable('FENKE', 'EMG_FK_COD'),
        HZDJ_HZFS: firstAvailable('HZDJ_HZFS')
      };
    }
  }

  async listAllPatients(filters: WorkstationPatientDirectoryFilters) {
    const rows: WorkstationPatientDirectoryRow[] = [];
    let pageNum = 1;
    let total = 0;
    do {
      const page = await this.listPatients({...filters, pageNum, pageSize: 100});
      rows.push(...page.rows);
      total = page.total;
      if (!page.rows.length || rows.length >= total) break;
      pageNum += 1;
    } while (pageNum <= 1000);
    return rows;
  }

  async registrationDetail(emgSeq: string | number) {
    return this.request<WorkstationPatientRegistrationDetail>(
      `/pre-triage/empbyempseq?${new URLSearchParams({emgSeq: this.positiveId(emgSeq, 'emgSeq')})}`
    );
  }

  async saveRegistration(emgSeq: string | number, version: string | number, fields: Record<string, unknown>) {
    return this.request<WorkstationPatientRegistrationDetail>('/registrations/emg-info', {
      method: 'PUT',
      body: {
        emgSeq: Number(this.positiveId(emgSeq, 'emgSeq')),
        version: this.positiveVersion(version),
        fields
      }
    });
  }

  async deletePatient(patient: WorkstationPatientDirectoryRow) {
    const emgSeq = this.patientSequence(patient);
    const version = this.positiveVersion(patient.version);
    await this.request<void>(`/patients/${encodeURIComponent(emgSeq)}?${new URLSearchParams({version: String(version)})}`, {
      method: 'DELETE'
    });
  }

  async signPatient(patient: WorkstationPatientDirectoryRow, signerEmployeeNo: string) {
    const emgSeq = this.patientSequence(patient);
    return this.request<WorkstationPatientDirectoryRow>(`/patients/${encodeURIComponent(emgSeq)}/signature`, {
      method: 'PUT',
      body: {
        version: this.positiveVersion(patient.version),
        signerEmployeeNo: signerEmployeeNo.trim()
      }
    });
  }

  async searchUsers(queryLike = '') {
    const data = await this.request<unknown>(`/users?${new URLSearchParams({queryLike: queryLike.trim()})}`);
    return this.page<WorkstationPatientUser>(data).rows;
  }

  async updateGreenChannel(patient: WorkstationPatientDirectoryRow, enabled: boolean) {
    const emgSeq = this.patientSequence(patient);
    return this.request<WorkstationPatientDirectoryRow>(`/patients/${encodeURIComponent(emgSeq)}/green-channel`, {
      method: 'PUT',
      body: {version: this.positiveVersion(patient.version), enabled}
    });
  }

  async patientStatistics(filters: WorkstationPatientDirectoryFilters) {
    return this.request<WorkstationPatientStatistics>(`/patients/statistics?${this.patientQuery(filters)}`);
  }

  async listOutcomes(emgSeq: string | number) {
    const data = await this.request<unknown>(`/patients/${encodeURIComponent(this.positiveId(emgSeq, 'emgSeq'))}/outcomes`);
    return this.records<WorkstationPatientOutcome>(data);
  }

  async createOutcome(emgSeq: string | number, input: Record<string, unknown>) {
    return this.request<WorkstationPatientOutcome>(
      `/patients/${encodeURIComponent(this.positiveId(emgSeq, 'emgSeq'))}/outcomes`,
      {method: 'POST', body: input}
    );
  }

  async updateOutcomeTime(outcome: WorkstationPatientOutcome, sqlDat: string) {
    return this.request<WorkstationPatientOutcome>('/registrations/sql-info-by-emg-seq', {
      method: 'PUT',
      body: {
        sqlSeq: Number(this.positiveId(outcome.sqlSeq, 'sqlSeq')),
        emgSeq: Number(this.positiveId(outcome.emgSeq, 'emgSeq')),
        version: this.positiveVersion(outcome.version),
        sqlDat
      }
    });
  }

  async deleteOutcome(outcome: WorkstationPatientOutcome) {
    const query = new URLSearchParams({
      sqlSeq: this.positiveId(outcome.sqlSeq, 'sqlSeq'),
      version: String(this.positiveVersion(outcome.version))
    });
    await this.request<void>(`/registrations/sql-info-by-emg-seq?${query}`, {method: 'DELETE'});
  }

  async listOrders(emgSeq: string | number, type: 'temporary' | 'long' | 'all' = 'all') {
    const query = new URLSearchParams({type, pageNum: '1', pageSize: '100'});
    const data = await this.request<unknown>(
      `/patients/${encodeURIComponent(this.positiveId(emgSeq, 'emgSeq'))}/orders?${query}`
    );
    return this.page<WorkstationPatientRecord>(data);
  }

  async listTemperature(emgSeq: string | number, startTime = '', endTime = '') {
    const query = new URLSearchParams();
    if (startTime) query.set('startTime', startTime);
    if (endTime) query.set('endTime', endTime);
    const suffix = query.size ? `?${query}` : '';
    const data = await this.request<unknown>(
      `/patients/${encodeURIComponent(this.positiveId(emgSeq, 'emgSeq'))}/temperature${suffix}`
    );
    return this.records<WorkstationPatientVitalSign>(data);
  }

  async listBeds(inBed: '1' | '2' | boolean = '2') {
    const value = typeof inBed === 'boolean' ? (inBed ? '1' : '2') : inBed;
    const data = await this.request<unknown>(`/room-observation/beds?${new URLSearchParams({inBed: value})}`);
    return this.records<WorkstationPatientBed>(data);
  }

  async moveBed(
    patient: WorkstationPatientDirectoryRow,
    oldBed: WorkstationPatientBed,
    newBed: WorkstationPatientBed
  ) {
    const oldBedId = this.positiveId(oldBed.bedid, 'oldBedId');
    const newBedId = this.positiveId(newBed.bedid, 'newBedId');
    return this.request<WorkstationPatientBedMoveResult>(
      `/room-observation/beds/${encodeURIComponent(newBedId)}/assignment`,
      {
        method: 'PUT',
        body: {
          oldBedId: Number(oldBedId),
          newBedId: Number(newBedId),
          emgSeq: Number(this.patientSequence(patient)),
          oldBedVersion: this.positiveVersion(oldBed.version),
          newBedVersion: this.positiveVersion(newBed.version)
        }
      }
    );
  }

  async listHealthEducation(emgSeq: string | number) {
    const data = await this.request<unknown>(
      `/patients/${encodeURIComponent(this.positiveId(emgSeq, 'emgSeq'))}/health-education`
    );
    return this.records<WorkstationPatientHealthEducation>(data);
  }

  async healthEducationCatalog() {
    return this.request<WorkstationPatientHealthEducationCatalog>('/patients/health-education/catalog');
  }

  async createHealthEducation(emgSeq: string | number, input: Record<string, unknown>) {
    return this.request<WorkstationPatientHealthEducation>(
      `/patients/${encodeURIComponent(this.positiveId(emgSeq, 'emgSeq'))}/health-education`,
      {method: 'POST', body: input}
    );
  }

  async deleteHealthEducation(emgSeq: string | number, education: WorkstationPatientHealthEducation) {
    const educationId = this.positiveId(education.eduSeq, 'eduSeq');
    const query = new URLSearchParams({version: String(this.positiveVersion(education.version))});
    await this.request<void>(
      `/patients/${encodeURIComponent(this.positiveId(emgSeq, 'emgSeq'))}/health-education/${encodeURIComponent(educationId)}?${query}`,
      {method: 'DELETE'}
    );
  }

  async listVisitHistory(emgSeq: string | number) {
    const data = await this.request<unknown>(
      `/patients/${encodeURIComponent(this.positiveId(emgSeq, 'emgSeq'))}/history`
    );
    return this.records<WorkstationPatientDirectoryRow>(data);
  }

  async listExamResults(emgSeq: string | number) {
    const data = await this.request<unknown>(
      `/patients/${encodeURIComponent(this.positiveId(emgSeq, 'emgSeq'))}/exam-results?pageNum=1&pageSize=100`
    );
    return this.page<WorkstationPatientRecord>(data);
  }

  async listConsultations(emgSeq: string | number) {
    const data = await this.request<unknown>(
      `/patients/${encodeURIComponent(this.positiveId(emgSeq, 'emgSeq'))}/consultations?pageNum=1&pageSize=100`
    );
    return this.page<WorkstationPatientRecord>(data);
  }

  async createConsultation(emgSeq: string | number, input: Record<string, unknown>) {
    return this.request<WorkstationPatientRecord>(
      `/patients/${encodeURIComponent(this.positiveId(emgSeq, 'emgSeq'))}/consultations`,
      {method: 'POST', body: input}
    );
  }

  async createPrintJob(emgSeq: string | number, type: 'WRISTBAND' | 'MEDICAL_ORDER') {
    return this.request<WorkstationPatientPrintJob>(
      `/patients/${encodeURIComponent(this.positiveId(emgSeq, 'emgSeq'))}/print-jobs`,
      {method: 'POST', body: {type}}
    );
  }

  async listDepartments(condition = '') {
    const query = new URLSearchParams({condition, pageNum: '1', pageSize: '100'});
    const payload = await this.requestEnvelope<unknown>(`/registrations/base-org-depart-list-by-page?${query}`);
    const page = this.page<WorkstationPatientDepartment>(payload.data);
    if (!page.total) page.total = Number(payload.page?.total ?? payload.total ?? page.rows.length);
    return page;
  }

  private patientQuery(filters: WorkstationPatientDirectoryFilters) {
    const query = new URLSearchParams({
      pageNum: String(filters.pageNum),
      pageSize: String(filters.pageSize)
    });
    const values: Record<string, string> = {
      startTime: filters.startTime,
      endTime: filters.endTime,
      cstNam: filters.cstNam.trim(),
      vstCad: filters.vstCad.trim(),
      szStatus: filters.szStatus,
      cstDspCod: filters.cstDspCod,
      shenqianStatus: filters.shenqianStatus === '-1' ? '' : filters.shenqianStatus,
      emgFkCode: filters.emgFkCode,
      usingBed: filters.usingBed ? '1' : '',
      max24hzlflag: filters.max24hzlflag ? '2' : '',
      noWriteWs: filters.noWriteWs ? '1' : '',
      lssyFlag: filters.lssyFlag ? '1' : ''
    };
    Object.entries(values).forEach(([key, value]) => {
      if (value !== '') query.set(key, value);
    });
    return query.toString();
  }

  private action(
    key: WorkstationPatientDirectoryActionKey,
    label: string,
    _row?: WorkstationPatientDirectoryRow,
    state: {danger?: boolean; forceDisabled?: boolean; forceReason?: string} = {}
  ): WorkstationPatientDirectoryAction {
    const disabled = Boolean(state.forceDisabled);
    return {
      key,
      label,
      danger: state.danger,
      disabled,
      reason: disabled ? state.forceReason || '' : ''
    };
  }

  private isSigned(row: WorkstationPatientDirectoryRow) {
    return Boolean(row.shenqianr)
      || this.text(row.shenqianStatus) === '1'
      || this.text(row.shenqianrName) !== '';
  }

  private dateText(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private text(value: unknown) {
    return value === undefined || value === null ? '' : String(value);
  }

  private records<T>(value: unknown): T[] {
    if (Array.isArray(value)) return value as T[];
    if (!value || typeof value !== 'object') return [];
    const source = value as {rows?: unknown; list?: unknown; records?: unknown; data?: unknown};
    const rows = source.rows ?? source.list ?? source.records ?? source.data;
    return Array.isArray(rows) ? rows as T[] : [];
  }

  private page<T>(value: unknown): WorkstationPatientPage<T> {
    const rows = this.records<T>(value);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {rows, total: rows.length};
    const source = value as {total?: unknown; pageNum?: unknown; pageSize?: unknown};
    const total = Number(source.total ?? rows.length);
    return {
      rows,
      total: Number.isFinite(total) ? total : rows.length,
      pageNum: Number(source.pageNum) || undefined,
      pageSize: Number(source.pageSize) || undefined
    };
  }

  private patientSequence(patient: WorkstationPatientDirectoryRow) {
    return this.positiveId(patient.emgSeq, 'emgSeq');
  }

  private positiveId(value: unknown, name: string) {
    const text = this.text(value).trim();
    const number = Number(text);
    if (!text || !Number.isInteger(number) || number <= 0) throw new Error(`当前记录缺少有效 ${name}`);
    return text;
  }

  private positiveVersion(value: unknown) {
    const version = Number(value);
    if (!Number.isInteger(version) || version <= 0) throw new Error('当前记录缺少有效 version，请刷新后重试');
    return version;
  }

  private async request<T>(path: string, options: PatientRequestOptions = {}): Promise<T> {
    const payload = await this.requestEnvelope<T>(path, options);
    return (payload.data === undefined ? payload : payload.data) as T;
  }

  private async requestEnvelope<T>(path: string, options: PatientRequestOptions = {}): Promise<T & PatientListEnvelope> {
    const projectId = this.context.projectId.trim();
    if (!projectId) throw new Error('缺少项目上下文，无法访问患者业务接口');
    const base = this.context.apiBaseUrl.replace(/\/$/, '') || '/api';
    const headers: Record<string, string> = {Accept: 'application/json'};
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    if (this.context.accessToken) headers.Authorization = `Bearer ${this.context.accessToken}`;
    const response = await fetch(`${base}/v1/projects/${encodeURIComponent(projectId)}${path}`, {
      method: options.method || 'GET',
      credentials: 'include',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body)
    });
    if (response.status === 204) return {} as T & PatientListEnvelope;
    let payload: (T & PatientListEnvelope) | undefined;
    try {
      payload = await response.json() as T & PatientListEnvelope;
    } catch {
      throw new Error(`患者业务接口返回了无效响应（HTTP ${response.status}）`);
    }
    if (!response.ok || (payload.code !== undefined && payload.code !== 200 && payload.code !== '200')) {
      throw new Error(payload.message || payload.msg || `患者业务请求失败（HTTP ${response.status}）`);
    }
    return payload;
  }
}
