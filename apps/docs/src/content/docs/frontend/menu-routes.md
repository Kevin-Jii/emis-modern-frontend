---
title: 前端菜单与路由
description: 五个前端应用的菜单配置入口、访问路径、Vue Router 名称、组件键和旧路由兼容关系。
---

<span class="menu-route-page-marker" aria-hidden="true"></span>

本文是前端菜单与路由的统一索引。表格中的“菜单名称”是界面显示文本，`path` 是浏览器地址，`Vue Router name` 仅指 Vue Router 路由记录的 `name` 字段；`menuKey`、`componentKey` 和旧系统 `legacyRouteName` 都不是 Vue Router `name`。

## 配置入口总表

| 应用 | 菜单配置 | 路由配置 | 配置来源 | Vue Router 策略 |
| --- | --- | --- | --- | --- |
| 急诊综合系统 | `apps/vue3-web/src/application-registry.ts` | `apps/vue3-web/src/main.ts` | 后端应用中心下发菜单，前端白名单解析组件 | 单条未命名 catch-all 路由 |
| 医生工作站 | `apps/doctor-remote/src/DoctorApp.vue` | `apps/doctor-remote/src/main.ts`、`packages/runtime-contract/src/index.ts` | 运行时契约生成本地菜单 | 单条未命名 catch-all 路由 |
| 急救中心 | `apps/first-aid-web/src/navigation.ts` | `apps/first-aid-web/src/routes.ts` | 本地静态菜单和路由 | 所有业务路由均未设置 `name` |
| 动态表单平台 | `apps/dynamic-form-web/src/DynamicFormApp.vue` | `apps/dynamic-form-web/src/main.ts` | 本地静态菜单和路由 | 所有业务路由均未设置 `name` |
| 医美运营 | `apps/aesthetic-web/src/navigation.ts` | `apps/aesthetic-web/src/routes.ts` | 本地分组菜单和命名路由 | 每个业务页面都有显式 `name` |

:::caution[不要混用名称]
`AdminMenu.name` 是中文显示名称；急诊综合系统的 `menuKey` 是后端菜单稳定标识；`componentKey` 是前端组件白名单键。只有路由记录中的 `name` 才能用于 `router.push({name: ...})`。
:::

## 医美运营

菜单分组和页面菜单维护在 `apps/aesthetic-web/src/navigation.ts`，实际路由和组件维护在 `apps/aesthetic-web/src/routes.ts`。

### 菜单分组

| 分组名称 | 分组路径 | 子菜单 |
| --- | --- | --- |
| 客户运营 | `/aesthetic/customer-operations` | 客户工作台、客户归属与管家、到店接待、咨询方案、随访队列 |
| 预约与排班 | `/aesthetic/appointment-scheduling` | 预约日历、员工排班、目录与资源 |
| 机构与门店 | `/aesthetic/organization` | 门店管理 |
| 医疗管理 | `/aesthetic/medical` | 治疗方案、治疗记录、知情同意 |
| 交易与财务 | `/aesthetic/finance` | 订单管理、收银台、日结 |
| 经营分析 | `/aesthetic/analytics` | 运营首页、经营报表 |
| 数据与配置 | `/aesthetic/configuration` | 导入中心 |

分组路径只用于菜单节点，没有对应的页面路由。

### 页面菜单和命名路由

