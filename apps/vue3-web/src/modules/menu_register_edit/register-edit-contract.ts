export type RegisterEditApiStatus = 'ANALYZED' | 'FRONTEND_MIGRATED';

export type RegisterEditApiContract = {
  module: string;
  exportName: string;
  legacyUrl: string;
  legacyMethod: 'POST';
  inferredRestMethod: 'GET' | 'PUT' | 'DELETE';
  inferredRestPath: string;
  requestFields: string[];
  status: RegisterEditApiStatus;
};

export type RegisterEditPageContract = {
  key: string;
  title: string;
  routePath: string;
  componentPath: string;
  legacyRouteName: string;
  permissionModule: string;
  apiModules: string[];
};

export const REGISTER_EDIT_MODULE = {
  moduleCode: 'menu_register_edit',
  title: '登记编辑',
  sourcePrefix: 'menu-register-edit',
  tableName: 'emis_menu_register_edit'
} as const;

export const registerEditPageContracts: RegisterEditPageContract[] = [
  {
    key: 'register-edit',
    title: '登记编辑',
    routePath: '/registration-edit/records',
    componentPath: 'views/menu-register-edit/index.vue',
    legacyRouteName: 'menu_register_edit',
    permissionModule: 'REGISTRATION_EDIT',
    apiModules: [
      'menuRegisterEdit',
      'menuPreExaminationTriage/preTriagePatient',
      'menuPreExaminationTriage/preTriageRegister',
      'menuGrabObservationRoom/grabPatientList'
    ]
  }
];

// These paths are the migration targets recorded by the legacy API inventory.
// They are intentionally metadata only until the Go server registers handlers.
export const registerEditApiContracts: RegisterEditApiContract[] = [
  {
    module: 'menuPreExaminationTriage/preTriagePatient',
    exportName: 'getPatientDetails',
    legacyUrl: '/emis/emg/getempbyempseq.json',
    legacyMethod: 'POST',
    inferredRestMethod: 'GET',
    inferredRestPath: '/pre-triage/empbyempseq',
    requestFields: ['emgSeq'],
    status: 'FRONTEND_MIGRATED'
  },
  {
    module: 'menuPreExaminationTriage/preTriageRegister',
    exportName: 'getPageDictionary',
    legacyUrl: '/emis/dictionary/getyyfzDictionaryInfoList.json',
    legacyMethod: 'POST',
    inferredRestMethod: 'GET',
    inferredRestPath: '/pre-triage/yyfz-dictionary-info-list',
    requestFields: ['emgSeq', 'type'],
    status: 'FRONTEND_MIGRATED'
  },
  {
    module: 'menuGrabObservationRoom/grabPatientList',
    exportName: 'getBedsOptList',
    legacyUrl: '/emis/dictionary/getEmisBedInfByTypeCode.json',
    legacyMethod: 'POST',
    inferredRestMethod: 'GET',
    inferredRestPath: '/rescue-observation/emis-bed-inf-by-type-code',
    requestFields: ['emgSeq', 'typeCode'],
    status: 'FRONTEND_MIGRATED'
  },
  {
    module: 'menuRegisterEdit',
    exportName: 'saveEditRegister',
    legacyUrl: '/emis/emg/updateEmgInfo.json',
    legacyMethod: 'POST',
    inferredRestMethod: 'PUT',
    inferredRestPath: '/registrations/emg-info',
    requestFields: ['emgSeq'],
    status: 'FRONTEND_MIGRATED'
  },
  {
    module: 'menuRegisterEdit',
    exportName: 'getDepartList',
    legacyUrl: '/emis/dictionary/getBaseOrgDepartListByPage.json',
    legacyMethod: 'POST',
    inferredRestMethod: 'GET',
    inferredRestPath: '/registrations/base-org-depart-list-by-page',
    requestFields: ['condition', 'pageNum', 'pageSize'],
    status: 'FRONTEND_MIGRATED'
  },
  {
    module: 'menuRegisterEdit',
    exportName: 'getOutcomeList',
    legacyUrl: '/emis/sqlinfo/selectSqlInfoByEmgSeq.json',
    legacyMethod: 'POST',
    inferredRestMethod: 'GET',
    inferredRestPath: '/registrations/sql-info-by-emg-seq',
    requestFields: ['emgSeq'],
    status: 'FRONTEND_MIGRATED'
  },
  {
    module: 'menuRegisterEdit',
    exportName: 'deleteOutcomeRecord',
    legacyUrl: '/emis/sqlinfo/deleteSqlInfoByEmgSeq.json',
    legacyMethod: 'POST',
    inferredRestMethod: 'DELETE',
    inferredRestPath: '/registrations/sql-info-by-emg-seq',
    requestFields: ['sqlSeq'],
    status: 'FRONTEND_MIGRATED'
  },
  {
    module: 'menuRegisterEdit',
    exportName: 'modificationTime',
    legacyUrl: '/emis/sqlinfo/updateSqlInfoByEmgSeq.json',
    legacyMethod: 'POST',
    inferredRestMethod: 'PUT',
    inferredRestPath: '/registrations/sql-info-by-emg-seq',
    requestFields: ['emgSeq', 'sqlDat', 'sqlSeq'],
    status: 'FRONTEND_MIGRATED'
  },
  {
    module: 'menuRegisterEdit',
    exportName: 'delById',
    legacyUrl: '/emis/sqlinfo/delById.json',
    legacyMethod: 'POST',
    inferredRestMethod: 'GET',
    inferredRestPath: '/registrations/del-by-id',
    requestFields: ['sqlSeq'],
    status: 'FRONTEND_MIGRATED'
  }
];
