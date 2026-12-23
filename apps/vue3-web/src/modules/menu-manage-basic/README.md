# 基础管理 `menu_manage_basic`

模块元数据：`module_code=menu_manage_basic`、`source_prefix=menu-manage-basic`、`table_name=emis_menu_manage_basic`。

旧版页面和动态路由来自 `emis-Unified/src/views/menu-manage-basic/`；旧接口调用及字段见 `emis-Unified/docs/api-contracts/modules/menu-manage-basic-*.md`。后端权限由项目菜单 `permission_code` 与按钮权限位提供，设备台账使用 `BASIC_DEVICE` 的 Query/Create/Update/Delete，租借工作台使用 `PRE_TRIAGE_LEASE`。

当前已接入：

- `basic-device-manage`：使用真实 `/api/v1/projects/{projectId}/equipment/devices` 台账 CRUD，携带 Bearer 认证、项目 ID 和 version 并发控制。
- `basic-manage-dictionary`：复用业务字典页面，调用平台字典 REST。
- `basic-manage-disease`：映射到疾病字典页面。
- `basic-manage-medical`：映射到药品管理页面，调用 `/api/v1/admin/medications`。
- `basic-manage-bed`：复用留观床位 REST 维护床位库存。
- `basic-manage-form`：复用动态表单设计器，读取真实 `/api/v1/dynamic-forms` 与项目级 `/api/v1/projects/{projectId}/dynamic-forms`。权限模块 `DYNAMIC_FORM_DESIGNER`。
- `basic-manage-templates`：复用文书平台模板维护，读取真实 `/api/v1/projects/{projectId}/document-center/templates`。权限模块 `DOCUMENT_CENTER`。
- `basic-manage-templates/designer`：复用文书模板设计器，保存、发布仍走文书中心 REST。
- `basic-doc-print`：复用文书平台打印任务视图，读取真实 `/api/v1/projects/{projectId}/document-center/render-jobs`。缺少打印服务时展示真实错误。
- `basic-manage-education`：维护健康教育目录，调用 `/api/v1/projects/{projectId}/health-education/items`。权限模块 `PATIENT`。患者详情抽屉继续读取 `/patients/health-education/catalog`。

应用中心菜单路径为 `/basic-manage-form`、`/basic-manage-templates`、`/basic-manage-templates/designer`、`/basic-doc-print`、`/basic-manage-education`。旧组件路径由 `basic-management-paths.ts` 归一到上述规范路径。

当前阻塞：

- 其余旧基础管理页面没有可验证的项目级 REST 或真实业务表契约；这些路径显示迁移状态页，不发送 inferred URL 请求，也不展示 mock 数据。
- 打印机配置、医嘱套餐、交接班模板、数据库连接等页面继续保持状态页。
- `basic-manage-material` 继续显示迁移状态页。`migrations/002_emis_routes.sql` 只登记旧组件路径，没有物资表、领域模型、`BASIC_MATERIAL` 权限或项目级 REST。`medications` 是药品主数据，`equipment_devices` 是设备台账，`base_data_*` 是动态数据列表，医嘱字段 `supplyCode`/`supplyName` 是给药途径。这些都不能当作物资契约。旧仓库 `emis-Unified` 当前不可读取，因此不假设旧 `/emis/...` 字段，也不新增推断 CRUD。宿主通过 `resolveBasicManagementCompatibility` 打开该状态页。
- `basic-Instrument-maintenance` 与 `basic-Instrument-nursing` 继续显示迁移状态页。旧路由把这两页与 `basic-device-manage` 分开登记：`menu_manage_basic` 同时有设备台账、仪器维护和仪器护理；`menu_basic_manage` 另有仪器维护。当前已迁移契约只有 `/equipment/devices`、`equipment_devices`、`equipment_loans`、`equipment_repairs`，权限是 `BASIC_DEVICE` 与 `PRE_TRIAGE_LEASE`。设备台账字段是 `deviceTypeCode`、`deviceNumber`、`orderNumber` 和 `AVAILABLE/LOANED/REPAIRING` 状态，服务租借库存，不能当作仪器维护或仪器护理。没有仪器专用表、字段、权限模块、REST 或 OpenAPI 路径。旧 Vue 仓库 `emis-Unified` 不在本机，GitHub 上 `Kevin-Jii` 可访问仓库也不包含该旧项目，因此不能从旧页面反推字段。本页不复用设备台账，不新增推断 CRUD，也不展示模拟数据。宿主通过 `resolveBasicManagementCompatibility` 打开该状态页。
- `documentClassification` 继续显示迁移状态页。旧路由把文书分类和文书模板维护登记为不同页面。文书中心 REST 只有 `/document-center/templates`、`/documents` 和 `/render-jobs`。`document_templates.template_type` 是模板属性，模板维护页按类型筛选也不是分类目录。没有分类表、分类 REST 或 OpenAPI 路径，因此不把该页接到文书模板页，也不新增推断分类 CRUD。宿主通过 `resolveBasicManagementCompatibility` 打开该状态页。
- `basic-manage-project`、`addEdit`、`addEditPosition`、`jcInspectTab`、`jyInspectTab` 继续显示迁移状态页。旧路由只登记了这些组件路径。当前后端没有检查检验项目目录表、领域模型、维护权限或目录 REST。`GET /patients/{emgSeq}/exam-results` 是患者检查检验结果；护士工作站 `inspections` 是患者记录；医生医嘱目录只包含 `SERVICE`/`TEXT`；LIS/PACS 只提供外部结果。这些都不能当作项目目录。宿主通过 `resolveBasicManagementCompatibility` 打开该状态页，不发送推断请求，也不展示模拟数据。