| 菜单分组 | 菜单名称 | 浏览器路径 | Vue Router `name` | 页面组件 |
| --- | --- | --- | --- | --- |
| 经营分析 | 运营首页 | `/aesthetic/dashboard` | `AestheticDashboard` | `pages/DashboardPage.vue` |
| 客户运营 | 客户工作台 | `/aesthetic/customers` | `AestheticCustomers` | `pages/CustomerWorkspacePage.vue` |
| 客户运营 | 客户归属与管家 | `/aesthetic/customer-relations` | `AestheticCustomerRelations` | `pages/CustomerRelationsPage.vue` |
| 客户运营 | 到店接待 | `/aesthetic/receptions` | `AestheticVisitReceptions` | `pages/VisitReceptionPage.vue` |
| 预约与排班 | 预约日历 | `/aesthetic/appointments` | `AestheticAppointments` | `pages/AppointmentCalendarPage.vue` |
| 预约与排班 | 员工排班 | `/aesthetic/scheduling` | `AestheticScheduling` | `pages/SchedulingManagementPage.vue` |
| 客户运营 | 咨询方案 | `/aesthetic/consultations` | `AestheticConsultations` | `pages/ConsultationPlanPage.vue` |
| 医疗管理 | 治疗方案 | `/aesthetic/treatment-plans` | `AestheticTreatmentPlans` | `pages/TreatmentPlanPage.vue` |
| 交易与财务 | 订单管理 | `/aesthetic/orders` | `AestheticOrders` | `pages/OrderManagementPage.vue` |
| 交易与财务 | 收银台 | `/aesthetic/cashier` | `AestheticCashier` | `pages/CashierPage.vue` |
| 医疗管理 | 治疗记录 | `/aesthetic/treatments` | `AestheticTreatments` | `pages/TreatmentRecordPage.vue` |
| 医疗管理 | 知情同意 | `/aesthetic/consents` | `AestheticConsents` | `pages/ConsentManagementPage.vue` |
| 客户运营 | 随访队列 | `/aesthetic/follow-ups` | `AestheticFollowups` | `pages/FollowupQueuePage.vue` |
| 交易与财务 | 日结 | `/aesthetic/daily-close` | `AestheticDailyClose` | `pages/DailyClosePage.vue` |
| 经营分析 | 经营报表 | `/aesthetic/reports` | `AestheticReports` | `pages/BusinessReportsPage.vue` |
| 数据与配置 | 导入中心 | `/aesthetic/imports` | `AestheticImports` | `pages/ImportCenterPage.vue` |
| 预约与排班 | 目录与资源 | `/aesthetic/catalogs` | `AestheticCatalogs` | `pages/ResourceCatalogPage.vue` |
| 机构与门店 | 门店管理 | `/aesthetic/stores` | `AestheticStores` | `pages/StoreManagementPage.vue` |

`/` 和 `/aesthetic` 都重定向到 `/aesthetic/dashboard`；未匹配路径进入命名路由 `AestheticNotFound`。后端的初始应用菜单位于 `../emis-Unified-go/migrations/084_aesthetic_application.sql`，`085_reconcile_aesthetic_project_scope.sql` 将这些记录限定到 `system_id = 'aesthetic-web'` 的独立项目。独立应用实际侧边栏仍以 `navigation.ts` 为准。

## 急救中心

`apps/first-aid-web/src/navigation.ts` 只显示三个顶层菜单；`apps/first-aid-web/src/routes.ts` 还注册了中心工作台和急诊协同页面。当前所有页面路由均未设置 Vue Router `name`。

### 可见菜单

| 菜单名称 | 浏览器路径 | Vue Router `name` | 页面组件 |
| --- | --- | --- | --- |
| 中心首页 | `/first-aid/dashboard` | 未配置 | `pages/DashboardPage.vue` |
| 动态表单 | `/first-aid/dynamic-forms` | 未配置 | `pages/DynamicFormWorkspacePage.vue` |
| 迁移进度 | `/first-aid/migration` | 未配置 | `pages/MigrationStatusPage.vue` |

### 已注册但不在本地菜单中

| 页面名称 | 浏览器路径 | Vue Router `name` | 页面组件/资源 |
| --- | --- | --- | --- |
| 专病中心 | `/first-aid/centers/:centerType` | 未配置 | `PatientWorkspacePage.vue`；胸痛、卒中、创伤共用 |
| 患者流转 | `/first-aid/emergency/flows` | 未配置 | `EmergencyCoordinationPage.vue` / `patient-flows` |
| 候诊分诊 | `/first-aid/emergency/triage-queue` | 未配置 | `EmergencyCoordinationPage.vue` / `triage-queue` |
| 绿色通道 | `/first-aid/emergency/green-pathways` | 未配置 | `EmergencyCoordinationPage.vue` / `green-pathways` |
| 危急值 | `/first-aid/emergency/critical-values` | 未配置 | `EmergencyCoordinationPage.vue` / `critical-values` |
| 抢救记录 | `/first-aid/emergency/resuscitations` | 未配置 | `EmergencyCoordinationPage.vue` / `resuscitations` |
| 转归床位 | `/first-aid/emergency/dispositions` | 未配置 | `EmergencyCoordinationPage.vue` / `dispositions` |

