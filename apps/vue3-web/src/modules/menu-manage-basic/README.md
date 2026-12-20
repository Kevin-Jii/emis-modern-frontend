# 基础管理 `menu_manage_basic`

模块元数据：`module_code=menu_manage_basic`、`source_prefix=menu-manage-basic`、`table_name=emis_menu_manage_basic`。

旧版页面和动态路由来自 `emis-Unified/src/views/menu-manage-basic/`；旧接口调用及字段见 `emis-Unified/docs/api-contracts/modules/menu-manage-basic-*.md`。后端权限由项目菜单 `permission_code` 与按钮权限位提供，设备台账使用 `BASIC_DEVICE` 的 Query/Create/Update/Delete，租借工作台使用 `PRE_TRIAGE_LEASE`。

当前已接入：

- `basic-device-manage`：使用真实 `/api/v1/projects/{projectId}/equipment/devices` 台账 CRUD，携带 Bearer 认证、项目 ID 和 version 并发控制。
- `basic-manage-dictionary`：复用业务字典页面，调用平台字典 REST。
- `basic-manage-disease`：映射到疾病字典页面。
- `basic-manage-medical`：映射到药品管理页面，调用 `/api/v1/admin/medications`。
- `basic-manage-bed`：复用留观床位 REST 维护床位库存。

当前阻塞：

- 其余旧基础管理页面的专用 `/basic-management/*` 资源在 Go 服务路由中尚未注册；这些路径显示迁移状态页，不发送 inferred URL 请求，也不展示 mock 数据。
