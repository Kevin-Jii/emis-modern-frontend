export type PersonnelMaintainApiStatus = 'ANALYZED' | 'WAITING_EXTERNAL';

export type PersonnelMaintainApiContract = {
  module: string;
  exportName: string;
  legacyUrl: string;
  legacyMethod: 'POST';
  inferredRestMethod: 'GET' | 'POST' | 'PUT' | 'DELETE';
  inferredRestPath: string;
  status: PersonnelMaintainApiStatus;
};

export type PersonnelMaintainPageContract = {
  key: string;
  title: string;
  routePath: string;
  componentPath: string;
  legacyRouteName: string;
  permissionModule: string;
  apiModules: string[];
};

export const PERSONNEL_MAINTAIN_MODULE = {
  moduleCode: 'menu_personnel_maintain',
  title: '人员维护',
  sourcePrefix: 'menu-personnel-maintain',
  tableName: 'emis_menu_personnel_maintain'
} as const;

export const personnelMaintainPageContracts: PersonnelMaintainPageContract[] = [
  {
    key: 'maintain-basic-info',
    title: '人员基本信息',
    routePath: '/personnel/basic-information',
    componentPath: 'views/menu-personnel-maintain/maintain-basic-info/index.vue',
    legacyRouteName: 'menu_personnel_maintain_maintain_basic_info',
    permissionModule: 'PERSONNEL_BASIC_INFO',
    apiModules: ['maintainBasicInfo']
  },
  {
    key: 'maintain-doctor-handover',
    title: '医生交接',
    routePath: '/personnel/doctor-handover',
    componentPath: 'views/menu-personnel-maintain/maintain-doctor-handover/index.vue',
    legacyRouteName: 'menu_personnel_maintain_maintain_doctor_handover',
    permissionModule: 'PERSONNEL_DOCTOR_HANDOVER',
    apiModules: ['maintainShiftChange']
  },
  {
    key: 'maintain-incident',
    title: '不良事件',
    routePath: '/personnel/incidents',
    componentPath: 'views/menu-personnel-maintain/maintain-incident/index.vue',
    legacyRouteName: 'menu_personnel_maintain_maintain_incident',
    permissionModule: 'PERSONNEL_INCIDENT',
    apiModules: []
  },
  {
    key: 'maintain-meeting-handover',
    title: '会议交接',
    routePath: '/personnel/meeting-handover',
    componentPath: 'views/menu-personnel-maintain/maintain-meeting-handover/index.vue',
    legacyRouteName: 'menu_personnel_maintain_maintain_meeting_handover',
    permissionModule: 'PERSONNEL_MEETING_HANDOVER',
    apiModules: ['maintainMeetingHandover']
  },
  {
    key: 'maintain-scheduling',
    title: '排班管理',
    routePath: '/personnel/schedules',
    componentPath: 'views/menu-personnel-maintain/maintain-scheduling/index.vue',
    legacyRouteName: 'menu_personnel_maintain_maintain_scheduling',
    permissionModule: 'PERSONNEL_SCHEDULE',
    apiModules: ['maintainScheduling']
  },
  {
    key: 'maintain-shift-change',
    title: '换班申请',
    routePath: '/personnel/shift-changes',
    componentPath: 'views/menu-personnel-maintain/maintain-shift-change/index.vue',
    legacyRouteName: 'menu_personnel_maintain_maintain_shift_change',
    permissionModule: 'PERSONNEL_SHIFT_CHANGE',
    apiModules: ['maintainShiftChange', 'maintainEnance']
  },
  {
    key: 'maintain-shift-docchange',
    title: '排班文书变更',
    routePath: '/personnel/shift-document-changes',
    componentPath: 'views/menu-personnel-maintain/maintain-shift-docchange/index.vue',
    legacyRouteName: 'menu_personnel_maintain_maintain_shift_docchange',
    permissionModule: 'PERSONNEL_SHIFT_DOCUMENT_CHANGE',
    apiModules: ['maintainShiftChange', 'maintainEnance']
  },
  {
    key: 'maintain-shift-maintenance',
    title: '班次维护',
    routePath: '/personnel/shift-maintenance',
    componentPath: 'views/menu-personnel-maintain/maintain-shift-maintenance/index.vue',
    legacyRouteName: 'menu_personnel_maintain_maintain_shift_maintenance',
    permissionModule: 'PERSONNEL_SHIFT_MAINTENANCE',
    apiModules: ['maintainEnance']
  },
  {
    key: 'maintain-standards',
    title: '人员标准',
    routePath: '/personnel/standards',
    componentPath: 'views/menu-personnel-maintain/maintain-standards/index.vue',
    legacyRouteName: 'menu_personnel_maintain_maintain_standards',
    permissionModule: 'PERSONNEL_STANDARD',
    apiModules: []
  }
];

