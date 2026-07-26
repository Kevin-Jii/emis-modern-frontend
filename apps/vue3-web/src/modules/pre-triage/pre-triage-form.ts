import type {Ref} from 'vue';
import type {FormRules} from 'element-plus';
import type {
  PreTriageDictionaryOption,
  PreTriageFormParameter,
  PreTriageRegistrationInput
} from './pre-triage-api';

const lookupStringFields = [
  'vstCad', 'binganhao', 'sqlInpatientNum', 'id', 'ynxtGhid', 'cstNam', 'cstSexCod', 'bthDat', 'cstAge', 'cstAgeCod',
  'idNbr', 'pheNbr', 'cstAdr', 'arvChlCod', 'senRctCod', 'senStuCod',
  'cspgFlg', 'cspgCod', 'gxyFlag', 'zdFlag', 'zdCod', 'djsBszz', 'hxknFlg', 'hxknCod', 'hxknSubCod',
  'xtFlg', 'xtCod', 'xtSubCod', 'xtStzk', 'xtCxzt', 'xtXtlx', 'xtKfhj', 'xtHxqk',
  'czFlag', 'mtCod', 'szthCod', 'wlCod', 'fbsjFlag', 'chiefComplaint', 'preDgnId', 'preDgnCod',
  'cstDspCod', 'emgFkCod', 'algHon', 'chkLvlCod', 'emgAreCod', 'xtFlag', 'qsid', 'nrsType', 'nrsXmbg',
  'nrsTtbw', 'nrsTtbwQt', 'nrsTtxz', 'nrsTtxzQt', 'nrsTtsj', 'nrsTtkz', 'nrsMemo',
  'eyeRctCod', 'lanRctCod', 'actRctCod', 'cirLvlCod', 'breLvlCod', 'bdyLvlCod', 'sptLvlCod', 'lanLvlCod',
  'zcddexpfType', 'zcddexpfMy', 'zcddexpfNl', 'zcddexpfYnbmdd', 'zcddexpfTnxr', 'zcddexpfZyywjr',
  'zcddexpfJrpb', 'zcddexpfHdza', 'zcddexpfYsza', 'zcddexpfSlza', 'zcddexpfTyxy',
  'zcddexpfZyywjrInf', 'zcddexpfCs', 'zcddexpfMemo', 'mnsSitCod', 'isFetation',
  'algTypCod', 'algTypeName', 'algHonName', 'refusedSurvey', 'pastHisCod', 'bedLgs', 'emgBed', 'fssBed',
  'frlgBed', 'jzys', 'ysxm', 'ymQuBie', 'registerId', 'patientName', 'patientIdentity', 'patientBirthday',
  'patientPhone', 'patientAge', 'patientAgeUnit', 'patientSexCod', 'lctzHxdZz', 'lctzWcdZz', 'lctzQtzzBm',
  'lctzQsttBz', 'lxbxsYwjcglszzbl', 'lxbxsJqywlsbljcs', 'lxbxsJqywcgs', 'lxbxsQjcs',
  'yscrbFlag', 'fenzhenQx', 'fenzhenQxQt', 'registerDate', 'precheckGh', 'precheckName',
  'infectiousRemark', 'remark', 'grnChlRsn', 'modDes', 'hisYsZd', 'emgRemark'
] as const;

const lookupNumberFields = [
  'tmpNbr', 'hrtRte', 'breNbr', 'sbpupNbr', 'sbpdownNbr', 'oxyNbr', 'xt', 'nrsSco', 'mewsSco', 'gcsSco',
  'cramsSco', 'zcddexpfSco', 'patientTemp'
] as const;

const quickImpressions: Record<string, string> = {'3': '犬伤', '10': '发热'};

function normalizeQuickTriageCodes(codes: string[]) {
  const selectedCode = [...new Set(codes.map(String).filter(Boolean))].at(-1) || '';
  return selectedCode ? [selectedCode] : [];
}