`/` 重定向到 `/first-aid/dashboard`，兼容路径 `/first-aid/patients` 也重定向到该首页，其他未匹配路径进入 `NotFoundPage.vue`。

## 动态表单平台

| 菜单名称 | 浏览器路径 | Vue Router `name` | 菜单配置 | 路由配置 |
| --- | --- | --- | --- | --- |
| 表单设计 | `/dynamic-forms` | 未配置 | `apps/dynamic-form-web/src/DynamicFormApp.vue` | `apps/dynamic-form-web/src/main.ts` |

`/` 和所有未匹配路径都会重定向到 `/dynamic-forms`。

## 医生工作站

`apps/doctor-remote/src/DoctorApp.vue` 根据 `packages/runtime-contract/src/index.ts` 的 `doctorWorkstationPageContracts` 生成菜单。入口 Router 只有未命名 catch-all 记录，页面选择发生在组件内部，所以表中的 `legacyRouteName` 也不是 Vue Router `name`。

| 菜单名称 | 规范路径 | Vue Router `name` | `legacyRouteName` | 旧组件路径 |
| --- | --- | --- | --- | --- |
| 医嘱管理 | `/doctor/orders` | 未配置 | `menu_workstation_doctor_doctor_advice_manage` | `views/menu-workstation-doctor/doctor-advice-manage/index.vue` |
| 医嘱撤销 | `/doctor/order-revocations` | 未配置 | `menu_workstation_doctor_doctor_advice_revoke` | `views/menu-workstation-doctor/doctor-advice-revoke/index.vue` |
| 费用撤销 | `/doctor/fee-cancellations` | 未配置 | `menu_workstation_doctor_doctor_fee_cancellation` | `views/menu-workstation-doctor/doctor-fee-cancellation/index.vue` |

每个契约页面同时接受四类路径：规范路径、`/{legacyRouteName}`、`/{componentPath}` 和 `/src/{componentPath}`。

“开设医嘱”是患者上下文页面，规范路径为 `/doctor/order-entry`，兼容路径为 `/doctorAdviceTab`，`componentKey` 为 `doctor-order-entry`。它不在 `DoctorApp.vue` 生成的三个本地菜单中，由急诊综合系统的患者列表或后端应用中心进入。

## 急诊综合系统

### 菜单如何生效

`apps/vue3-web/src/main.ts` 只注册 `/:pathMatch(.*)*`，且没有 Vue Router `name`。运行时流程如下：

1. `App.vue` 调用 `GET /api/v1/projects/{projectId}/application-center`。
2. 后端返回 `applicationKey`、`defaultPath` 以及每个菜单的 `menuKey`、`title`、`path`、`componentKey`。
3. `application-registry.ts` 通过本地 `componentRegistry` 将 `componentKey` 解析为 Vue 页面。
4. 地址匹配以菜单 `path` 为准；`menuKey` 是业务路由标识，没有 Vue Router `name`。

后端表结构和初始数据从 `../emis-Unified-go/migrations/049_project_business_applications.sql` 开始，目录节点来自 `063_application_menu_directories_and_buttons.sql`。运行中的数据库允许项目管理员调整名称、顺序、目录和路径，因此下表是仓库迁移定义的基线，不代替目标环境的实时查询结果。

### 后端初始化菜单

#### 预检分诊

| 菜单名称 | `menuKey` | 浏览器路径 | `componentKey` | Vue Router `name` |
| --- | --- | --- | --- | --- |
| 预检登记 | `pre-triage-registration` | `/triage/pre-registration` | `pre-triage-registration` | 未配置 |

#### 医生工作站

