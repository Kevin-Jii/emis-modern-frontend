import {LitElement, css, html} from 'lit';
import {customElement, property, state} from 'lit/decorators.js';
import {authStore, fetchAuthUser, fetchProjectSession, queryClient} from '@emis/shared-store';
import type {ProjectSessionPayload} from '@emis/shared-store';
import '@shoelace-style/shoelace/dist/components/badge/badge.js';
import '@shoelace-style/shoelace/dist/components/button/button.js';
import '@shoelace-style/shoelace/dist/components/spinner/spinner.js';
import type {
  AdminMenu,
  AdminMenuRequestParams,
  AdminMenuState,
  AdminPermissionResponse,
  AdminUserLoadedDetail,
  AdminUserProfile,
  AdminUserState
} from './admin-shell.types.js';

const DEFAULT_MENU_URL = '';
const DEFAULT_USER_INFO_URL = '/api/v1/auth/me';
const EMIS_PROJECT_ICON = new URL('../../assets/emis-project-icon.svg', import.meta.url).href;

type AuthNotice = {type: 'success' | 'error'; message: string};

@customElement('emis-admin-shell')
export class AdminShell extends LitElement {
  static styles = css`
    :host {
      --admin-blue: #0c68d6;
      --admin-blue-deep: #0041ab;
      --admin-orange: #ff8f1f;
      --admin-ink: #303133;
      --admin-muted: #606266;
      --admin-light: #909399;
      --admin-line: #e4e7ed;
      --admin-bg: #f5f7fa;
      display: block;
      height: 100dvh;
      min-height: 100vh;
      overflow: hidden;
      color: var(--admin-ink);
      background: var(--admin-bg);
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      -webkit-font-smoothing: antialiased;
    }

    * { box-sizing: border-box; }

    .admin-shell {
      display: grid;
      grid-template-rows: 36px minmax(0, 1fr);
      height: 100%;
      min-height: 0;
      overflow: hidden;
    }

    .topbar {
      display: flex;
      z-index: 2;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 0 16px;
      color: #fff;
      background: linear-gradient(90deg, var(--admin-blue), var(--admin-blue-deep));
    }

    .brand,
    .topbar-context,
    .topbar-actions {
      display: flex;
      align-items: center;
    }

    .brand { min-width: 0; gap: 8px; }

    .brand-icon {
      display: block;
      width: 22px;
      height: 22px;
      flex: 0 0 auto;
      border-radius: 4px;
    }

    .brand-content {
      min-width: 0;
      overflow: hidden;
      color: #fff;
      font-size: 13px;
      font-weight: 650;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    ::slotted(.admin-brand-slot) {
      display: block;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .topbar-context {
      min-width: 0;
      gap: 14px;
      color: rgba(255, 255, 255, .82);
      font-size: 12px;
    }

    .context-item { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .topbar-actions { min-width: 0; flex: 0 0 auto; gap: 10px; color: rgba(255, 255, 255, .8); font-size: 11px; }
    .topbar-actions .context-item { max-width: 18ch; }
    .topbar-actions .context-item + .context-item {
      padding-left: 10px;
      border-left: 1px solid rgba(255, 255, 255, .28);
    }
    .topbar sl-button::part(base) { border-color: rgba(255, 255, 255, .32); color: #fff; }

    .auth-notice {
      position: fixed;
      top: 50px;
      right: 20px;
      z-index: 10;
      max-width: min(360px, calc(100vw - 40px));
      padding: 9px 14px;
      border: 1px solid;
      border-radius: 3px;
      background: #fff;
      box-shadow: 0 4px 12px rgba(48, 49, 51, .12);
      font-size: 12px;
      line-height: 1.5;
    }

    .auth-notice-success {
      border-color: #b3e19d;
      color: #529b2e;
      background: #f0f9eb;
    }

    .auth-notice-error {
      border-color: #f0c5b9;
      color: #8b3a28;
      background: #fff8f5;
    }

    .workspace {
      display: grid;
      grid-template-columns: 240px minmax(0, 1fr);
      height: 100%;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
    }

    .sidebar {
      display: flex;
      min-width: 0;
      flex-direction: column;
      border-right: 1px solid var(--admin-line);
      background: #fff;
    }

    .sidebar-head {
      display: flex;
      align-items: center;
      justify-content: flex-start;
      min-height: 46px;
      padding: 0 12px 0 16px;
      border-bottom: 1px solid var(--admin-line);
    }

    .sidebar-label {
      color: var(--admin-light);
      font-size: 11px;
      font-weight: 700;
      letter-spacing: .08em;
    }

    .menu-wrap { flex: 1; min-height: 0; padding: 6px 8px; overflow: auto; }

    ::slotted(.element-menu-slot) { display: block; min-height: 100%; overflow: visible; }

    .sidebar-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      min-height: 36px;
      padding: 0 16px;
      border-top: 1px solid var(--admin-line);
      color: var(--admin-light);
      font-size: 11px;
    }

    .sidebar-footer sl-button::part(base) {
      min-width: 28px;
      padding: 0 6px;
      color: var(--admin-light);
    }

    .content {
      display: flex;
      flex-direction: column;
      height: 100%;
      min-width: 0;
      min-height: 0;
      padding: 0;
      overflow: auto;
    }

    .content > slot[name="content"] {
      display: flex;
      min-width: 0;
      min-height: 0;
      flex: 1 1 auto;
      flex-direction: column;
    }

    ::slotted(.admin-content-slot) {
      display: block;
      flex: 1 1 auto;
      height: auto;
      width: 100%;
      min-width: 0;
      min-height: 0;
      overflow: visible;
    }

    sl-button::part(base) { border-radius: 3px; font-weight: 650; }

    .request-state,
    .empty-state {
      display: grid;
      min-height: 180px;
      place-items: center;
      border: 1px solid var(--admin-line);
      background: #fff;
      color: var(--admin-muted);
      text-align: center;
    }

    .request-state { gap: 12px; }

    .error-state {
      display: grid;
      gap: 14px;
      padding: 22px;
      border: 1px solid #f0c5b9;
      color: #8b3a28;
      background: #fff8f5;
    }

    .error-state strong { color: #bd5838; }
    .error-state p { margin-bottom: 0; font-size: 13px; }

    .admin-shell.collapsed .workspace { grid-template-columns: 64px minmax(0, 1fr); }
    .admin-shell.collapsed .sidebar-label,
    .admin-shell.collapsed .sidebar-footer span { display: none; }
    .admin-shell.collapsed .sidebar-head { justify-content: center; padding: 0; }
    .admin-shell.collapsed .menu-wrap { padding-right: 8px; padding-left: 8px; }
    .admin-shell.collapsed .sidebar-footer { justify-content: center; padding: 0; }

    @media (max-width: 920px) {
      .topbar-context { display: none; }
      .topbar-actions .context-item:first-child { display: none; }
      .workspace { grid-template-columns: 200px minmax(0, 1fr); }
    }

    @media (max-width: 680px) {
      .admin-shell { grid-template-rows: 36px minmax(0, 1fr); }
      .admin-shell.has-auth-notice { grid-template-rows: 36px auto minmax(0, 1fr); }
      .workspace,
      .admin-shell.collapsed .workspace { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); }
      .sidebar { max-height: 310px; border-right: 0; border-bottom: 1px solid var(--admin-line); }
      .admin-shell.collapsed .sidebar { display: none; }
      .admin-shell.collapsed .workspace { grid-template-rows: minmax(0, 1fr); }
      .content { padding: 0; }
      .auth-notice {
        position: static;
        top: auto;
        right: auto;
        left: auto;
        justify-self: stretch;
        width: auto;
        min-width: 0;
        max-width: none;
        margin: 8px 10px 0;
        overflow-wrap: anywhere;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { transition-duration: .01ms !important; }
    }
  `;