// 生成后端旧契约使用的本地时间字符串，避免 UTC 转换导致预检时间偏移。
export function localDateTime() {
  const date = new Date();
  const part = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())} ${part(date.getHours())}:${part(date.getMinutes())}:${part(date.getSeconds())}`;
}

// 创建完整预检登记初始值，页面首次进入、清空和保存成功后统一复用。
export function createEmptyPreTriageForm(): PreTriageRegistrationInput {
  return {
    vstCad: '', binganhao: '', sqlInpatientNum: '', emgDat: localDateTime(), id: '', ynxtGhid: '',
    cstNam: '', cstSexCod: '0', bthDat: '', cstAge: '', cstAgeCod: '0', idNbr: '', pheNbr: '', cstAdr: '',
    quickTriage: [], arvChlCod: '1', senRctCod: '0', senStuCod: '0',
    cspgFlg: '0', cspgCod: '', gxyFlag: '0', zdFlag: '0', zdCod: '', djsBszz: '',
    hxknFlg: '0', hxknCod: '', hxknSubCod: '', xtFlg: '0', xtCod: '', xtSubCod: '',
    xtStzk: '', xtCxzt: '', xtXtlx: '', xtKfhj: '', xtHxqk: '',
    czFlag: '0', mtCod: '', szthCod: '', wlCod: '', fbsjFlag: '',
    // 病人去向必须由本次预检明确选择，不能用默认值让必填校验静默通过。
    chiefComplaint: '', preDgnId: '', preDgnCod: '', cstDspCod: '', emgFkCod: '', algHon: '1',
    grnChlRsn: '', grnChl: false, swChl: false, chkLvlCod: '', emgAreCod: '2',
    tmpNbr: null, hrtRte: null, breNbr: null, sbpupNbr: null, sbpdownNbr: null, oxyNbr: null,
    xt: null, xtFlag: '', qsid: '',
    nrsSco: null, nrsType: '0', nrsXmbg: '', nrsTtbw: '', nrsTtbwQt: '', nrsTtxz: '',
    nrsTtxzQt: '', nrsTtsj: '', nrsTtkz: '', nrsMemo: '',
    mewsSco: 0, gcsSco: null, eyeRctCod: '', lanRctCod: '', actRctCod: '',
    cramsSco: null, cirLvlCod: '', breLvlCod: '', bdyLvlCod: '', sptLvlCod: '', lanLvlCod: '',
    zcddexpfType: '2', zcddexpfMy: '', zcddexpfNl: '', zcddexpfYnbmdd: '', zcddexpfTnxr: '',
    zcddexpfZyywjr: '', zcddexpfJrpb: '', zcddexpfHdza: '', zcddexpfYsza: '', zcddexpfSlza: '',
    zcddexpfTyxy: '', zcddexpfZyywjrInf: '', zcddexpfCs: '', zcddexpfSco: null, zcddexpfMemo: '',
    mnsSitCod: '', isFetation: '2', algTypCod: '', algTypeName: '', algHonName: '',
    refusedSurvey: '', pastHisCod: '', bedLgs: '', emgBed: '', fssBed: '', frlgBed: '', jzys: '', ysxm: '',
    ymQuBie: '2', registerId: '', patientName: '', patientIdentity: '', patientBirthday: '', patientPhone: '',
    patientAge: '', patientAgeUnit: '0', patientSexCod: '0', patientTemp: null,
    lctzHxdZz: '', lctzWcdZz: '', lctzQtzzBm: '4', lctzQsttBz: '0',
    lxbxsYwjcglszzbl: '0', lxbxsJqywlsbljcs: '0', lxbxsJqywcgs: '0', lxbxsQjcs: '0',
    yscrbFlag: '0', fenzhenQx: '1', fenzhenQxQt: '', registerDate: '', precheckGh: '', precheckName: '',
    infectiousRemark: '', remark: '', modDes: '', hisYsZd: '', emgRemark: ''
  };
}

// 创建依赖当前表单状态的校验规则，保留女性月经史和绿色通道原因联动校验。
export function createPreTriageRules(form: Ref<PreTriageRegistrationInput>): FormRules {
  return {
    vstCad: [{required: true, message: '请输入就诊卡号', trigger: 'blur'}],
    emgDat: [{required: true, message: '请选择预检时间', trigger: 'change'}],
    cstNam: [{required: true, message: '请输入姓名', trigger: 'blur'}],
    cstAge: [{required: true, message: '请输入年龄', trigger: 'blur'}],
    arvChlCod: [{required: true, message: '请选择到院方式', trigger: 'change'}],
    preDgnCod: [{required: true, message: '请选择初步印象', trigger: 'change'}],
    cstDspCod: [{required: true, message: '请选择病人去向', trigger: 'change'}],
    emgFkCod: [{required: true, message: '请选择分科', trigger: 'change'}],
    algHon: [{required: true, message: '请选择过敏史', trigger: 'change'}],
    grnChlRsn: [{
      trigger: 'change',
      validator: (_rule, value, callback) => {
        if (form.value.grnChl && !String(value ?? '').trim()) callback(new Error('请选择绿色通道原因'));
        else callback();
      }
    }],
    mnsSitCod: [{
      trigger: 'change',
      validator: (_rule, value, callback) => {
        if (form.value.cstSexCod === '1' && !String(value ?? '').trim()) callback(new Error('请选择女性月经史'));
        else callback();
      }
    }],
    chkLvlCod: [{required: true, message: '请选择预检分级', trigger: 'change'}],
    emgAreCod: [{required: true, message: '请选择急诊分区', trigger: 'change'}]
  };
}

// 合并新旧字典类型码对应的配置项，并按真实业务编码去重。
export function dictionaryOptions(
  dictionaries: Record<string, PreTriageDictionaryOption[]>,
  ...keys: string[]
) {
  const seen = new Set<string>();
  return keys.flatMap(key => dictionaries[key] || []).filter(option => {
    const value = String(option.infocode ?? option.infoCode ?? option.value ?? option.bedid ?? option.bedId ?? '');
    if (!value || seen.has(value)) return false;
    seen.add(value);
    return true;
  });
}

// 读取后端表单显隐配置；项目未配置该字段时沿用旧页面默认显示行为。
export function isParameterVisible(
  parameters: PreTriageFormParameter[],
  paramCode: string,
  fallback = true
) {
  const normalizedCode = paramCode.trim().toLowerCase();
  const parameter = parameters.find(item => item.paramCode.trim().toLowerCase() === normalizedCode);
  return parameter ? parameter.isShow : fallback;
}

// 快速分诊后端仍接收数组，但页面业务为单选；最后一个有效编码代表本次最新选择。
// 所有手工选择、体温联动、发热筛查和历史回填都必须经过这里，避免再次产生多值状态。
export function applyQuickTriageSelection(form: PreTriageRegistrationInput, codes: string[]) {
  form.quickTriage = normalizeQuickTriageCodes(codes);
  const selectedCode = form.quickTriage[0] || '';
  form.preDgnCod = quickImpressions[selectedCode] || '';
}

// 将后端旧登记字段完整映射为 Vue3 表单，供就诊卡查询回填使用。
export function hydratePreTriageRegistration(source: Record<string, unknown>) {
  const next = createEmptyPreTriageForm();
  const target = next as unknown as Record<string, unknown>;
  for (const key of lookupStringFields) {
    const value = source[key];
    target[key] = value === null || value === undefined ? String(target[key] ?? '') : String(value);
  }
  for (const key of lookupNumberFields) {
    const value = source[key];
    const number = value === '' || value === null || value === undefined ? Number.NaN : Number(value);
    target[key] = Number.isFinite(number) ? number : null;
  }
  next.emgDat = localDateTime();
  // 历史数据可能保存过多个编码，回填时仅保留最后一项，但不覆盖原登记的初步印象。
  next.quickTriage = normalizeQuickTriageCodes(String(source.ksfz ?? '').split(',').filter(Boolean));
  next.grnChl = String(source.grnChl ?? '') === '1';
  next.swChl = String(source.swChl ?? '') === '1';
  next.infectiousRemark = String(source.infectiousRemark ?? source.remark ?? '');
  return next;
}
