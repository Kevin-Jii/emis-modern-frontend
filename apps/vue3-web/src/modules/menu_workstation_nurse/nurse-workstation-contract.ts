export type NurseColumn = {key: string; label: string; width?: number; minWidth?: number};
export type NurseAction = {key: 'execute' | 'split' | 'cancel' | 'verify' | 'complete'; label: string; danger?: boolean};
export type NurseFormField = {
  key: string;
  label: string;
  kind?: 'text' | 'textarea' | 'number' | 'datetime' | 'select';
  required?: boolean;
  options?: {label: string; value: string}[];
};

export type NurseWorkstationPageContract = {
  key: string;
  title: string;
  routePath: string;
  componentPath: string;
  legacyRouteName: string;
  permissionModule: string;
  resource: string;
  columns: NurseColumn[];
  actions?: NurseAction[];
  formFields?: NurseFormField[];
  patientScoped?: boolean;
  readOnly?: boolean;
};

export const NURSE_WORKSTATION_MODULE = {
  moduleCode: 'menu_workstation_nurse', title: '护士工作站', sourcePrefix: 'menu-workstation-nurse'
} as const;

export const nurseWorkstationStaticRoutePaths: string[] = ['/nurse', '/nurse/detail'];

const patientColumns: NurseColumn[] = [
  {key: 'vstCad', label: '就诊卡号', minWidth: 110}, {key: 'patientName', label: '患者姓名', minWidth: 86},
  {key: 'occurredAt', label: '业务时间', minWidth: 142}, {key: 'state', label: '状态', width: 82}
];
const orderColumns: NurseColumn[] = [
  ...patientColumns, {key: 'orderName', label: '医嘱名称', minWidth: 180}, {key: 'supplyName', label: '给药方式', minWidth: 90},
  {key: 'frequName', label: '频次', width: 72}, {key: 'drugQuan', label: '剂量', width: 72}, {key: 'zxdw', label: '单位', width: 62},
  {key: 'startTime', label: '开始时间', minWidth: 142}, {key: 'bzxx', label: '备注', minWidth: 130}
];
const chargeColumns: NurseColumn[] = [
  ...patientColumns, {key: 'fymc', label: '费用名称', minWidth: 170}, {key: 'type', label: '类型', width: 72},
  {key: 'dw', label: '单位', width: 62}, {key: 'sl', label: '数量', width: 68}, {key: 'dj', label: '单价', width: 76},
  {key: 'jine', label: '金额', width: 82}, {key: 'sfsj', label: '收费时间', minWidth: 142}, {key: 'zxksmc', label: '执行科室', minWidth: 100}
];
const chargeForm: NurseFormField[] = [
  {key: 'fymc', label: '费用名称', required: true},
  {key: 'type', label: '费用类型', kind: 'select', required: true, options: [{label: '药品', value: '1'}, {label: '诊疗', value: '2'}]},
  {key: 'dw', label: '单位'}, {key: 'sl', label: '数量', kind: 'number', required: true},
  {key: 'dj', label: '单价', kind: 'number'}, {key: 'jine', label: '金额', kind: 'number'}, {key: 'zxksmc', label: '执行科室'}
];
const consultationForm: NurseFormField[] = [
  {key: 'hzDate', label: '会诊时间', kind: 'datetime'}, {key: 'hzmd', label: '会诊目的', kind: 'textarea', required: true},
  {key: 'hzyj', label: '会诊意见', kind: 'textarea'}, {key: 'sqrName', label: '申请护士'}
];

