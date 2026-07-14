export type AdminMenuMeta = {
  title?: string;
  icon?: string;
  activeMenu?: string;
  componentType?: string;
  componentPath?: string;
  [key: string]: unknown;
};

export type AdminMenu = {
  path: string;
  name?: string;
  redirect?: string;
  componentType?: string;
  componentPath?: string;
  hidden?: boolean | number | string;
  alwaysShow?: boolean | number | string;
  meta?: AdminMenuMeta;
  children?: AdminMenu[];
};

export type AdminMenuRequestParams = Record<string, string | number | boolean | null | undefined>;

export type AdminUserProfile = {
  userId?: string | number;
  userName?: string;
  empName?: string;
  deptId?: string | number;
  deptName?: string;
  hospitalCode?: string | number;
  hospitalRdn?: string;
  hospitalName?: string;
};

export type AdminPermissionResponse = {
  code?: number;
  message?: string;
  data?: {
    menuDTO?: {
      menuList?: AdminMenu[];
      buttonList?: unknown[];
    };
    menuList?: AdminMenu[];
    menus?: unknown[];
    user?: unknown;
  };
  menuDTO?: {
    menuList?: AdminMenu[];
  };
};

export type AdminMenuState = 'loading' | 'ready' | 'error';
export type AdminUserState = 'loading' | 'ready' | 'error';

export type AdminMenusLoadedDetail = {
  count: number;
  menus: AdminMenu[];
  activePath: string;
};

export type AdminSidebarToggledDetail = {
  collapsed: boolean;
};

export type AdminUserLoadedDetail = {
  user: AdminUserProfile;
};
