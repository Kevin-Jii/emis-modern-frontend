# 登记编辑 `menu_register_edit`

模块元数据：`source_prefix=menu-register-edit`、`table_name=emis_menu_register_edit`。

## 旧版登记

旧版页面位于 `emis-Unified/src/views/menu-register-edit/index.vue`。旧版通过动态菜单进入，迁移清单中的正式路径为 `/registration-edit/records`；页面内部和患者列表跳转使用 `/registerEdit/edit`，并通过查询参数传入 `emgSeq` 与 `tabTitle`。

旧版页面权限来自认证后的菜单和按钮权限，不应在 Vue 页面中写死。菜单模块对应 `menu_register_edit`，业务权限编码为 `REGISTRATION_EDIT`；最终可见性和操作位以项目会话返回的 `data.menus`、`buttonPermissions` 为准。

## 接口契约

`register-edit-contract.ts` 保留旧版页面及其依赖的真实请求、字段和迁移目标。来源包括旧版 `menuRegisterEdit` API、预检患者/字典 API、床位 API，以及 `emis-Unified/docs/api-contracts/modules/menu-register-edit.md`。

当前 Go 服务只注册了患者只读列表和挂号表单资源，没有登记编辑所需的患者详情、预检字典、床位、`emg-info` 或转归记录 handler。契约中的 REST 路径均为 `ANALYZED/INFERRED`，不能当作已上线接口使用。

因此当前页面只展示迁移状态和可审计的契约清单：不调用 legacy `.json`，不调用推断 REST 路径，也不使用 mock 数据。待后端补齐项目隔离、`REGISTRATION_EDIT` 查询/写操作权限、审计、并发控制和 OpenAPI 契约后，再将状态页替换为真实表单页面。

共享 `route-whitelist.ts` 的 import/spread 由主会话统一整合，本模块不修改共享路由文件。
