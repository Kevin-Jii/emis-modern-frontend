# 人员维护 `menu_personnel_maintain`

模块元数据：`source_prefix=menu-personnel-maintain`、`table_name=emis_menu_personnel_maintain`。

## 旧版登记

旧版页面位于 `emis-Unified/src/views/menu-personnel-maintain/`，正式导航路径来自 `emis-Unified/sql/emis_navigation_menus.sql`：

- `/personnel/basic-information`：人员基本信息，`PERSONNEL_BASIC_INFO`
- `/personnel/doctor-handover`：医生交接，`PERSONNEL_DOCTOR_HANDOVER`
- `/personnel/incidents`：不良事件，`PERSONNEL_INCIDENT`
- `/personnel/meeting-handover`：会议交接，`PERSONNEL_MEETING_HANDOVER`
- `/personnel/schedules`：排班管理，`PERSONNEL_SCHEDULE`
- `/personnel/shift-changes`：换班申请，`PERSONNEL_SHIFT_CHANGE`
- `/personnel/shift-document-changes`：排班文书变更，`PERSONNEL_SHIFT_DOCUMENT_CHANGE`
- `/personnel/shift-maintenance`：班次维护，`PERSONNEL_SHIFT_MAINTENANCE`
- `/personnel/standards`：人员标准，`PERSONNEL_STANDARD`

接口和旧调用字段的逐项登记保存在 `personnel-maintain-contract.ts`，来源为旧版 `legacy-api-inventory.json` 及对应 API 文件。页面权限不在前端写死，运行时应读取项目会话的 `data.menus` 与 `buttonPermissions`。

## 当前状态

Go 后端 `docs/backend-migration-status.md` 将人员维护标记为 `ANALYZED`：平台用户、角色和部门已存在，但排班、交接和人员维护业务资源尚未迁移；服务路由中也没有 `/api/v1/projects/{projectId}/personnel/*` handler。

因此当前 Vue 3 模块只登记真实旧契约并显示迁移状态页，不发送根据旧接口推断出的 URL，不调用 legacy `.json` 接口，也不展示 mock 业务数据。待后端补齐 REST、OpenAPI、项目隔离、操作权限位和审计后，再按同一契约清单逐页切换为真实页面。

`personnel-maintain-routes.ts` 已提供九个正式路径、旧动态路由名和旧组件路径的显式映射。共享 `route-whitelist.ts` 的 import/spread 由主会话统一整合，本模块不修改共享路由文件。
