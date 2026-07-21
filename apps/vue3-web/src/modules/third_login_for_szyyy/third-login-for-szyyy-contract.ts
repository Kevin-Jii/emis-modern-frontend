export const THIRD_LOGIN_FOR_SZYYY_MODULE = {
  moduleCode: 'THIRD_LOGIN_FOR_SZYYY',
  sourcePrefix: 'third-login-for-szyyy',
  legacyRoute: '/thirdLoginForSyzyy',
  permissionAction: 'ENTRY',
  apiPath: '/third-login-for-szyyy/entry'
} as const;

export type ThirdLoginForSzyyyAvailability = {
  projectId: number;
  moduleCode: string;
  sourcePrefix: string;
  legacyRoute: string;
  status: string;
  errorCode: string;
  reason: string;
  identitySource: string;
  clientIdentityAccepted: boolean;
  externalIdentityAdapterConfigured: boolean;
  allowedHospitalCodes: string[];
  allowedTargets: string[];
  missingContracts: string[];
};