| 菜单名称 | `menuKey` | 浏览器路径 | `componentKey` | 可见性 |
| --- | --- | --- | --- | --- |
| 患者列表 | `doctor-patient-directory` | `/doctor/patients` | `doctor-patient-directory` | 导航可见 |
| 医嘱管理 | `doctor-orders` | `/doctor/orders` | `doctor-workstation` | 导航可见 |
| 开设医嘱 | `doctor-order-entry` | `/doctor/order-entry` | `doctor-order-entry` | 隐藏，要求患者上下文 |
| 医嘱撤销 | `doctor-order-revocations` | `/doctor/order-revocations` | `doctor-workstation` | 导航可见 |
| 费用撤销 | `doctor-fee-cancellations` | `/doctor/fee-cancellations` | `doctor-workstation` | 导航可见 |

这些菜单的 Vue Router `name` 均未配置。初始化来源为迁移 `049`、`060` 和 `070`。

#### 护士工作站

| 菜单名称 | `menuKey` | 浏览器路径 | `componentKey` | 分组 |
| --- | --- | --- | --- | --- |
| 患者列表 | `nurse-patient-directory` | `/nurse/patients` | `nurse-patient-directory` | 患者管理 |
| 费用撤销 | `fee-cancellations` | `/nurse/fee-cancellations` | `nurse-workstation` | 执行与计费 |
| 医嘱执行记录 | `order-records` | `/nurse/order-records` | `nurse-workstation` | 执行与计费 |
| 医嘱执行 | `order-execution` | `/nurse/order-execution` | `nurse-workstation` | 执行与计费 |
| 医嘱拆分 | `order-splitting` | `/nurse/order-splitting` | `nurse-workstation` | 执行与计费 |
| 计费核对 | `billing-checks` | `/nurse/billing-checks` | `nurse-workstation` | 执行与计费 |
| 科室统计 | `department-statistics` | `/nurse/department-statistics` | `nurse-workstation` | 交班与文书 |
| 护士交班 | `shift-changes` | `/nurse/shift-changes` | `nurse-workstation` | 交班与文书 |
| 费用录入 | `cost-entry` | `/nurse/cost-entry` | `nurse-workstation` | 交班与文书 |
| 文书打印 | `document-printing` | `/nurse/document-printing` | `nurse-workstation` | 交班与文书 |
| 费用查询 | `expense-inquiries` | `/nurse/expense-inquiries` | `nurse-workstation` | 交班与文书 |
| 药品交接 | `drug-handover` | `/nurse/drug-handover` | `nurse-workstation` | 查询与统计 |
| 交接统计 | `handover-statistics` | `/nurse/handover-statistics` | `nurse-workstation` | 查询与统计 |
| 输液贴 | `infusion-labels` | `/nurse/infusion-labels` | `nurse-infusion-labels` | 查询与统计 |
| 输液配方 | `infusion-formulas` | `/nurse/infusion-formulas` | `nurse-workstation` | 查询与统计 |
| 检查查询 | `inspection-inquiries` | `/nurse/inspection-inquiries` | `nurse-workstation` | 查询与统计 |
| 长期医嘱 | `long-term-orders` | `/nurse/long-term-orders` | `nurse-workstation` | 查询与统计 |
| 护理统计 | `statistics` | `/nurse/statistics` | `nurse-workstation` | 查询与统计 |
| 护理会诊 | `consultations` | `/nurse/consultations` | `nurse-workstation` | 查询与统计 |

护理管理菜单已由迁移 `063` 合并到护士工作站。除了“护理管理”入口外，其余护理单页面要求患者上下文并默认不显示在顶层导航。

| 菜单名称 | `menuKey` | 浏览器路径 | `componentKey` |
| --- | --- | --- | --- |
| 护理管理 | `nursing-overview` | `/nursingManage` | `nursing-management` |
| 护理评估 | `nursing-assessment` | `/menu_manage_nursing_nursing_sheet_assessment` | `nursing-assessment` |
| 护理记录 | `nursing-records` | `/menu_manage_nursing_nursing_sheet_condition_condition_record_sheet` | `nursing-records` |
| 护理交接 | `nursing-handover` | `/menu_manage_nursing_nursing_sheet_handover` | `nursing-records` |
| 系统评估 | `nursing-system-assessment` | `/menu_manage_nursing_nursing_sys_assessment` | `nursing-assessment` |
| 护理单链接 | `nursing-links` | `/menu_manage_nursing_nursing_third_link` | `nursing-third-link` |
| 毒麻药品登记 | `nursing-drug-registration` | `/menu_manage_nursing_nursing_drug_registration` | `nursing-records` |

