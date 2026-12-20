export type NursingSheetPageKey =
  | 'management'
  | 'assessment'
  | 'records'
  | 'third-link'
  | 'unavailable';

export type NursingSheetDisposition = {
  pageKey: NursingSheetPageKey;
  title: string;
  componentKey: string;
  permissionModule: string;
  patientContextRequired: boolean;
  reuseReason?: string;
  missingRest?: string;
  blockerReason?: string;
};

export const nursingLegacyComponentPaths = [
  'src/views/menu-manage-nursing/index.vue',
  'src/views/menu-manage-nursing/nursing-drug-registration/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-In-ey.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-In-Linan.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-In-Xinhua.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-In-yh.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-In.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-Out-ey.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-Out-Linan.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-Out-xinChang.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-Out-Xinhua.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-Out-yh.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-Out.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/add-condition-treatment/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-blood-sheet/index-ey.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-blood-sheet/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-critical-sheet/index-ey.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-critical-sheet/index-Sympotm.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-critical-sheet/index-xh.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-Basic.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-eryuan.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-jinyun.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-LinAn.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-syzyy.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-XinChang.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-xinhua.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-YiWu.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-yuhuan-other.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-yuhuan.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-sore-sheet/index-ey.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-sore-sheet/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-treatment-TMC/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-blend-syz/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-children-estimate/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-children-fall/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-children-nursing/index-yh.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-children-nursing/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-children-pressure/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-constraint-record/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-covid-form/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-CPR/index-jy.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-CPR/index-syey.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-CPR/index-syfb.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-CPR/index-xinhua.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-CPR/index-yuhuan.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-CPR/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-hemodialysis-patients/index-yw.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-hemodialysis-patients/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-hemodialysis-treatment/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-hospital-patients/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-HPO-cure/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-illpatient-transfer-yh/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-illpatient-transfer/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-interventional-surgery/index-yh.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-interventional/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-intravenous-therapy-yw/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-operation-intervene/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-operation-prepare/index-b.10.1.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-operation-prepare/index-b.27.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-operation-prepare/index-yw.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-operation-prepare/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-patient-transfer-yh/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-patients-transport/index-b.7.1.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-patients-transport/index-ey.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-patients-transport/index-patientDet.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-patients-transport/index-yh.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-patients-transport/index-yw.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-patients-transport/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-shift-change/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-surgical-patient/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-treatment-patients/index-YiWu.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-treatment-patients/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/high-rish-bed-fall/index-yw.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/high-rish-bed-fall/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/in-hospital-notification/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/notice-author-form/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/notice-high-fall-yw/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/notice-high-fall/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/notice-pressure-sore/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/notice-protective-constranints/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/nursing-observation/index-basic.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/nursing-observation/index-copy.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/nursing-observation/index-xh.vue',
  'src/views/menu-manage-nursing/nursing-sys-assessment/index-ey.vue',
  'src/views/menu-manage-nursing/nursing-sys-assessment/index.vue',
  'src/views/menu-manage-nursing/nursing-third-link/index.vue'
] as const;

const specialtySheetTitles: Record<string, string> = {
  'add-condition-treatment': '病情处理新增',
  'condition-blood-sheet': '输血护理记录单',
  'condition-critical-sheet': '病重护理记录单',
  'condition-sore-sheet': '压疮护理记录单',
  'condition-treatment-TMC': 'TMC 病情处理单',
  'handover-blend-syz': '综合交接单',
  'handover-children-estimate': '儿童评估单',
  'handover-children-fall': '儿童跌倒评估单',
  'handover-children-nursing': '儿童护理交接单',
  'handover-children-pressure': '儿童压疮评估单',
  'handover-constraint-record': '约束记录单',
  'handover-covid-form': '新冠相关护理表单',
  'handover-CPR': '心肺复苏记录单',
  'handover-hemodialysis-patients': '血透患者交接单',
  'handover-hemodialysis-treatment': '血透治疗交接单',
  'handover-hospital-patients': '住院患者交接单',
  'handover-HPO-cure': '高压氧治疗交接单',
  'handover-illpatient-transfer-yh': '危重患者转运单（玉环）',
  'handover-illpatient-transfer': '危重患者转运单',
  'handover-interventional-surgery': '介入手术交接单',
  'handover-interventional': '介入交接单',
  'handover-intravenous-therapy-yw': '静脉治疗交接单（义乌）',
  'handover-operation-intervene': '手术介入交接单',
  'handover-operation-prepare': '手术准备交接单',
  'handover-patient-transfer-yh': '患者转运单（玉环）',
  'handover-patients-transport': '患者转运交接单',
  'handover-shift-change': '交接班记录单',
  'handover-surgical-patient': '手术患者交接单',
  'handover-treatment-patients': '治疗患者交接单',
  'high-rish-bed-fall': '坠床跌倒高风险单',
  'in-hospital-notification': '入院告知书',
  'notice-author-form': '授权告知书',
  'notice-high-fall-yw': '跌倒高风险告知书（义乌）',
  'notice-high-fall': '跌倒高风险告知书',
  'notice-pressure-sore': '压疮告知书',
  'notice-protective-constranints': '保护性约束告知书',
  'nursing-observation': '护理观察记录单'
};

