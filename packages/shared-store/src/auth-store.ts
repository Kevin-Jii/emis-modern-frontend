import {createStore} from 'zustand/vanilla';
import {createJSONStorage, persist} from 'zustand/middleware';

export type AuthUser = {
  userId?: string | number;
  userName?: string;
  empName?: string;
  deptId?: string | number;
  deptName?: string;
  hospitalCode?: string | number;
  hospitalRdn?: string;
  hospitalName?: string;
  [key: string]: unknown;
};

export type AuthStoreState = {
  token: string;
  user: AuthUser | null;
  projectId: string;
  setToken: (token: string) => void;
  setUser: (user: AuthUser | null) => void;
  setAuth: (payload: {token?: string; user?: AuthUser | null; projectId?: string}) => void;
  clearAuth: () => void;
};

const AUTH_STORAGE_KEY = 'emis.auth';
const storage = typeof window === 'undefined' ? undefined : createJSONStorage(() => window.sessionStorage);

export const authStore = createStore<AuthStoreState>()(persist((set, get) => ({
  token: '',
  user: null,
  projectId: '',
  setToken: (token) => {
    const normalizedToken = token.trim();
    if (normalizedToken === get().token) return;
    set({token: normalizedToken, user: null});
  },
  setUser: (user) => set({user}),
  setAuth: ({token, user, projectId}) => {
    const current = get();
    const nextToken = token === undefined ? current.token : token.trim();
    set({
      token: nextToken,
      user: token !== undefined && nextToken !== current.token ? null : user === undefined ? current.user : user,
      projectId: projectId === undefined ? current.projectId : projectId
    });
  },
  clearAuth: () => set({token: '', user: null, projectId: ''})
}), {
  name: AUTH_STORAGE_KEY,
  storage,
  partialize: (state) => ({token: state.token, user: state.user, projectId: state.projectId})
}));

export type AuthStore = typeof authStore;