以上护士和护理菜单的 Vue Router `name` 均未配置。护士页面的规范路径和旧组件路径契约维护在 `apps/vue3-web/src/modules/menu_workstation_nurse/nurse-workstation-contract.ts`。

#### 文书管理

| 菜单名称 | `menuKey` | 浏览器路径 | `componentKey` | 可见性 |
| --- | --- | --- | --- | --- |
| 临床文书 | `document-records` | `/documents/records` | `document-platform` | 导航可见 |
| 文书模板 | `document-templates` | `/documents/templates` | `document-platform` | 导航可见 |
| 打印任务 | `document-print` | `/documents/print-jobs` | `document-platform` | 导航可见 |
| 模板设计器 | `document-template-designer` | `/documents/templates/designer` | `document-template-designer` | 隐藏 |

#### 系统设置

| 菜单名称 | `menuKey` | 浏览器路径 | `componentKey` |
| --- | --- | --- | --- |
| 应用配置 | `settings-applications` | `/application-center/config` | `application-center-config` |
| 业务字典 | `settings-dictionaries` | `/basic-manage-dictionary` | `basic-dictionary` |
| 设备维护 | `settings-devices` | `/basic-device-manage` | `basic-device` |
| 表单管理 | `settings-basic-forms` | `/basic-manage-form` | `dynamic-form-designer` |
| 文书模板 | `settings-basic-templates` | `/basic-manage-templates` | `document-platform` |
| 模板设计器 | `settings-basic-template-designer` | `/basic-manage-templates/designer` | `document-template-designer` |
| 文书打印 | `settings-basic-doc-print` | `/basic-doc-print` | `document-platform` |
| 人员维护 | `settings-personnel` | `/personnel/basic-information` | `personnel-maintenance` |
| 动态表单 | `settings-dynamic-forms` | `/system/dynamic-forms` | `dynamic-form-designer` |
| 时间轴维护 | `settings-timelines` | `/system/timelines` | `timeline-maintenance` |
| 消息通知维护 | `settings-notifications` | `/system/notifications` | `notification-maintenance` |

`docs/sql/add-personnel-shift-maintenance-menu.sql` 还提供可重复执行的补充配置：菜单名“班次维护”、`menuKey` `personnel-shift-maintenance`、路径 `/personnel/shift-maintenance`、`componentKey` `personnel-shift-maintenance`。它不是后端正式迁移文件，执行前应确认目标项目需要该菜单。

#### 评分评估和留观病区

| 应用 | 菜单名称 | `menuKey` | 浏览器路径 | `componentKey` |
| --- | --- | --- | --- | --- |
| 评分评估 | 分级评估 | `gradeforms-rating` | `/gradeforms/rating-list` | `gradeforms-rating` |
| 评分评估 | Braden 评分 | `gradeforms-braden` | `/gradeforms/braden-list` | `gradeforms-braden` |
| 评分评估 | 系统评估 | `gradeforms-sys-assess` | `/gradeforms/sys-assess` | `gradeforms-sys-assess` |
| 留观病区 | 床位卡 | `observation-room-bed-cards` | `/observation-room/bed-cards` | `observation-room` |

评分评估同时在 `plugins/gradeforms/src/manifest.ts` 声明插件路由，后端初始化来自迁移 `054`；留观病区来自迁移 `061`。

#### 急诊协同

