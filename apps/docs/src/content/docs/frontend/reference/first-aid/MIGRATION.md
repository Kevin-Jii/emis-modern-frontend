---
title: "first-aid-web 迁移方案"
description: "从 modern-monorepo 根目录同步的前端专题文档。"
---

<!-- 此文件由 scripts/sync-backend-docs.mjs 同步，请修改原始文档。 -->
# first-aid-web 迁移方案

## 1. 迁移范围

- 旧项目：`/Volumes/Application projects/project/emergency-vue`
- 新应用：`apps/first-aid-web`
- 共享表单应用：`apps/dynamic-form-web`
- 正式后端：`/Volumes/Application projects/project/emis-Unified-go`
- 旧前端基线：Vue 2、Vue Router 3、Vuex 3、Element UI 2、Vue CLI 3
- 新前端基线：Vue 3、Vue Router 4、Element Plus、Vite、Turborepo

本次已建立独立应用入口、统一认证接续、项目上下文、工作台、患者域入口、迁移状态页、共享动态表单包、远程表单仓储以及 Go REST 基础接口。旧页面不做源码级复制，按业务域重新实现。

## 2. 旧系统盘点

| 项目 | 数量 | 说明 |
| --- | ---: | --- |
| Vue 页面 | 138 | 包含胸痛、卒中、创伤、基础配置、模板、质控和隐藏入口 |
| API 调用声明 | 230 | 旧 `/firstaid/*.json`、`/report/*`、`/df/*`、`/emis/*` 等 |
| 图片与 SVG | 124 | 已复制到 `apps/first-aid-web/public/legacy` |
| 传统动态表单页面 | 3 | `menu-data-list/drawer` 下新增、查看和打印 |

主要页面分布：

| 旧业务域 | 页面数 | 新边界 | 当前状态 |
| --- | ---: | --- | --- |
| `first-aid-chest` | 74 | 患者列表、病历表单、时间轴、随访、预后、上传 | 患者主资源与就诊操作时间轴已落地；随访、预后、上传仍阻塞 |
| `first-aid-basics` | 34 | 科室、人员、规则、标签、接口、消息、字段与时间配置 | `MIGRATING` |
| `menu-patients-infoform` | 21 | 胸痛、卒中、创伤专病表单 | `MIGRATING` |
| `first-aid-template` | 4 | 模板目录、模板设计和明细 | 动态表单基础已就绪 |
| `menu-quality-control`、`dynamicEcharts` | 7 | 指标定义、图表和统计查询 | `WAITING_BACKEND` |
| 首页与入口页 | 7 | 工作台、SSO 中转、iframe 和打印 | 框架已就绪 |

## 3. 新应用边界

```text
apps/first-aid-web
  src/api                 # first-aid REST 客户端
  src/pages               # 新业务页面
  public/legacy           # 仅保存旧图片和 SVG

packages/dynamic-form-vue
  src/core.ts             # 无 DOM 的类型、规范化、Schema 与仓储接口
  src/designer            # Vue 3 设计器、预览器和记录展示

emis-Unified-go
  internal/httpapi/first_aid.go
  internal/httpapi/first_aid_patient.go
  internal/store/first_aid.go
  internal/store/first_aid_patient.go
  internal/model/first_aid.go
  internal/model/first_aid_patient.go
  migrations/075_first_aid_web.sql
  migrations/082_first_aid_patient_workflow.sql
```

禁止从 `first-aid-web` 导入 `emergency-vue/src`，也禁止从一个 `apps/*` 直接导入另一个 `apps/*/src`。跨应用复用必须进入 `packages/`、`plugins/` 或 REST 契约。

## 4. 分阶段迁移顺序

### 阶段 A：基础框架（已完成）

- 新应用独立构建、端口 `8711`、统一 `/api` 代理。
- 急救中心以 `first-aid-web` 身份作为独立项目出现在统一身份门户，不挂靠急诊综合系统项目。
- 项目入口首先展示胸痛中心、卒中中心、创伤中心，兼容旧系统 `jiJiuType=1/2/3` 业务上下文。
- 读取 `access_token`、`project_id`，Token 从地址栏移除并保存在当前标签页会话。
- 复用 `AdminShell`、统一用户信息与项目上下文。
- 动态表单从 `vue3-web` 私有模块提升为 workspace 包，并建立端口 `8712` 的独立 `dynamic-form-web` 项目。
- 动态表单定义和记录接入正式 Go 数据库。

### 阶段 B：患者主线

1. 胸痛、卒中、创伤统一为一个患者主资源，专病差异使用 `centerType` 和表单 Schema。
2. 先迁移患者列表、患者详情、保存和状态流转，再迁移时间轴、随访、预后和上传。
3. 原 `emgSeq` 作为 legacy encounter key 保留，但新资源使用服务端生成的稳定 ID。
4. HIS、LIS、PACS、腕带和上传接口必须通过后端 Adapter，浏览器不直连院内系统。

当前进度：患者列表、患者详情、新增、编辑、统一就诊状态流转、就诊操作时间轴读取、事件审计、项目权限、数据范围和乐观锁已实现。时间轴读取 `GET /first-aid/encounters/{encounterId}/events`，只返回 `first_aid_encounter_events` 中的真实事件。随访、预后、附件和院内 Adapter 仍无本地表或 REST 契约，保持阻塞。

### 阶段 C：配置与模板

1. 字段、标签、章节、Tab、规则、消息模板拆成独立项目级资源。
2. 旧模板模型转换为 `DynamicFormDefinition`，禁止继续保存可执行 JavaScript。
3. 表单定义发布后才能创建临床记录；已发布版本不可被原地覆盖。

### 阶段 D：质控与报表

1. 先确认指标口径、数据源和时间字段，再实现统计接口。
2. 旧报表中的 SQL、数据源字符串和任意查询条件不得直接迁入浏览器或配置表执行。
3. 指标使用后端白名单规则或明确查询实现，导出由后端生成。

## 5. 页面迁移规则

- Vue 2 Options API 页面改为 Vue 3 Composition API，不做兼容层包裹。
- 急救业务页面调用 `/api/v1/projects/{projectId}/first-aid/*`；动态表单调用通用 `/api/v1/projects/{projectId}/dynamic-*` 接口。
- 列表必须处理 loading、空数据、401、403、409、5xx 和重复提交。
- 写操作携带 `version`，409 后重新查询，不覆盖服务端数据。
- 静态资源从 `/legacy/...` 引用；确认仍被使用后再移动到正式业务目录。
- 旧免密接口不在前端恢复，统一由身份平台或服务端短期跳转凭证处理。

## 6. 动态表单迁移

旧 `ng-form-build` 的模板需转换为 `DynamicFormDefinition`：

| 旧概念 | 新概念 |
| --- | --- |
| modelCode/mainTable | `form.code` + 服务端 form ID |
| model fields | `fields[]` |
| 字典字段 | `optionSource.type=dictionary` |
| 表单新增/编辑 | `DynamicFormPreview` + records REST |
| 模板设计 | `DynamicFormDesignerPage` |
| 打印 | `DynamicFormRecordTable` 或后端 PDF 模板 |

旧模板转换必须逐模板校验字段编码、默认值、必填、显示条件、字典、表格明细和权限。不能只保证 JSON 可以导入。

## 7. 验收条件

- 每个旧菜单有明确的新路由、后端资源和迁移状态。
- 每个写接口有项目隔离、业务权限、版本控制和审计。
- 不再调用旧 `.json` 接口后，才可将模块标记为 `FRONTEND_MIGRATED`。
- 真实数据库、外部系统和院区配置联调通过后，才可标记为 `VERIFIED`。

