# 登记编辑 `menu_register_edit`

模块元数据：`source_prefix=menu-register-edit`、`table_name=emis_menu_register_edit`。

## 旧版登记

旧版页面位于 `emis-Unified/src/views/menu-register-edit/index.vue`。正式路径为 `/registration-edit/records`；患者列表跳转使用 `/registerEdit/edit`，并通过查询参数传入 `emgSeq` 与 `tabTitle`。

业务权限编码为 `REGISTRATION_EDIT`。页面可见性和按钮以项目会话返回的 `data.menus`、`buttonPermissions` 为准。

## 当前实现

- `RegisterEditPage.vue` 复用预检登记分区组件，按 `emgSeq` 读取真实登记详情并保存。
- `register-edit-api.ts` 调用项目级 REST：详情、字典、床位、保存、科室、转归查询/改时间/删除。
- 缺少 `emgSeq`、无权限、版本冲突或接口失败时显示真实错误，不使用 mock 数据。
- 应用中心组件键为 `register-edit`。

## 接口

- `GET /api/v1/projects/{projectId}/pre-triage/empbyempseq`
- `GET /api/v1/projects/{projectId}/pre-triage/yyfz-dictionary-info-list`
- `GET /api/v1/projects/{projectId}/rescue-observation/emis-bed-inf-by-type-code`
- `PUT /api/v1/projects/{projectId}/registrations/emg-info`
- `GET /api/v1/projects/{projectId}/registrations/base-org-depart-list-by-page`
- `GET/PUT/DELETE /api/v1/projects/{projectId}/registrations/sql-info-by-emg-seq`