export const nurseWorkstationPageContracts: NurseWorkstationPageContract[] = [
  page('fee-cancellations', '费用撤销', 'doctor-fee-cancellation', 'NURSE_FEE_CANCELLATION', 'charges', chargeColumns, [{key: 'cancel', label: '撤销', danger: true}], true, true),
  page('order-records', '医嘱执行记录', 'nurse-advice-implement-records', 'NURSE_ORDER_RECORD', 'executions', [
    ...patientColumns, {key: 'orderName', label: '医嘱名称', minWidth: 180}, {key: 'performanceOperName', label: '执行人', width: 88},
    {key: 'performanceTime', label: '执行时间', minWidth: 142}, {key: 'sjyl', label: '实际用量', width: 82}, {key: 'bzxx', label: '备注', minWidth: 150}
  ], [{key: 'complete', label: '完成'}], true, true),
  page('order-execution', '医嘱执行', 'nurse-advice-implement', 'NURSE_ORDER_EXECUTION', 'orders', orderColumns, [{key: 'execute', label: '执行'}], true, true),
  page('order-splitting', '医嘱拆分', 'nurse-advice-split', 'NURSE_ORDER_SPLIT', 'orders', orderColumns, [{key: 'split', label: '拆分'}], true, true),
  page('billing-checks', '计费核对', 'nurse-billing-check', 'NURSE_BILLING_CHECK', 'charges', chargeColumns, [{key: 'verify', label: '核对'}], false, true),
  page('department-statistics', '科室统计', 'nurse-branch-ststistics', 'NURSE_DEPARTMENT_STATISTICS', 'department-statistics', [
    {key: 'fkName', label: '去向', minWidth: 130}, {key: 'oneJnum', label: 'I 类', width: 80}, {key: 'twoJnum', label: 'II 类', width: 80},
    {key: 'threeJnum', label: 'III 类', width: 80}, {key: 'fourJnum', label: 'IVa 类', width: 80}, {key: 'fiveJnum', label: 'IVb 类', width: 80}, {key: 'sumNum', label: '合计', width: 90}
  ], [], false, true),
  {...page('shift-changes', '护士交班', 'nurse-change-shifts', 'NURSE_SHIFT_CHANGE', 'shifts', [
    {key: 'patientName', label: '患者姓名', minWidth: 86}, {key: 'state', label: '状态', width: 72},
    {key: 'bedNum', label: '床号', width: 66}, {key: 'handoverPerson', label: '交班人', width: 80},
    {key: 'receiver', label: '接班人', width: 86}, {key: 'liablePerson', label: '责任人', width: 86},
    {key: 'handOverTime', label: '交接时间', minWidth: 138}, {key: 'nursingEvaluation', label: '护理评估', minWidth: 150}
  ], [{key: 'complete', label: '完成交班'}], true), formFields: [
    {key: 'handoverPerson', label: '交班人', required: true}, {key: 'receiver', label: '接班人', required: true},
    {key: 'liablePerson', label: '责任人', required: true}, {key: 'handOverTime', label: '交接时间', kind: 'datetime', required: true},
    {key: 'observationItem', label: '观察项', kind: 'textarea'}, {key: 'analysis', label: '检查', kind: 'textarea'},
    {key: 'examine', label: '检验', kind: 'textarea'}, {key: 'treatmentMeasures', label: '处理措施', kind: 'textarea'},
    {key: 'nursingAdvice', label: '护理建议', kind: 'textarea'}, {key: 'nursingEvaluation', label: '护理评估', kind: 'textarea'},
    {key: 'nursingProblems', label: '护理问题', kind: 'textarea'}
  ]},
  {...page('cost-entry', '费用录入', 'nurse-cost-input', 'NURSE_COST_ENTRY', 'charges', chargeColumns, [], true), formFields: chargeForm},
  page('document-printing', '文书打印', 'nurse-document-printing', 'NURSE_DOCUMENT_PRINT', 'documents', [
    ...patientColumns, {key: 'typeName', label: '文书类型', minWidth: 110}, {key: 'modelName', label: '模板名称', minWidth: 150},
    {key: 'docDate', label: '文书日期', minWidth: 142}, {key: 'doctorName', label: '医生', width: 88}
  ], [], true, true),
  page('expense-inquiries', '费用查询', 'nurse-expense-inquiry', 'NURSE_EXPENSE_INQUIRY', 'charges', chargeColumns, [], false, true),
  page('drug-handover', '药品交接', 'nurse-handover-drugs', 'NURSE_DRUG_HANDOVER', 'handovers', handoverColumns(), [], false, true),
  page('handover-statistics', '交接统计', 'nurse-handover-statistics', 'NURSE_HANDOVER_STATISTICS', 'handovers', handoverColumns(), [], false, true),
  page('infusion-labels', '输液贴', 'nurse-infusion-paste', 'NURSE_INFUSION_LABEL', 'orders', orderColumns, [], true, true),
  {...page('infusion-formulas', '输液配方', 'nurse-innfusion-formula', 'NURSE_INFUSION_FORMULA', 'advice-groups', [
    {key: 'occurredAt', label: '创建时间', minWidth: 142}, {key: 'groupName', label: '配方名称', minWidth: 130},
    {key: 'orderName', label: '医嘱名称', minWidth: 180}, {key: 'supplyName', label: '给药方式', minWidth: 100},
    {key: 'frequName', label: '频次', width: 76}, {key: 'drugQuan', label: '剂量', width: 76}, {key: 'zxdw', label: '单位', width: 62}
  ]), formFields: [
    {key: 'groupName', label: '配方名称', required: true}, {key: 'orderName', label: '医嘱名称', required: true},
    {key: 'supplyName', label: '给药方式'}, {key: 'frequName', label: '频次'}, {key: 'drugQuan', label: '剂量', kind: 'number'}, {key: 'zxdw', label: '单位'}
  ]},
  page('inspection-inquiries', '检查查询', 'nurse-inspection-query', 'NURSE_INSPECTION_INQUIRY', 'inspections', [
    {key: 'binganhao', label: '病案号', minWidth: 110}, {key: 'patientName', label: '患者姓名', width: 86}, {key: 'sexName', label: '性别', width: 58},
    {key: 'xmmc', label: '项目名称', minWidth: 180}, {key: 'laborder', label: '条码号', minWidth: 110},
    {key: 'qsDate', label: '签收时间', minWidth: 142}, {key: 'sjDate', label: '送检时间', minWidth: 142},
    {key: 'sjrName', label: '送检人', width: 88}, {key: 'cxDate', label: '撤销时间', minWidth: 142}, {key: 'cxrName', label: '撤销人', width: 88}
  ], [], false, true),
  page('long-term-orders', '长期医嘱', 'nurse-medical-long', 'NURSE_LONG_TERM_ORDER', 'orders', orderColumns, [], true, true),
  page('statistics', '护理统计', 'nurse-tatistics-group', 'NURSE_STATISTICS', 'consultations', [
    {key: 'CSTDAT', label: '会诊时间', minWidth: 142}, {key: 'CSTNAM', label: '患者姓名', width: 86},
    {key: 'CSTDEPNAME', label: '会诊科室', minWidth: 110}, {key: 'JBZD_DES', label: '诊断', minWidth: 160},
    {key: 'HZFS', label: '会诊方式', width: 90}, {key: 'CSTTZDAT', label: '通知时间', minWidth: 142}, {key: 'AVGTIME', label: '平均用时', width: 90}
  ], [], false, true),
  {...page('consultations', '护理会诊', 'nursing-consultation-records', 'NURSE_CONSULTATION', 'consultations', [
    {key: 'vstCad', label: '就诊卡号', minWidth: 110}, {key: 'patientName', label: '患者姓名', width: 86},
    {key: 'hzDate', label: '会诊时间', minWidth: 142}, {key: 'hzmd', label: '会诊目的', minWidth: 180},
    {key: 'hzyj', label: '会诊意见', minWidth: 180}, {key: 'sqDate', label: '申请时间', minWidth: 142}, {key: 'sqrName', label: '申请护士', width: 90}, {key: 'state', label: '状态', width: 82}
  ], [{key: 'complete', label: '完成'}], true), formFields: consultationForm}
];