| 菜单名称 | `menuKey` | 应用中心路径 | 急救中心对应路径 | 后端 `componentKey` |
| --- | --- | --- | --- | --- |
| 患者流转中心 | `emergency-flows` | `/emergency/flows` | `/first-aid/emergency/flows` | `emergency-patient-flow` |
| 候诊叫号与二次分诊 | `emergency-triage-queue` | `/emergency/triage-queue` | `/first-aid/emergency/triage-queue` | `emergency-triage-queue` |
| 绿色通道路径 | `emergency-green-pathways` | `/emergency/green-pathways` | `/first-aid/emergency/green-pathways` | `emergency-green-pathway` |
| 危急值闭环 | `emergency-critical-values` | `/emergency/critical-values` | `/first-aid/emergency/critical-values` | `emergency-critical-value` |
| 抢救事件与复苏记录 | `emergency-resuscitations` | `/emergency/resuscitations` | `/first-aid/emergency/resuscitations` | `emergency-resuscitation` |
| 转归与床位协同 | `emergency-dispositions` | `/emergency/dispositions` | `/first-aid/emergency/dispositions` | `emergency-disposition` |

这些后端菜单来自迁移 `074`。当前 `application-registry.ts` 没有注册表中六个 `componentKey`，而已实现页面位于独立的 `apps/first-aid-web`，且使用 `/first-aid` 前缀；在急诊综合系统中直接配置这些菜单会落入“页面不可用”。接入时必须选择增加宿主适配器，或改为指向独立应用的外部菜单，不能只改数据库路径。

### 前端组件白名单

下表是 `apps/vue3-web/src/application-registry.ts` 当前允许后端菜单使用的全部内部 `componentKey`。

