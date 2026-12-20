import { request } from './http';

/** model.Project 的 JSON 形态。 */
export interface Project {
  id: number;
  code: string;
  name: string;
  description: string;
  baseUrl: string;
  enabled: boolean;
  systemId: string;
}

/**
 * GET /api/v1/projects?bound=1
 * 注意：后端 apiProjects 目前忽略 bound 参数，返回当前用户可访问的全部项目
 * （ListProjects + accessibleProjects 过滤），不像服务端工作台只列已绑定院区的项目。
 * 前端先按 enabled 过滤展示；bound 语义待后端补齐。
 */
export function fetchProjects(): Promise<Project[]> {
  return request<Project[]>('/api/v1/projects?bound=1');
}

/** model.PortalMenu 的 JSON 形态。 */
export interface PortalMenuItem {
  menuId: number;
  groupKey: string;
  groupName: string;
  menuName: string;
  path: string;
  perms: string;
  icon: string;
  orderNum: number;
  visible: string;
  status: string;
}

/** views.MenuGroup 的 JSON 形态（GET /api/v1/portal/menus 的 data）。 */
export interface PortalMenuGroup {
  groupKey: string;
  groupName: string;
  items: PortalMenuItem[];
}

/** GET /api/v1/portal/menus（已按当前用户权限过滤、分组） */
export function fetchPortalMenus(): Promise<PortalMenuGroup[]> {
  return request<PortalMenuGroup[]>('/api/v1/portal/menus');
}

/**
 * 项目跳板入口 URL，参数与服务端 portalProjectCards 保持一致：
 * baseUrl?access_token=&project_id=&systemid=&source=emis-auth
 * 目标业务前端读参后把 token 写入 sessionStorage 的 emis.auth。
 * baseUrl 不是合法绝对 URL 时返回空串，调用方禁用卡片。
 */
export function projectEntryUrl(project: Project, accessToken: string): string {
  try {
    const url = new URL(project.baseUrl);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    url.searchParams.set('access_token', accessToken);
    url.searchParams.set('project_id', String(project.id));
    url.searchParams.set('systemid', project.systemId);
    url.searchParams.set('source', 'emis-auth');
    return url.toString();
  } catch {
    return '';
  }
}