function page(key: string, title: string, component: string, permissionModule: string, resource: string, columns: NurseColumn[], actions: NurseAction[] = [], patientScoped = false, readOnly = false): NurseWorkstationPageContract {
  return {
    key, title, routePath: `/nurse/${key}`, componentPath: `views/menu-workstation-nurse/${component}/index.vue`,
    legacyRouteName: `menu_workstation_nurse_${component.replace(/-/g, '_')}`, permissionModule, resource, columns, actions,
    patientScoped, readOnly
  };
}

function handoverColumns(): NurseColumn[] {
  return [
    {key: 'patientName', label: '姓名', width: 86}, {key: 'fzdj', label: '分诊等级', width: 82},
    {key: 'yqynHzly', label: '患者来院', minWidth: 90}, {key: 'yqynZsdw', label: '转送单位', minWidth: 100},
    {key: 'yqynYs', label: '意识', width: 80}, {key: 'yqynYongYang', label: '用氧', width: 80},
    {key: 'yqynYongYao', label: '用药', minWidth: 100}, {key: 'yaynDaoGuan', label: '导管', minWidth: 90},
    {key: 'tw', label: '体温', width: 68}, {key: 'mb', label: '脉搏', width: 68}, {key: 'hx', label: '呼吸', width: 68},
    {key: 'xy', label: '血压', width: 82}, {key: 'xybhd', label: '血氧', width: 72}, {key: 'xt', label: '血糖', width: 68},
    {key: 'nrsSco', label: '疼痛评分', width: 88}, {key: 'yqynBz', label: '备注', minWidth: 150}
  ];
}
