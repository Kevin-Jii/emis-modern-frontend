export const NOT_MENU_PERMISSION_MODULE = {
  moduleCode: 'not_menu_permission',
  sourcePrefix: 'not-menu-permission',
  tableName: 'emis_not_menu_permission',
  legacyRoute: '/permission',
  legacyComponentPath: 'src/views/not-menu-permission/index.vue',
  apiPath: '/v1/modules/not-menu-permission'
} as const;

export type NotMenuPermissionAvailability = {
  moduleCode: string;
  sourcePrefix: string;
  tableName: string;
  legacyRoute: string;
  status: 'unavailable' | string;
  errorCode: string;
  message: string;
};

export type NotMenuPermissionApiContext = {
  apiBaseUrl: string;
  accessToken?: string;
};