| `componentKey` | 页面名称 | 前端实现 |
| --- | --- | --- |
| `application-center-config` | 应用配置 | `modules/application-center/ApplicationCenterConfigPage.vue` |
| `basic-device` | 设备维护 | `modules/menu-manage-basic/BasicDeviceManagePage.vue` |
| `basic-dictionary` | 业务字典 | `modules/menu-basic-manage/BasicManageDictionaryPage.vue` |
| `menu-data-list` | 数据列表 | `modules/menu-data-list/MenuDataListPage.vue` |
| `quota-quality` | 指标质量 | `modules/menu_quota_quality/MenuQuotaQualityPage.vue` |
| `grab-observation-room` | 抢救留观患者 | `modules/menu_grab_observation_room/GrabObservationRoomPage.vue` |
| `disease-dictionary` | 疾病字典 | `modules/knowledge-dictionary/DiseaseDictionaryPage.vue` |
| `surgery-dictionary` | 手术字典 | `modules/knowledge-dictionary/SurgeryDictionaryPage.vue` |
| `medication-manage` | 药品管理 | `modules/medication-manage/MedicationManagePage.vue` |
| `basic-manage-bed` | 床位管理 | `modules/menu-manage-basic/BasicManageBedPage.vue` |
| `knowledge-base-manage` | 知识库 | `modules/knowledge-base-manage/KnowledgeBaseManagePage.vue` |
| `health-education-catalog` | 健康教育 | `modules/health-education-catalog/HealthEducationCatalogPage.vue` |
| `emergency-patient-flow` | 患者流转中心 | `modules/emergency-coordination/EmergencyCoordinationPage.vue` |
| `emergency-triage-queue` | 候诊叫号与二次分诊 | `modules/emergency-coordination/EmergencyCoordinationPage.vue` |
| `emergency-green-pathway` | 绿色通道路径 | `modules/emergency-coordination/EmergencyCoordinationPage.vue` |
| `emergency-critical-value` | 危急值闭环 | `modules/emergency-coordination/EmergencyCoordinationPage.vue` |
| `emergency-resuscitation` | 抢救事件与复苏记录 | `modules/emergency-coordination/EmergencyCoordinationPage.vue` |
| `emergency-disposition` | 转归与床位协同 | `modules/emergency-coordination/EmergencyCoordinationPage.vue` |
| `doctor-patient-directory` | 医生患者列表 | `modules/workstation-patient-directory/DoctorPatientDirectoryPage.vue` |
| `doctor-order-entry` | 开设医嘱 | `apps/doctor-remote/src/DoctorOrderEntryPage.vue` |
| `doctor-workstation` | 医生工作站 | `apps/doctor-remote/src/DoctorWorkstationPage.vue` |
| `document-platform` | 文书平台 | `modules/document-center/DocumentPlatformPage.vue` |
| `document-template-designer` | 文书模板设计器 | `modules/document-center/DocumentTemplateDesignerPage.vue` |
| `dynamic-form-designer` | 动态表单设计器 | `modules/dynamic-form/DynamicFormWorkspacePage.vue` |
| `gradeforms-rating` | 分级评估 | `modules/gradeforms/RatingListPage.vue` |
| `gradeforms-braden` | Braden 评分 | `modules/gradeforms/BradenListPage.vue` |
| `gradeforms-sys-assess` | 系统评估 | `modules/gradeforms/SysAssessPage.vue` |
| `nurse-infusion-labels` | 输液贴 | `modules/menu_workstation_nurse/InfusionLabelsPage.vue` |
| `nurse-patient-directory` | 护士患者列表 | `modules/workstation-patient-directory/NursePatientDirectoryPage.vue` |
| `nurse-workstation` | 护士工作站 | `modules/menu_workstation_nurse/NurseWorkstationPage.vue` |
| `nursing-assessment` | 护理评估 | `modules/menu-manage-nursing/NursingAssessmentPage.vue` |
| `nursing-management` | 护理管理 | `modules/menu-manage-nursing/NursingManagementPage.vue` |
| `nursing-records` | 护理记录 | `modules/menu-manage-nursing/NursingRecordsPage.vue` |
| `nursing-third-link` | 护理单链接 | `modules/menu-manage-nursing/NursingThirdLinkPage.vue` |
| `nursing-unavailable` | 护理专科单状态页 | `modules/menu-manage-nursing/NursingUnavailablePage.vue` |
| `notification-maintenance` | 消息通知维护 | `modules/notification-maintenance/NotificationMaintenancePage.vue` |
| `timeline-maintenance` | 时间轴维护 | `modules/timeline-maintenance/TimelineMaintenancePage.vue` |
| `observation-room` | 床位卡 | `modules/menu_room_observation/ObservationRoomPage.vue` |
| `personnel-maintenance` | 人员维护 | `modules/menu-personnel-maintain/PersonnelMaintainPage.vue` |
| `personnel-schedule` | 护士排班 | `modules/menu-personnel-maintain/NurseSchedulingPage.vue` |
| `personnel-shift-maintenance` | 班次维护 | `modules/menu-personnel-maintain/PersonnelShiftMaintenancePage.vue` |
| `personnel-doctor-handover` | 医生交接 | `modules/menu-personnel-maintain/DoctorHandoverPage.vue` |
| `personnel-shift-change` | 护士交接班 | `modules/menu-personnel-maintain/NurseShiftChangePage.vue` |
| `personnel-meeting-handover` | 会议交接 | `modules/menu-personnel-maintain/PersonnelMeetingHandoverPage.vue` |
| `personnel-shift-document` | 排班文书变更 | `modules/menu-personnel-maintain/ShiftDocumentChangePage.vue` |
| `pre-triage-registration` | 预检登记 | `modules/pre-triage/PreTriageRegistrationPage.vue` |
| `register-edit` | 登记编辑 | `modules/menu_register_edit/RegisterEditPage.vue` |

`external-link` 是特殊菜单键，不在 `componentRegistry` 中。它由 `modules/application-center/external-menu.ts` 校验并生成外部 URL，随后由 `App.vue` 在进入组件渲染前处理。

### 兼容路由索引

兼容映射用于承接旧系统菜单值或历史组件路径，不应作为新菜单的首选路径。