  @property({type: String, attribute: 'menu-url'}) menuUrl = DEFAULT_MENU_URL;
  @property({type: String, attribute: 'user-info-url'}) userInfoUrl = DEFAULT_USER_INFO_URL;
  @property({type: String, attribute: 'system-id'}) systemId = '';
  @property({type: String, attribute: 'system-name'}) systemName = '急诊管理中心';
  @property({type: String, attribute: 'user-name'}) userName = '';
  @property({type: String, attribute: 'department-name'}) departmentName = '';
  @property({type: String, attribute: 'hospital-name'}) hospitalName = '';
  @property({attribute: false}) requestParams: AdminMenuRequestParams = {};

  @state() private menuState: AdminMenuState = 'loading';
  @state() private userInfoState: AdminUserState = 'loading';
  @state() private userProfile: AdminUserProfile | null = null;
  @state() private menus: AdminMenu[] = [];
  @state() private activePath = '';
  @property({type: Boolean, reflect: true}) collapsed = false;
  @state() private errorMessage = '';
  @state() private authNotice: AuthNotice | null = null;
  private loadedOnce = false;
  private userLoadedOnce = false;
  private loginSuccessShown = false;
  private lastUserInfoRequestKey = '';
  private authNoticeTimer: ReturnType<typeof setTimeout> | undefined;

