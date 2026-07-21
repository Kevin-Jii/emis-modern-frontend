export const NOT_THIRD_LOGIN_MODULE = {
  moduleCode: 'NOT_THIRD_LOGIN',
  sourcePrefix: 'not-third-login',
  tableName: 'emis_not_third_login',
  legacyRoute: '/thirdLogin',
  permission: 'NOT_THIRD_LOGIN:ENTRY',
  apiPath: '/not-third-login/entry'
} as const;

export type NotThirdLoginApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type NotThirdLoginAvailability = {
  projectId: number;
  moduleCode: string;
  sourcePrefix: string;
  tableName: string;
  legacyRoute: string;
  status: string;
  errorCode: string;
  identitySource: string;
  targetSource: string;
  externalIdentityAdapterConfigured: boolean;
  targetAllowlistConfigured: boolean;
  entryReturned: boolean;
  missingContracts: string[];
  reason: string;
};
