# not_menu_iframe

模块元数据：`module_code=not_menu_iframe`、`source_prefix=not-menu-iframe`、`table_name=emis_not_menu_iframe`。

旧版页面是 `emis-Unified/src/views/not-menu-iframe/index.vue`，只读取动态菜单路由 `meta.thirdUrl` 并设置 iframe 的 `src`。旧版没有该页面自己的数据接口；第三方地址由 `componentPath` 中的 `[?]` 后缀携带。当前 Go 服务没有可验证的独立目标地址契约，因此后端提供受项目权限保护的 `GET /api/v1/projects/{projectId}/not-menu-iframe` 边界，权限通过后返回 `501 NOT_IMPLEMENTED`，不猜测、代理或展示第三方地址。

前端已接入真实 API 适配和 loading、empty、unavailable、permission、error 状态。只有后端未来返回经过明确契约验证的 `targetUrl`，页面才会加载 iframe；当前不会显示 mock 数据。

权限：项目业务模块 `NOT_MENU_IFRAME` 的 Query 位，权限码形如 `{projectId}:NOT_MENU_IFRAME:0001`。旧版动态菜单与第三方 URL 的字段拆分、来源校验、允许协议/域名和 iframe 安全策略仍是阻塞项。