  private syncMenuSelection = (event: Event) => {
    const path = (event as CustomEvent<{path?: string}>).detail?.path;
    if (path) this.activePath = path;
  };

  connectedCallback() {
    super.connectedCallback();
    this.addEventListener('emis-menu-selected', this.syncMenuSelection);
  }

  protected firstUpdated() {
    this.restoreUserProfile();
    void this.loadUserInfo();
    void this.loadMenus();
  }

  disconnectedCallback() {
    this.removeEventListener('emis-menu-selected', this.syncMenuSelection);
    if (this.authNoticeTimer) clearTimeout(this.authNoticeTimer);
    super.disconnectedCallback();
  }

  protected updated(changedProperties: Map<PropertyKey, unknown>) {
    if (this.loadedOnce && (changedProperties.has('menuUrl') || changedProperties.has('systemId') || changedProperties.has('requestParams'))) void this.loadMenus();
    if (this.userLoadedOnce && (changedProperties.has('userInfoUrl') || changedProperties.has('requestParams'))) void this.loadUserInfo();
  }

  private authToken() {
    const storedToken = authStore.getState().token;
    if (storedToken) return storedToken;
    const token = this.requestParams.access_token ?? this.requestParams.token;
    return token === null || token === undefined ? '' : String(token);
  }

  private restoreUserProfile() {
    const storedUser = authStore.getState().user;
    const profile = storedUser ? this.normalizeUserProfile(storedUser) : null;
    if (profile) {
      this.userProfile = profile;
      this.applyUserProfile(profile);
    }
  }

  private persistAuth(profile: AdminUserProfile, token: string) {
    if (token) {
      authStore.getState().setAuth({token, user: profile});
      return;
    }
    authStore.getState().setUser(profile);
  }

  private normalizeUserProfile(value: unknown): AdminUserProfile | null {
    if (!value || typeof value !== 'object') return null;
    const source = value as Record<string, unknown>;
    const stringValue = (...keys: string[]) => {
      const matched = keys.map(key => source[key]).find(item => item !== null && item !== undefined && String(item).trim());
      return matched === undefined ? undefined : String(matched);
    };
    const profile: AdminUserProfile = {
      userId: source.userId as string | number | undefined,
      userName: stringValue('userName', 'username', 'loginName'),
      empName: stringValue('empName', 'realName', 'nickName'),
      deptId: source.deptId as string | number | undefined,
      deptName: stringValue('deptName', 'departmentName'),
      hospitalCode: source.hospitalCode as string | number | undefined,
      hospitalRdn: stringValue('hospitalRdn', 'hosrdn'),
      hospitalName: stringValue('hospitalName')
    };
    return profile.userName || profile.empName ? profile : null;
  }

  private applyUserProfile(profile: AdminUserProfile) {
    if (profile.empName || profile.userName) this.userName = profile.empName || profile.userName || this.userName;
    if (profile.deptName) this.departmentName = profile.deptName;
    if (profile.hospitalName) this.hospitalName = profile.hospitalName;
  }

  private showAuthNotice(type: AuthNotice['type'], message: string) {
    this.authNotice = {type, message};
    if (this.authNoticeTimer) clearTimeout(this.authNoticeTimer);
    this.authNoticeTimer = setTimeout(() => {
      this.authNotice = null;
      this.authNoticeTimer = undefined;
    }, 3200);
  }

