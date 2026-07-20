export const NOT_THIRD_LOGIN_MODULE = {
  moduleCode: 'NOT_THIRD_LOGIN',
  sourcePrefix: 'not-third-login',
  tableName: 'emis_not_third_login',
  legacyRoute: '/thirdLogin',
  permission: 'NOT_THIRD_LOGIN:ENTRY',
  apiPath: '/not-third-login/entry'
} as const;

export type NotThirdLoginEntry = {
  employeeNo: string;
  systemId: string;
  hospitalCode: string;
  legacyContextPresent: boolean;
};

export type NotThirdLoginApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};
