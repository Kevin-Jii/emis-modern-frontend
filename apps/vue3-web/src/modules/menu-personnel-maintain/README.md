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

- `/personnel/basic-information` 已接入项目级组织人员查询、分配、编辑和移除接口。
- `/personnel/schedules` 已实现护士周排班页面，调用 `GET /api/v1/projects/{projectId}/personnel/pai-ban-by-date` 与 `PUT /api/v1/projects/{projectId}/personnel/update-pai-ban-by-date`。页面支持周切换、筛选、单人编辑、批量填班、复制上周、并发冲突提示和未保存保护。
- `/personnel/shift-maintenance` 已接入班次维护 REST。
- `/personnel/doctor-handover`、`/personnel/shift-changes`、`/personnel/shift-document-changes` 已接入交接班列表、详情、保存、删除；医生交接另接确认接班。
- `/personnel/meeting-handover` 已接入晨会列表、保存和删除。
- HIS 导入接口未配置时显示真实错误。
- `/personnel/incidents` 与 `/personnel/standards` 继续显示专用迁移阻塞页。审查 `migrations`、`internal/personnelapi`、`internal/personnelstore`、`internal/model` 和 OpenAPI 后，确认没有不良事件或人员标准的本地表、领域模型、权限常量和 REST。`apiModules` 为空，旧接口清单也没有这两页的请求包装。现有人员档案、质量指标、群伤事件和业务字典都不能当作这两页的数据契约，因此不发明 CRUD，不写 mock 医疗数据。

`PersonnelMaintainPage.vue` 根据正式路径、旧动态路由名和旧组件路径分发已迁移页面、不良事件/人员标准阻塞页或通用迁移状态页。`personnel-maintain-routes.ts` 同步提供九个页面的显式组件映射。

排班页面只消费后端返回的人员、班次字典、排班记录、权限和版本。后端资源未注册、无权限或发生版本冲突时，页面显示真实错误并停止写操作。