  async loadUserInfo() {
    this.userLoadedOnce = true;
    const storedUser = authStore.getState().user;
    if (storedUser) {
      const profile = this.normalizeUserProfile(storedUser);
      if (profile) {
        this.userProfile = profile;
        this.userInfoState = 'ready';
        this.applyUserProfile(profile);
        this.loginSuccessShown = true;
        this.dispatchEvent(new CustomEvent('emis-user-loaded', {bubbles: true, composed: true, detail: {user: profile}}));
        return;
      }
    }

    const token = this.authToken();
    const userInfoUrl = this.userInfoUrl || DEFAULT_USER_INFO_URL;
    const requestKey = `${userInfoUrl}|${token || 'cookie-session'}`;
    if (this.lastUserInfoRequestKey === requestKey && this.userInfoState !== 'error') return;
    this.lastUserInfoRequestKey = requestKey;
    this.userInfoState = 'loading';
    try {
      const profile = await queryClient.fetchQuery({
        queryKey: ['auth-user', userInfoUrl, token],
        queryFn: () => fetchAuthUser(userInfoUrl, token),
        staleTime: Infinity
      });
      this.userProfile = profile;
      this.userInfoState = 'ready';
      this.applyUserProfile(profile);
      this.persistAuth(profile, token);
      const detail: AdminUserLoadedDetail = {user: profile};
      this.dispatchEvent(new CustomEvent('emis-user-loaded', {bubbles: true, composed: true, detail}));
      if (!this.loginSuccessShown) {
        this.loginSuccessShown = true;
        this.showAuthNotice('success', `登录成功，欢迎 ${profile.empName || profile.userName}`);
      }
    } catch (error) {
      this.userInfoState = 'error';
      const message = error instanceof Error ? error.message : '用户信息接口请求失败';
      this.dispatchEvent(new CustomEvent('emis-user-error', {bubbles: true, composed: true, detail: {message}}));
      this.showAuthNotice('error', `登录身份获取失败：${message}`);
    }
  }

  async loadMenus() {
    this.loadedOnce = true;
    this.menuState = 'loading';
    this.errorMessage = '';
    try {
      const menuUrl = (this.menuUrl || DEFAULT_MENU_URL).trim();
      if (!menuUrl) throw new Error('未配置项目 ID，无法请求项目权限菜单');
      const token = this.authToken();
      const payload = await queryClient.fetchQuery({
        queryKey: ['project-session', menuUrl, token || 'cookie-session'],
        queryFn: () => fetchProjectSession(menuUrl, token),
        staleTime: 5 * 60 * 1000
      });
      const menus = this.extractMenus(payload).filter(menu => !this.isHidden(menu));
      if (!menus.length) throw new Error('接口返回的 menuList 为空');
      this.menus = menus;
      this.activePath = this.findMenuPathForCurrentLocation(menus) || this.findFirstPath(menus);
      this.menuState = 'ready';
      this.dispatchEvent(new CustomEvent('emis-menus-loaded', {
        bubbles: true,
        composed: true,
        detail: {count: this.countMenus(menus), menus, activePath: this.activePath}
      }));
    } catch (error) {
      this.menuState = 'error';
      this.errorMessage = error instanceof Error ? error.message : '菜单接口请求失败';
      this.dispatchEvent(new CustomEvent('emis-menus-error', {bubbles: true, composed: true, detail: {message: this.errorMessage}}));
    }
  }

  private extractMenus(payload: AdminPermissionResponse | ProjectSessionPayload) {
    const data = payload.data as {
      menus?: unknown[];
      menuDTO?: {menuList?: unknown[]};
      menuList?: unknown[];
    } | undefined;
    if (Array.isArray(data?.menus)) return this.buildMenuTree(data.menus);
    const legacyPayload = payload as AdminPermissionResponse;
    const menuList = data?.menuDTO?.menuList ?? data?.menuList ?? legacyPayload.menuDTO?.menuList ?? [];
    return Array.isArray(menuList) ? menuList as AdminMenu[] : [];
  }

  private buildMenuTree(items: unknown[]): AdminMenu[] {
    type MenuNode = {id: string; parentId: string; menu: AdminMenu};
    const nodes: MenuNode[] = [];
    for (const item of items) {
      if (!item || typeof item !== 'object') continue;
      const source = item as Record<string, unknown>;
      if (String(source.menuType ?? 'C') === 'F') continue;
      const path = String(source.path ?? '').trim();
      const title = String(source.menuName ?? source.name ?? '').trim();
      if (!path || !title) continue;
      const id = String(source.menuId ?? source.id ?? path);
      const parentId = String(source.parentId ?? 0);
      nodes.push({
        id,
        parentId,
        menu: {
          path,
          name: String(source.name ?? title),
          componentPath: typeof source.component === 'string' ? source.component : undefined,
          meta: {title, icon: typeof source.icon === 'string' ? source.icon : undefined},
          children: []
        }
      });
    }
    const byId = new Map(nodes.map(node => [node.id, node]));
    const roots: AdminMenu[] = [];
    for (const node of nodes) {
      const parent = byId.get(node.parentId);
      if (parent) parent.menu.children?.push(node.menu);
      else roots.push(node.menu);
    }
    return roots;
  }

