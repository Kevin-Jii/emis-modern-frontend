import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import {
  changePassword as changePasswordApi,
  fetchMe,
  login as loginApi,
  logout as logoutApi,
  updateProfile as updateProfileApi,
  type CurrentUser,
  type LoginInput,
  type PasswordInput,
  type ProfileInput,
} from '@/api/auth';
import { AUTH_STORAGE_KEY, clearStoredAuth } from '@/api/http';

/**
 * sessionStorage 键 emis.auth 与现有业务前端一致（关标签页失效）。
 * 写入形态：{ accessToken, tokenType, expiresAt, user }。
 */
export interface StoredAuth {
  accessToken: string;
  tokenType: string;
  /** 毫秒时间戳；0 表示未知（旧形态恢复时）。 */
  expiresAt: number;
  user: CurrentUser | null;
}

function restore(): StoredAuth | null {
  try {
    const raw = sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'string' && parsed) {
      return { accessToken: parsed, tokenType: 'Bearer', expiresAt: 0, user: null };
    }
    if (parsed && typeof parsed === 'object') {
      const record = parsed as Record<string, unknown>;
      const token = record.accessToken ?? record.token;
      if (typeof token !== 'string' || !token) return null;
      return {
        accessToken: token,
        tokenType: typeof record.tokenType === 'string' ? record.tokenType : 'Bearer',
        expiresAt: typeof record.expiresAt === 'number' ? record.expiresAt : 0,
        user: (record.user as CurrentUser | null) ?? null,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export const useAuthStore = defineStore('auth', () => {
  const session = ref<StoredAuth | null>(restore());

  const accessToken = computed(() => session.value?.accessToken ?? '');
  const user = computed<CurrentUser | null>(() => session.value?.user ?? null);
  const isAuthenticated = computed(() => {
    if (!session.value?.accessToken) return false;
    return session.value.expiresAt === 0 || session.value.expiresAt > Date.now();
  });
  const displayName = computed(
    () => user.value?.empName || user.value?.userName || user.value?.employeeNo || '用户',
  );
  const initial = computed(() => displayName.value.slice(0, 1) || '管');

  function persist(next: StoredAuth): void {
    session.value = next;
    try {
      sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // 存储不可用时仅保留内存态，刷新后需重新登录。
    }
  }

  function clearSession(): void {
    session.value = null;
    clearStoredAuth();
  }

  async function login(input: LoginInput): Promise<void> {
    const result = await loginApi(input);
    persist({
      accessToken: result.accessToken,
      tokenType: result.tokenType || 'Bearer',
      expiresAt: result.expiresIn > 0 ? Date.now() + result.expiresIn * 1000 : 0,
      user: result.user,
    });
  }

  /** 用 /auth/me 刷新资料；token 失效时清会话并抛错，交由调用方跳登录。 */
  async function refreshMe(): Promise<CurrentUser> {
    try {
      const me = await fetchMe();
      if (session.value) persist({ ...session.value, user: me });
      return me;
    } catch (error) {
      clearSession();
      throw error;
    }
  }

  async function updateProfile(input: ProfileInput): Promise<void> {
    const result = await updateProfileApi(input);
    if (session.value?.user) {
      persist({
        ...session.value,
        user: {
          ...session.value.user,
          empName: result.empName,
          phonenumber: result.phonenumber,
          email: result.email,
        },
      });
    }
  }

  async function changePassword(input: PasswordInput): Promise<void> {
    await changePasswordApi(input);
  }

  async function logout(): Promise<void> {
    try {
      await logoutApi();
    } catch {
      // 后端吊销失败也照常清本地会话，避免卡在已登录态。
    } finally {
      clearSession();
    }
  }

  return {
    session,
    accessToken,
    user,
    isAuthenticated,
    displayName,
    initial,
    login,
    refreshMe,
    updateProfile,
    changePassword,
    logout,
    clearSession,
  };
});
