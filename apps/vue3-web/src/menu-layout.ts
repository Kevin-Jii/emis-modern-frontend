/**
 * 菜单页面布局：后端 session/应用目录下发 layout，前端据此决定渲染形态。
 * - standard：现有侧栏布局（顶栏 + 左侧菜单 + 内容区），缺失/非法值一律按此处理。
 * - fullscreen：单页全屏（无顶栏、无左侧菜单），如预检分诊，保留悬浮返回入口。
 * - bigscreen：数据大屏全屏（无顶栏、无左侧菜单），如急诊首页大屏，保留悬浮返回/浏览器全屏入口。
 * fullscreen 与 bigscreen 均为单页路由，可直接访问/刷新，不依赖侧栏菜单状态。
 */
export type MenuLayout = 'standard' | 'fullscreen' | 'bigscreen';

export const menuLayoutOptions: Array<{key: MenuLayout; label: string}> = [
  {key: 'standard', label: '标准布局（左侧菜单）'},
  {key: 'fullscreen', label: '全屏单页（无菜单）'},
  {key: 'bigscreen', label: '数据大屏（无菜单）'}
];

/**
 * 后端尚未下发 layout（或存量菜单未配置）时的前端兜底：按组件标识识别已知的
 * 全屏/大屏页面，保证急诊首页与预检分诊在后端字段上线前后都走全屏。
 * 后端显式下发合法 layout 时以服务端为准（包括显式 standard）。
 */
const fallbackLayoutByComponentKey: Record<string, MenuLayout> = {
  'emergency-homepage': 'bigscreen',
  'pre-triage-registration': 'fullscreen'
};

export function normalizeMenuLayout(value: unknown, componentKey?: string): MenuLayout {
  if (value === 'standard' || value === 'fullscreen' || value === 'bigscreen') return value;
  if (componentKey && fallbackLayoutByComponentKey[componentKey]) {
    return fallbackLayoutByComponentKey[componentKey];
  }
  return 'standard';
}

/** 是否单页全屏渲染（无顶栏、无左侧菜单）。 */
export function isFullscreenMenuLayout(layout: MenuLayout | undefined): boolean {
  return layout === 'fullscreen' || layout === 'bigscreen';
}
