# 权限中转模块

模块元数据：`source_prefix=not-menu-permission`，`table_name=emis_not_menu_permission`。

旧版 `emis-Unified/src/views/not-menu-permission/index.vue` 是隐藏的 `/permission` 中转页。它只把平台 query 参数写入前端状态，读取用户角色、签名和动态菜单，然后跳转首页；旧版没有页面数据、表单或可验证的业务 REST 契约。

现代页面因此只调用真实能力探针：

- `GET /api/v1/modules/not-menu-permission`
- 需要有效 Bearer 登录；不额外要求业务菜单权限，因为旧版中转页本身没有业务操作权限。
- 当前 Go 服务返回 `501 MODULE_UNAVAILABLE` 和模块元数据，不返回模拟菜单、角色或权限数据。
- `401`、`403`、其他 HTTP 错误、空响应和加载状态均在页面中单独呈现。

后端 `migrations/002_emis_routes.sql` 已登记该模块和 `/permission` 静态路由元数据；没有可验证的字段或业务资源契约，所以本次不新增 `emis_not_menu_permission` 业务表迁移。

`not-menu-permission-routes.ts` 保留 `/permission`、旧动态组件路径和模块别名的映射。共享 `main.ts`、`route-whitelist.ts` 由主会话整合，本模块不修改它们。后续若要恢复跳转，必须先提供平台菜单/角色/签名的正式 REST 契约、权限边界和审计要求；在此之前 `501` 是有意保留的阻塞边界。