const reusedCanonicalRoutes: Record<string, NursingSheetDisposition> = {
  '/nursingManage': managementDisposition(),
  '/nursing-manage': managementDisposition(),
  '/menu-manage-nursing': managementDisposition(),
  '/menu_manage_nursing': managementDisposition(),
  '/menu_manage_nursing_nursing_drug_registration': drugDisposition(),
  '/menu_manage_nursing_nursing_sheet_assessment': assessmentDisposition('入院护理评估'),
  '/menu_manage_nursing_nursing_sheet_condition_condition_record_sheet': conditionDisposition(),
  '/menu_manage_nursing_nursing_sheet_handover': handoverDisposition(),
  '/menu_manage_nursing_nursing_sys_assessment': assessmentDisposition('系统评估'),
  '/menu_manage_nursing_nursing_third_link': thirdLinkDisposition()
};

function managementDisposition(): NursingSheetDisposition {
  return {
    pageKey: 'management',
    title: '护理管理',
    componentKey: 'nursing-management',
    permissionModule: 'MENU_MANAGE_NURSING',
    patientContextRequired: false
  };
}

function assessmentDisposition(title: string): NursingSheetDisposition {
  return {
    pageKey: 'assessment',
    title,
    componentKey: 'nursing-assessment',
    permissionModule: title === '系统评估' ? 'NURSING_SYSTEM_ASSESSMENT' : 'NURSING_SHEET_ASSESSMENT',
    patientContextRequired: true,
    reuseReason: '入院评估和系统评估的院区变体复用已迁移评估页，调用 admission-assessments / system-assessments REST。'
  };
}

function conditionDisposition(): NursingSheetDisposition {
  return {
    pageKey: 'records',
    title: '病情护理记录单',
    componentKey: 'nursing-records',
    permissionModule: 'NURSING_CONDITION_RECORD',
    patientContextRequired: true,
    reuseReason: '各院区 condition-record-sheet 只是同一病情护理记录业务的院区变体，复用已迁移列表页和 /nursing-management/condition-records。'
  };
}

function handoverDisposition(): NursingSheetDisposition {
  return {
    pageKey: 'records',
    title: '交接单与告知书',
    componentKey: 'nursing-records',
    permissionModule: 'NURSING_HANDOVER',
    patientContextRequired: true,
    reuseReason: '规范交接菜单复用已迁移的交接单与告知书列表，调用 /nursing-management/handover-records。专科交接单不走这条通用列表。'
  };
}

function drugDisposition(): NursingSheetDisposition {
  return {
    pageKey: 'records',
    title: '毒麻药品登记',
    componentKey: 'nursing-records',
    permissionModule: 'NURSING_DRUG_REGISTRATION',
    patientContextRequired: true,
    reuseReason: '毒麻药品登记复用已迁移列表页和 /nursing-management/drug-registrations。'
  };
}