export const personnelMaintainApiContracts: PersonnelMaintainApiContract[] = ([
  ['maintainBasicInfo', 'getBasicInfoList', '/emis/emisjz/getJzEmpList.json', 'GET', '/personnel/jz-emp-list', 'ANALYZED'],
  ['maintainBasicInfo', 'getAllPersonnelList', '/emis/emisjz/getEmplList.json', 'GET', '/personnel/empl-list', 'ANALYZED'],
  ['maintainBasicInfo', 'addPersonnelInfo', '/emis/emisjz/addJzEmpInfo.json', 'GET', '/personnel/jz-emp-info', 'WAITING_EXTERNAL'],
  ['maintainBasicInfo', 'editPersonnelInfo', '/emis/emisjz/updateJzEmpInfo.json', 'PUT', '/personnel/jz-emp-info', 'WAITING_EXTERNAL'],
  ['maintainBasicInfo', 'deletePersonnelInfo', '/emis/emisjz/deleteJzEmpInfo.json', 'DELETE', '/personnel/jz-emp-info', 'WAITING_EXTERNAL'],
  ['maintainEnance', 'getJizhenPaibanList', '/emis/banci/getJizhenPaibanList.json', 'GET', '/personnel/jizhen-paiban-list', 'ANALYZED'],
  ['maintainEnance', 'updateBanciSortNum', '/emis/banci/updateBanciSortNum.json', 'PUT', '/personnel/banci-sort-num', 'ANALYZED'],
  ['maintainEnance', 'updateBanciUseFlag', '/emis/banci/updateBanciUseFlag.json', 'PUT', '/personnel/banci-use-flag', 'ANALYZED'],
  ['maintainEnance', 'addBanCi', '/emis/banci/addBanci.json', 'POST', '/personnel/banci', 'ANALYZED'],
  ['maintainEnance', 'updateBanci', '/emis/banci/updateBanci.json', 'PUT', '/personnel/banci', 'ANALYZED'],
  ['maintainEnance', 'getsortTableData', '/emis/jzpb/getStaffPaibanSortByNameOrId.json', 'GET', '/personnel/staff-paiban-sort-by-name-or-id', 'ANALYZED'],
  ['maintainEnance', 'saveTableData', '/emis/jzpb/saveOrUpdateStaffPaibanSort.json', 'PUT', '/personnel/or-update-staff-paiban-sort', 'ANALYZED'],
  ['maintainEnance', 'deleteBanci', '/emis/banci/deleteBanci.json', 'DELETE', '/personnel/banci', 'ANALYZED'],
  ['maintainEnance', 'getHzqkListByBcTimeAndYsOfNingHai', '/emis/jjb/getHzqkListByBcTimeAndYsOfNingHai.json', 'GET', '/personnel/hzqk-list-by-bc-time-and-ys-of-ning-hai', 'ANALYZED'],
  ['maintainMeetingHandover', 'getMeetingHandoverAPI', '/emis/chjj/getChjjInfByTime.json', 'GET', '/personnel/chjj-inf-by-time', 'ANALYZED'],
  ['maintainMeetingHandover', 'saveMorningMeetingAPI', '/emis/chjj/save.json', 'POST', '/personnel/save-morning-meeting-api', 'ANALYZED'],
  ['maintainMeetingHandover', 'importPatientInfoAPI', '/emis/chjj/getJianChaOrTsqkInfoByEmgSeq.json', 'GET', '/personnel/jian-cha-or-tsqk-info-by-emg-seq', 'ANALYZED'],
  ['maintainMeetingHandover', 'importInformationInBed', '/emis/chjj/importInBedEmg.json', 'GET', '/personnel/import-in-bed-emg', 'ANALYZED'],
  ['maintainMeetingHandover', 'deleteMorningMeetingAPI', '/emis/chjj/remove.json', 'DELETE', '/personnel/delete-morning-meeting-api', 'ANALYZED'],
  ['maintainScheduling', 'getWeekScheduling', '/emis/jzpb/getPaiBanByDate.json', 'GET', '/personnel/pai-ban-by-date', 'ANALYZED'],
  ['maintainScheduling', 'saveWeekScheduling', '/emis/jzpb/saveUpdatePaiBanByDate.json', 'PUT', '/personnel/update-pai-ban-by-date', 'ANALYZED'],
  ['maintainShiftChange', 'getEmisJjBanList', '/emis/jjb/getEmisJjBanList.json', 'GET', '/personnel/emis-jj-ban-list', 'ANALYZED'],
  ['maintainShiftChange', 'getHzqkListByBcTime', '/emis/jjb/getHzqkListByBcTime.json', 'GET', '/personnel/hzqk-list-by-bc-time', 'ANALYZED'],
  ['maintainShiftChange', 'addEmisJjBan', '/emis/jjb/addEmisJjBan.json', 'POST', '/personnel/emis-jj-ban', 'ANALYZED'],
  ['maintainShiftChange', 'getJianJieBanMxByJjid', '/emis/jjb/getJianJieBanMxByJjid.json', 'GET', '/personnel/jian-jie-ban-mx-by-jjid', 'ANALYZED'],
  ['maintainShiftChange', 'editEmisJjBan', '/emis/jjb/editEmisJjBan.json', 'PUT', '/personnel/emis-jj-ban', 'ANALYZED'],
  ['maintainShiftChange', 'deleteEmisJjBan', '/emis/jjb/deleteEmisJjBan.json', 'DELETE', '/personnel/emis-jj-ban', 'ANALYZED'],
  ['maintainShiftChange', 'importedHistory', '/emis/emrbase/getBurglaryRecord.json', 'GET', '/personnel/burglary-record', 'WAITING_EXTERNAL'],
  ['maintainShiftChange', 'theSuccessionProblemJy', '/emis/jjb/getJiaoJieBanMxByJjidOfJinYun.json', 'GET', '/personnel/jiao-jie-ban-mx-by-jjid-of-jin-yun', 'ANALYZED'],
  ['maintainShiftChange', 'saveJiaoJieBanOfJinYun', '/emis/jjb/addJinYunEmisJjBan.json', 'POST', '/personnel/jin-yun-emis-jj-ban', 'ANALYZED'],
  ['maintainShiftChange', 'aListOfShiftsJinYun', '/emis/jjb/getJinYunEmisJjBanList.json', 'GET', '/personnel/jin-yun-emis-jj-ban-list', 'ANALYZED'],
  ['maintainShiftChange', 'shiftCheckJinYun', '/emis/jjb/getJinYunJiaoJieBanMxByJjid.json', 'GET', '/personnel/jin-yun-jiao-jie-ban-mx-by-jjid', 'ANALYZED'],
  ['maintainShiftChange', 'saveTheShiftChangeJinYun', '/emis/jjb/editJinYunEmisJjBan.json', 'PUT', '/personnel/jin-yun-emis-jj-ban', 'ANALYZED'],
  ['maintainShiftChange', 'doctorSearchAPI', '/emis/jjb/jiaoJieSearchYs.json', 'GET', '/personnel/jiao-jie-search-ys', 'ANALYZED'],
  ['maintainShiftChange', 'shiftDeletionAPI', '/emis/jjb/deleteJinYunEmisJjBan.json', 'DELETE', '/personnel/jin-yun-emis-jj-ban', 'ANALYZED'],
  ['maintainShiftChange', 'successorList', '/emis/jjb/successorList', 'GET', '/personnel/successor-list', 'ANALYZED'],
  ['maintainShiftChange', 'successorAffirmTime', '/emis/jjb/successorAffirmTime', 'POST', '/personnel/successor-affirm-time', 'ANALYZED']
] as const).map(([module, exportName, legacyUrl, inferredRestMethod, inferredRestPath, status]) => ({
  module,
  exportName,
  legacyUrl,
  legacyMethod: 'POST' as const,
  inferredRestMethod,
  inferredRestPath,
  status
}));