  private isHidden(menu: AdminMenu) {
    return menu.hidden === true || menu.hidden === 1 || menu.hidden === '1';
  }

  private visibleChildren(menu: AdminMenu) {
    return (menu.children ?? []).filter(child => !this.isHidden(child));
  }

  private findFirstPath(menus: AdminMenu[]): string {
    for (const menu of menus) {
      const children = this.visibleChildren(menu);
      if (children.length) {
        const childPath = this.findFirstPath(children);
        if (childPath) return childPath;
      } else if (menu.path) return menu.path;
    }
    return '';
  }

  private normalizeMenuPath(path: string) {
    const value = path.trim().split(/[?#]/, 1)[0];
    if (!value) return '';
    const withLeadingSlash = value.startsWith('/') ? value : `/${value}`;
    return withLeadingSlash.length > 1 ? withLeadingSlash.replace(/\/+$/, '') : withLeadingSlash;
  }

  private menuPathCandidates(menu: AdminMenu) {
    return [
      menu.path,
      menu.name,
      menu.componentPath,
      menu.meta?.componentPath,
      menu.meta?.activeMenu
    ]
      .filter((path): path is string => Boolean(path?.trim()))
      .map(path => this.normalizeMenuPath(path));
  }

  private findMenuPathForCurrentLocation(menus: AdminMenu[]) {
    if (typeof window === 'undefined') return '';
    const currentPath = this.normalizeMenuPath(window.location.pathname || '/');
    if (!currentPath) return '';

    const find = (items: AdminMenu[]): string => {
      for (const menu of items) {
        const children = this.visibleChildren(menu);
        const childPath = find(children);
        if (childPath) return childPath;
        if (this.menuPathCandidates(menu).includes(currentPath)) return menu.path;
      }
      return '';
    };

    return find(menus);
  }

  private countMenus(menus: AdminMenu[]): number {
    return menus.reduce((total, menu) => total + 1 + this.countMenus(this.visibleChildren(menu)), 0);
  }

  private toggleCollapsed = () => {
    this.collapsed = !this.collapsed;
    this.dispatchEvent(new CustomEvent('emis-sidebar-toggled', {
      bubbles: true,
      composed: true,
      detail: {collapsed: this.collapsed}
    }));
  };

  render() {
    return html`
      <main class="admin-shell ${this.collapsed ? 'collapsed' : ''} ${this.authNotice ? 'has-auth-notice' : ''}">
        <header class="topbar">
          <div class="brand"><img class="brand-icon" src=${EMIS_PROJECT_ICON} alt="" aria-hidden="true" /><div class="brand-content"><slot name="brand">${this.systemName}</slot></div></div>
          <div class="topbar-actions" aria-label="当前部门和登录用户">
            ${this.departmentName ? html`<span class="context-item">${this.departmentName}</span>` : ''}
            ${this.hospitalName ? html`<span class="context-item">${this.hospitalName}</span>` : ''}
            <span class="context-item">${this.userName}</span>
          </div>
        </header>
        ${this.authNotice ? html`<div class="auth-notice auth-notice-${this.authNotice.type}" role="${this.authNotice.type === 'error' ? 'alert' : 'status'}">${this.authNotice.message}</div>` : ''}
        <div class="workspace">
          <aside class="sidebar" aria-label="系统菜单">
            <div class="sidebar-head"><span class="sidebar-label">系统菜单</span></div>
            <div class="menu-wrap">
              <slot name="navigation">${this.menuState === 'loading' ? html`<div class="request-state"><sl-spinner></sl-spinner><span>正在加载权限菜单</span></div>` : this.menuState === 'error' ? html`<div class="error-state"><strong>菜单加载失败</strong><p>${this.errorMessage}</p></div>` : html`<div class="empty-state">请由宿主提供权限菜单</div>`}</slot>
            </div>
            <div class="sidebar-footer">
              <span>${this.menuState === 'ready' ? `${this.countMenus(this.menus)} 个菜单` : '权限校验中'}</span>
              <sl-button
                size="small"
                variant="text"
                aria-label=${this.collapsed ? '展开左侧菜单' : '收起左侧菜单'}
                title=${this.collapsed ? '展开左侧菜单' : '收起左侧菜单'}
                @click=${this.toggleCollapsed}
              >${this.collapsed ? '›' : '‹'}</sl-button>
            </div>
          </aside>
          <section class="content" aria-label="业务内容">
            <slot name="content"></slot>
          </section>
        </div>
      </main>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'emis-admin-shell': AdminShell;
  }
}