function thirdLinkDisposition(): NursingSheetDisposition {
  return {
    pageKey: 'third-link',
    title: '护理外部链接',
    componentKey: 'nursing-third-link',
    permissionModule: 'NURSING_EXTERNAL_LINK',
    patientContextRequired: true,
    missingRest: 'GET /api/v1/projects/{projectId}/nursing-management/external-forms',
    blockerReason: '旧版第三方护理单没有可验证的服务地址和鉴权契约，接口返回真实外部依赖错误，页面不生成跳转。'
  };
}

function unavailableDisposition(folder: string): NursingSheetDisposition {
  const title = specialtySheetTitles[folder] || folder;
  return {
    pageKey: 'unavailable',
    title,
    componentKey: 'nursing-unavailable',
    permissionModule: 'MENU_MANAGE_NURSING',
    patientContextRequired: true,
    missingRest: `专科护理单 ${title} 没有对应的 /nursing-management REST 资源`,
    blockerReason: `${title} 是独立专科护理单，当前后端只提供病情记录、交接单、毒麻药品、入院评估和系统评估 REST。页面不会改去请求通用病情、交接或毒麻列表，也不展示模拟数据。`
  };
}

function folderFromComponentPath(componentPath: string) {
  const relativePath = componentPath.replace(/^src\/views\/menu-manage-nursing\//, '');
  if (relativePath === 'index.vue') return '';
  return relativePath.split('/')[0] === relativePath
    ? ''
    : relativePath.split('/').slice(-2, -1)[0] || relativePath.split('/')[0];
}

/** 根据旧组件路径判断护理单应复用已迁移页，还是进入明确的迁移状态页。 */
export function nursingSheetDispositionForComponentPath(componentPath: string): NursingSheetDisposition {
  if (componentPath.endsWith('/menu-manage-nursing/index.vue')) return managementDisposition();
  if (componentPath.includes('/nursing-drug-registration/')) return drugDisposition();
  if (componentPath.includes('/nursing-sheet-assessment/')) return assessmentDisposition('入院护理评估');
  if (componentPath.includes('/nursing-sys-assessment/')) return assessmentDisposition('系统评估');
  if (componentPath.includes('/nursing-third-link/')) return thirdLinkDisposition();
  if (componentPath.includes('/condition-record-sheet/')) return conditionDisposition();
  return unavailableDisposition(folderFromComponentPath(componentPath));
}

export function nursingLegacyRouteKey(componentPath: string) {
  if (componentPath.endsWith('/menu-manage-nursing/index.vue')) return 'menu_manage_nursing';
  const relativePath = componentPath.replace(/^src\/views\/menu-manage-nursing\//, '');
  const folderPath = relativePath.replace(/\/[^/]+$/, '');
  return `menu_manage_nursing_${folderPath.replace(/-/g, '_').replace(/\//g, '_')}`.toLowerCase();
}

export function nursingAliasesForComponentPath(componentPath: string) {
  const pathWithoutSrc = componentPath.replace(/^src\//, '');
  const relativePath = componentPath.replace(/^src\/views\/menu-manage-nursing\//, '');
  return [
    `/${componentPath}`,
    `/${pathWithoutSrc}`,
    `/menu-manage-nursing/${relativePath}`,
    `/${nursingLegacyRouteKey(componentPath)}`
  ];
}

function normalizeNursingPath(path: string) {
  const trimmed = path.trim();
  if (!trimmed) return '';
  return trimmed.length > 1 ? trimmed.replace(/\/+$/, '') : trimmed;
}

const dispositionByAlias = new Map<string, NursingSheetDisposition>();

for (const [path, disposition] of Object.entries(reusedCanonicalRoutes)) {
  dispositionByAlias.set(path, disposition);
}

for (const componentPath of nursingLegacyComponentPaths) {
  const disposition = nursingSheetDispositionForComponentPath(componentPath);
  for (const alias of nursingAliasesForComponentPath(componentPath)) {
    dispositionByAlias.set(alias, disposition);
  }
}

/** 解析护理管理规范路径、旧 route name 和历史组件路径。 */
export function nursingSheetDispositionForPath(path: string): NursingSheetDisposition | undefined {
  return dispositionByAlias.get(normalizeNursingPath(path));
}

export function nursingCompatibilityPaths() {
  return [...dispositionByAlias.keys()];
}
