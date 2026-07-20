export const THIRD_LOGIN_FOR_SZYYY_MODULE = {
  moduleCode: 'THIRD_LOGIN_FOR_SZYYY',
  sourcePrefix: 'third-login-for-szyyy',
  tableName: 'emis_third_login_for_szyyy',
  legacyRoute: '/thirdLoginForSyzyy',
  permissionAction: 'ENTRY',
  apiPath: '/third-login-for-szyyy/entry'
} as const;

export type ThirdLoginForSzyyyEntry = {
  employeeNo: string;
  systemId: string;
  hospitalCode: string;
  contextSource?: 'query' | 'encrypted';
};

export type ThirdLoginForSzyyyAvailability = {
  projectId: number;
  moduleCode: string;
  sourcePrefix: string;
  tableName: string;
  legacyRoute: string;
  status: string;
  errorCode: string;
  reason: string;
};