| 模块 | 规范路径或入口 | 兼容映射文件 | 规则/主要别名 |
| --- | --- | --- | --- |
| 基础管理 | `/basic-device-manage` | `modules/menu-manage-basic/basic-management-routes.ts` | 同时接受 `basicDeviceManage`、旧 route name 和三种组件路径前缀；表单、文书模板、文书打印和健康教育别名归一到 `/basic-manage-form`、`/basic-manage-templates`、`/basic-doc-print`、`/basic-manage-education`。`documentClassification` 没有分类目录契约，`basic-manage-material` 没有物资表或物资 REST，`basic-Instrument-maintenance` 和 `basic-Instrument-nursing` 没有仪器契约，`basic-manage-project` 没有检查检验项目目录契约，宿主通过 `resolveBasicManagementCompatibility` 进入迁移状态页。仪器页不复用 `/basic-device-manage` |
| 人员维护 | `/personnel/*` | `modules/menu-personnel-maintain/personnel-maintain-routes.ts` | 每页接受规范路径、`legacyRouteName`、`/{componentPath}`、`/src/{componentPath}` |
| 护士工作站 | `/nurse/*` | `modules/menu_workstation_nurse/nurse-workstation-routes.ts` | 每页接受规范路径、旧 route name 和三种组件路径形式；另保留 `/nurse`、`/nurse/detail` |
| 护理管理 | `/nursingManage` | `modules/menu-manage-nursing/nursing-management-routes.ts` | 院区变体的病情记录、评估、毒麻登记复用已迁移页；血液、病重、压疮和专科交接单进入状态页。宿主通过 `resolveNursingCompatibility` 解析旧路径 |
| 登记编辑 | `/registration-edit/records` | `modules/menu_register_edit/register-edit-routes.ts` | 包含 `/registerEdit/edit`、`/menu_register_edit` 和旧组件路径 |
| 模拟登录 | `/imitate-login` | `modules/not_menu_imitate_login/not-menu-imitate-login-routes.ts` | 包含 `/imitateLogin` 和旧组件路径 |
| iframe 入口 | `/not-menu-iframe` | `modules/not_menu_iframe/not-menu-iframe-routes.ts` | 包含 `/not_menu_iframe` 和旧组件路径 |
| 权限提示 | `/permission` | `modules/not_menu_permission/not-menu-permission-routes.ts` | 包含短横线、下划线和旧组件路径形式 |
| 第三方登录 | `/third-login` | `modules/not_third_login/not-third-login-routes.ts` | 包含 `/thirdLogin`、`/not-third-login` 和旧组件路径 |
| 绍兴医院第三方登录 | `/third-login-for-szyyy` | `modules/third_login_for_szyyy/third-login-for-szyyy-routes.ts` | 兼容 `Syzyy`/`Szyyy` 拼写、下划线和旧组件路径 |

护理管理含大量按院区区分的历史 `.vue` 路径，唯一完整清单是 `nursing-sheet-contract.ts` 中的 `nursingLegacyComponentPaths`。`condition-record-sheet`、入院评估和系统评估的院区变体复用已迁移页；血液、病重、压疮、TMC 和专科交接/告知单没有对应 REST，进入 `NursingUnavailablePage.vue`。新增菜单不得继续复制 `index-yw.vue`、`index-yh.vue`、`index-xh.vue` 这类院区入口，应使用规范业务路径，把差异放入配置或 Schema。

:::note[兼容映射的接线状态]
上述 `*-routes.ts` 文件目前是模块内兼容清单，主 Router 仍只有 catch-all 路由。新增兼容条目后，还必须确认宿主页面或菜单解析链实际导入并使用了对应映射，不能仅以文件中存在记录判断路由已经生效。
:::

## 新增或修改菜单

1. 先确定菜单属于独立应用的本地导航，还是急诊综合系统的后端应用中心，避免同时维护两套来源。
2. 为新页面定义唯一规范 `path`；只有确实需要按名称导航时才增加稳定的 Vue Router `name`。
3. 急诊综合系统菜单先在 `application-registry.ts` 注册 `componentKey`，再通过后端迁移或应用配置页创建 `menuKey/title/path/componentKey`。
4. 需要兼容旧菜单时，把别名集中放入对应模块的 `*-routes.ts`，新菜单和新跳转始终使用规范路径。
5. 同步权限模块、导航可见性和患者上下文要求，并验证当前角色能从应用中心取得该菜单。
6. 修改本清单并执行 `pnpm --filter @emis/docs typecheck` 和 `pnpm --filter @emis/docs build`。
