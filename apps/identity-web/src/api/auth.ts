import { request } from './http';

/** publicUser（internal/httpapi/auth_session.go）返回的公开用户资料。 */
export interface CurrentUser {
  userId: number;
  userName: string;
  employeeNo: string;
  empName: string;
  nickName?: string;
  deptId?: number;
  deptName?: string;
  phonenumber?: string;
  email?: string;
  avatar?: string;
  sex?: string;
  status?: string;
  hospitalCode?: string;
  hospitalRdn?: string;
  hospitalName?: string;
  projectRoles?: Record<string, string[]>;
  projectDataScopes?: Record<string, unknown>;
}

export interface LoginResult {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: CurrentUser;
}

export interface LoginInput {
  employeeNo: string;
  password: string;
  /** 滑块终点值，完整拖到右端为 "100"（与页面登录 loginSliderCompleteValue 一致）。 */
  sliderVerification: string;
}

/**
 * POST /api/v1/auth/login
 * 注意：后端 authenticate() 目前实际读取 username/userName/empid/ygid，
 * 且 API 登录不校验 sliderVerification（仅页面登录 POST /login 校验）。
 * 这里同时发送 employeeNo 与 username，并照常带 sliderVerification，
 * 前端先行拦截未完成滑块；后端补校验后无需再改前端。
 */
export function login(input: LoginInput): Promise<LoginResult> {
  return request<LoginResult>('/api/v1/auth/login', {
    method: 'POST',
    anonymous: true,
    body: {
      employeeNo: input.employeeNo,
      username: input.employeeNo,
      password: input.password,
      sliderVerification: input.sliderVerification,
    },
  });
}

/** GET /api/v1/auth/me */
export function fetchMe(): Promise<CurrentUser> {
  return request<CurrentUser>('/api/v1/auth/me');
}

/** POST /api/v1/auth/logout（吊销当前 token） */
export function logout(): Promise<void> {
  return request<void>('/api/v1/auth/logout', { method: 'POST', body: {} });
}

export interface ProfileInput {
  realName: string;
  phonenumber: string;
  email: string;
}

/** accountProfileResponse 返回字段（注意姓名键是 empName）。 */
export interface ProfileResult {
  userId: number;
  employeeNo: string;
  empName: string;
  deptName: string;
  phonenumber: string;
  email: string;
  initial: string;
}

/** POST /api/v1/auth/profile（后端同时接受 PUT） */
export function updateProfile(input: ProfileInput): Promise<ProfileResult> {
  return request<ProfileResult>('/api/v1/auth/profile', {
    method: 'POST',
    body: { realName: input.realName, phonenumber: input.phonenumber, email: input.email },
  });
}

export interface PasswordInput {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

/** POST /api/v1/auth/password；成功后其他登录会话会被后端退出。 */
export function changePassword(input: PasswordInput): Promise<void> {
  return request<void>('/api/v1/auth/password', {
    method: 'POST',
    body: {
      currentPassword: input.currentPassword,
      newPassword: input.newPassword,
      confirmPassword: input.confirmPassword,
    },
  });
}
