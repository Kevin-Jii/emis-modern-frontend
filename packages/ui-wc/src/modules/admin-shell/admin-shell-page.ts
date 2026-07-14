import {LitElement, css, html} from 'lit';
import {customElement, property, state} from 'lit/decorators.js';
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
const USER_PROFILE_STORAGE_KEY = 'emis.admin.user-profile';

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
      min-height: 100vh;
      color: var(--admin-ink);
      background: var(--admin-bg);
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      -webkit-font-smoothing: antialiased;
    }

    * { box-sizing: border-box; }

    .admin-shell {
      display: grid;
      grid-template-rows: 38px minmax(0, 1fr);
      min-height: 100vh;
    }

    .topbar {
      display: flex;
      z-index: 2;
      align-items: center;
      justify-content: space-between;
      gap: 18px;
      padding: 0 20px;
      color: #fff;
      background: linear-gradient(90deg, var(--admin-blue), var(--admin-blue-deep));
    }

    .brand,
    .topbar-context,
    .topbar-actions {
      display: flex;
      align-items: center;
    }

    .brand { min-width: 0; gap: 10px; }

    .brand-mark {
      display: grid;
      width: 24px;
      height: 24px;
      place-items: center;
      border: 1px solid rgba(255, 255, 255, .65);
      color: #fff;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: -.04em;
    }

    .brand-title {
      overflow: hidden;
      font-size: 14px;
      font-weight: 750;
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
    .topbar-actions { min-width: 0; flex: 0 0 auto; gap: 14px; }
    .topbar-actions .context-item { max-width: 22ch; }
    .topbar-actions .context-item + .context-item {
      padding-left: 14px;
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
      min-height: 0;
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

    ::slotted(.element-menu-slot) { display: block; min-height: 100%; }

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

    .content { min-width: 0; padding: 24px clamp(20px, 4vw, 44px) 48px; overflow: auto; }

    .content-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 24px;
      margin-bottom: 24px;
    }

    .crumb { display: block; margin-bottom: 8px; color: var(--admin-light); font-size: 11px; letter-spacing: .06em; }
    h1, h2, h3, p { margin-top: 0; }
    h1 { margin-bottom: 8px; color: var(--admin-ink); font-size: 26px; font-weight: 650; line-height: 1.2; text-wrap: balance; }
    .content-lede { max-width: 60ch; margin-bottom: 0; color: var(--admin-muted); font-size: 13px; line-height: 1.6; }
    .content-actions { display: flex; flex: 0 0 auto; gap: 8px; }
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

    .module-surface { min-height: 320px; border-top: 1px solid var(--admin-line); background: #fff; }
    .module-placeholder { display: grid; max-width: 620px; gap: 10px; padding: 32px 28px; }
    .module-placeholder strong { color: var(--admin-ink); font-size: 16px; }
    .module-placeholder p { margin: 0; color: var(--admin-muted); font-size: 13px; line-height: 1.65; }
    .route-code { color: var(--admin-light); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; overflow-wrap: anywhere; }

    .collapsed { grid-template-columns: 64px minmax(0, 1fr); }
    .collapsed .sidebar-label,
    .collapsed .sidebar-footer span { display: none; }
    .collapsed .sidebar-head { justify-content: center; padding: 0; }
    .collapsed .menu-wrap { padding-right: 8px; padding-left: 8px; }
    .collapsed .sidebar-footer { justify-content: center; padding: 0; }

    @media (max-width: 920px) {
      .topbar-context { display: none; }
      .topbar-actions .context-item:first-child { display: none; }
      .workspace { grid-template-columns: 200px minmax(0, 1fr); }
    }

    @media (max-width: 680px) {
      .admin-shell { grid-template-rows: 38px auto; }
      .workspace, .collapsed { display: block; }
      .sidebar { max-height: 310px; border-right: 0; border-bottom: 1px solid var(--admin-line); }
      .collapsed .sidebar { display: none; }
      .content { padding: 24px 18px 40px; }
      .content-head { display: block; }
      .content-actions { margin-top: 16px; }
      .module-placeholder { padding: 24px 20px; }
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { transition-duration: .01ms !important; }
    }
  `;

  @property({type: String, attribute: 'menu-url'}) menuUrl = DEFAULT_MENU_URL;
  @property({type: String, attribute: 'user-info-url'}) userInfoUrl = DEFAULT_USER_INFO_URL;
  @property({type: String, attribute: 'system-id'}) systemId = '';
  @property({type: String, attribute: 'system-name'}) systemName = '';
  @property({type: String, attribute: 'user-name'}) userName = '';
  @property({type: String, attribute: 'department-name'}) departmentName = '';
  @property({type: String, attribute: 'hospital-name'}) hospitalName = '';
  @property({attribute: false}) requestParams: AdminMenuRequestParams = {};

  @state() private menuState: AdminMenuState = 'loading';
  @state() private userInfoState: AdminUserState = 'loading';
  @state() private userProfile: AdminUserProfile | null = null;
  @state() private menus: AdminMenu[] = [];
  @state() private activePath = '';
  @state() private collapsed = false;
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
    const token = this.requestParams.access_token ?? this.requestParams.token;
    return token === null || token === undefined ? '' : String(token);
  }

  private authHeaders() {
    const token = this.authToken();
    const headers: Record<string, string> = {Accept: 'application/json'};
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
  }

  private restoreUserProfile() {
    try {
      const cached = localStorage.getItem(USER_PROFILE_STORAGE_KEY);
      if (!cached) return;
      const profile = this.normalizeUserProfile(JSON.parse(cached));
      if (profile) {
        this.userProfile = profile;
        this.applyUserProfile(profile);
      }
    } catch {
      localStorage.removeItem(USER_PROFILE_STORAGE_KEY);
    }
  }

  private persistUserProfile(profile: AdminUserProfile) {
    const persisted = {
      userId: profile.userId,
      userName: profile.userName,
      empName: profile.empName,
      deptId: profile.deptId,
      deptName: profile.deptName,
      hospitalCode: profile.hospitalCode,
      hospitalRdn: profile.hospitalRdn,
      hospitalName: profile.hospitalName
    };
    try {
      localStorage.setItem(USER_PROFILE_STORAGE_KEY, JSON.stringify(persisted));
    } catch {
      // User info remains available in the current shell when storage is unavailable.
    }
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

  private extractUserProfile(payload: unknown): AdminUserProfile | null {
    if (!payload || typeof payload !== 'object') return null;
    const response = payload as Record<string, unknown>;
    return this.normalizeUserProfile(response.data ?? response.user ?? response);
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
    const requestKey = `${this.userInfoUrl || DEFAULT_USER_INFO_URL}|${this.authToken()}`;
    if (this.lastUserInfoRequestKey === requestKey && this.userInfoState !== 'error') return;
    this.lastUserInfoRequestKey = requestKey;
    this.userInfoState = 'loading';
    try {
      const response = await fetch(this.userInfoUrl || DEFAULT_USER_INFO_URL, {
        method: 'GET',
        credentials: 'include',
        headers: this.authHeaders()
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json() as {code?: number; message?: string; msg?: string; data?: unknown; user?: unknown};
      if (payload.code !== undefined && payload.code !== 200) throw new Error(payload.message || payload.msg || `接口返回 code ${payload.code}`);
      const profile = this.extractUserProfile(payload);
      if (!profile) throw new Error('用户信息接口未返回有效身份');
      this.userProfile = profile;
      this.userInfoState = 'ready';
      this.applyUserProfile(profile);
      this.persistUserProfile(profile);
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
      const response = await fetch(menuUrl, {
        method: 'GET',
        credentials: 'include',
        headers: this.authHeaders()
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json() as AdminPermissionResponse;
      if (payload.code !== undefined && payload.code !== 200) throw new Error(payload.message || `接口返回 code ${payload.code}`);
      const menus = this.extractMenus(payload).filter(menu => !this.isHidden(menu));
      if (!menus.length) throw new Error('接口返回的 menuList 为空');
      this.menus = menus;
      this.activePath = this.findFirstPath(menus);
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

  private extractMenus(payload: AdminPermissionResponse) {
    if (Array.isArray(payload.data?.menus)) return this.buildMenuTree(payload.data.menus);
    return payload.data?.menuDTO?.menuList ?? payload.data?.menuList ?? payload.menuDTO?.menuList ?? [];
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

  private countMenus(menus: AdminMenu[]): number {
    return menus.reduce((total, menu) => total + 1 + this.countMenus(this.visibleChildren(menu)), 0);
  }

  private findMenu(path: string, menus = this.menus): AdminMenu | undefined {
    for (const menu of menus) {
      if (menu.path === path) return menu;
      const match = this.findMenu(path, this.visibleChildren(menu));
      if (match) return match;
    }
    return undefined;
  }

  private menuTitle(menu?: AdminMenu) {
    return menu?.meta?.title || menu?.name || '首页';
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
    const activeMenu = this.findMenu(this.activePath);
    const activeTitle = this.menuTitle(activeMenu);
    return html`
      <main class="admin-shell ${this.collapsed ? 'collapsed' : ''}">
        ${this.authNotice ? html`<div class="auth-notice auth-notice-${this.authNotice.type}" role="${this.authNotice.type === 'error' ? 'alert' : 'status'}">${this.authNotice.message}</div>` : ''}
        <header class="topbar">
          <div class="brand"><span class="brand-mark" aria-hidden="true">EM</span><span class="brand-title">${this.systemName}</span></div>
          <div class="topbar-actions" aria-label="当前部门和登录用户">
            ${this.departmentName ? html`<span class="context-item">${this.departmentName}</span>` : ''}
            ${this.hospitalName ? html`<span class="context-item">${this.hospitalName}</span>` : ''}
            <span class="context-item">${this.userName}</span>
          </div>
        </header>
        <div class="workspace">
          <aside class="sidebar" aria-label="系统菜单">
            <div class="sidebar-head"><span class="sidebar-label">系统菜单</span></div>
            <div class="menu-wrap">
              <slot name="navigation">${this.menuState === 'loading' ? html`<div class="request-state"><sl-spinner></sl-spinner><span>正在加载权限菜单</span></div>` : this.menuState === 'error' ? html`<div class="error-state"><strong>菜单加载失败</strong><p>${this.errorMessage}</p><sl-button size="small" variant="primary" @click=${this.loadMenus}>重新请求</sl-button></div>` : html`<div class="empty-state">请由宿主提供权限菜单</div>`}</slot>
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
          <section class="content" aria-labelledby="page-title">
            <div class="content-head"><div><span class="crumb">${this.systemName} / ${activeTitle}</span><h1 id="page-title">${activeTitle}</h1><p class="content-lede">菜单标题、层级和路径来自后端权限接口；业务页面由宿主应用根据 emis-menu-selected 接管。</p></div><div class="content-actions"><sl-button variant="neutral" outline @click=${this.loadMenus}>刷新权限</sl-button></div></div>
            ${this.menuState === 'ready' ? html`<div class="module-surface"><slot name="content"><div class="module-placeholder"><strong>业务页面挂载区</strong><span class="route-code">${this.activePath || '/'}</span><p>选择左侧菜单后，Vue Router 可以在这里挂载对应页面。</p></div></slot></div>` : html`<div class="empty-state">菜单加载完成后显示业务页面挂载区</div>`}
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
