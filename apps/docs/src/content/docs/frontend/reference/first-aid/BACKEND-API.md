---
title: "first-aid-web 后端接口"
description: "从 modern-monorepo 根目录同步的前端专题文档。"
---

<!-- 此文件由 scripts/sync-backend-docs.mjs 同步，请修改原始文档。 -->
# first-aid-web 后端接口

正式实现位于 `emis-Unified-go`。急救启动接口使用：

```text
/api/v1/projects/{projectId}/first-aid
```

动态表单是独立项目能力，急诊与急救都使用通用前缀：

```text
/api/v1/projects/{projectId}/dynamic-forms
/api/v1/projects/{projectId}/dynamic-form-records
```

所有接口要求 Bearer Token、项目访问权和对应业务权限。成功响应为 `{code: 200, message: "success", data: ...}`；失败同时使用 HTTP 状态码和 `errorCode`。

## 权限模块

| 模块 | 用途 |
| --- | --- |
| `FIRST_AID_APP` | 启动工作台和读取迁移能力 |
| `FIRST_AID_PATIENT` | 胸痛、卒中、创伤患者与就诊资源 |
| `DYNAMIC_FORM_DESIGNER` | 动态表单定义 CRUD |
| `DYNAMIC_FORM_RECORD` | 动态表单业务记录 CRUD |

Query/Create/Update/Delete 分别使用标准权限位。数据库迁移只给项目管理员授予初始权限，其他角色需显式授权。

## 已实现接口

| 方法 | 路径 | 权限 |
| --- | --- | --- |
| GET | `/first-aid/bootstrap` | `FIRST_AID_APP:Query` |
| GET/POST | `/first-aid/patients` | `FIRST_AID_PATIENT:Query/Create` |
| GET/PUT | `/first-aid/patients/{patientId}` | `FIRST_AID_PATIENT:Query/Update` |
| GET/POST | `/first-aid/patients/{patientId}/encounters` | `FIRST_AID_PATIENT:Query/Create` |
| POST | `/first-aid/encounters/{encounterId}/transitions` | `FIRST_AID_PATIENT:Update` |
| GET | `/first-aid/encounters/{encounterId}/events` | `FIRST_AID_PATIENT:Query` |
| GET | `/dynamic-forms` | `DYNAMIC_FORM_DESIGNER:Query` |
| PUT | `/dynamic-forms/{formId}` | 新增使用 Create，更新使用 Update |
| DELETE | `/dynamic-forms/{formId}?version=` | Delete |
| GET | `/dynamic-form-records` | `DYNAMIC_FORM_RECORD:Query` |
| POST | `/dynamic-form-records` | Create |
| GET | `/dynamic-form-records/{recordId}` | Query |
| PUT | `/dynamic-form-records/{recordId}` | Update |
| DELETE | `/dynamic-form-records/{recordId}?version=` | Delete |

### 急诊协同优先模块

统一前缀：

```text
/api/v1/projects/{projectId}/emergency-coordination
```

已落地的资源为 `patient-flows`、`triage-queue`、`green-pathways`、`critical-values`、`resuscitations` 和 `dispositions`。每个资源提供列表、新建、详情、更新、事件时间轴和状态流转接口；列表响应同时返回当前用户的 `canQuery`、`canCreate`、`canUpdate` 权限。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/summary` | 六个模块的状态和超时汇总 |
| GET/POST | `/{resource}` | 分页查询或创建记录 |
| GET/PUT | `/{resource}/{recordId}` | 查询或更新记录 |
| GET/POST | `/{resource}/{recordId}/events` | 查询或追加事件 |
| POST | `/{resource}/{recordId}/transition` | 按模块状态机执行流转 |

更新、追加事件和状态流转均要求携带最新 `version`。并发版本冲突返回 HTTP 409，前端必须重新查询后再操作。

动态表单定义限制为 2 MiB，`code` 在项目内唯一。状态只能为 `draft`、`published`、`archived`。保存响应返回 `storageVersion`，更新和删除必须携带最近版本。

急诊、急救和动态表单平台调用同一套接口与 Vue 组件，但必须使用自己的 `projectId`。这保证能力共享而数据不串项目；需要跨项目发布模板时必须另建显式发布/安装流程，不能绕过项目隔离。

动态表单记录必须关联当前项目内的已发布表单。`subjectType + subjectId` 表示记录归属，例如：

```json
{
  "formId": "form_chest_assessment",
  "subjectType": "ENCOUNTER",
  "subjectId": "10001823",
  "values": {"onsetTime": "2026-07-28T09:30:00+08:00"},
  "status": "DRAFT"
}
```

记录状态为 `DRAFT`、`FINAL` 或 `VOID`。更新请求只允许修改 `values`、`status` 和 `version`，不能切换表单或业务对象。

## 主要错误码

| HTTP | errorCode | 含义 |
| ---: | --- | --- |
| 400 | `VALIDATION_ERROR` | ID、编码、状态、分页或 JSON 不合法 |
| 401 | `AUTHENTICATION_REQUIRED` | Token 缺失或失效 |
| 403 | `PROJECT_ACCESS_DENIED` | 无项目访问权 |
| 403 | `PERMISSION_DENIED` | 缺少对应权限位 |
| 404 | `NOT_FOUND` | 表单或记录不存在 |
| 409 | `VERSION_CONFLICT` | 乐观锁版本过期 |
| 409 | `FORM_CODE_CONFLICT` | 项目内表单编码重复 |

## 患者域

患者主资源与就诊资源已落地。患者列表按 `centerType=chest-pain|stroke|trauma` 隔离专病视图，支持关键字、状态、到院时间和分页查询。新增患者会同时创建首个就诊；更新同时携带 `patientVersion` 与 `encounterVersion`，任一版本过期都返回 HTTP 409。

统一就诊状态机为：

```text
REGISTERED -> IN_TREATMENT -> COMPLETED -> ARCHIVED
REGISTERED ----------------> COMPLETED
COMPLETED -----------------> IN_TREATMENT
```

原 `emgSeq` 以可空的 `legacyEmgSeq` 保留，新患者和就诊均使用服务端生成的稳定 ID。状态流转写入 `first_aid_encounter_events`，列表、详情和写操作同时执行项目隔离、业务权限、部门/本人数据范围、乐观锁与审计。

就诊时间轴通过 `GET /first-aid/encounters/{encounterId}/events` 读取既有事件行，字段为 `eventId`、`encounterId`、`eventType`、`fromStatus`、`toStatus`、`note`、`actorId`、`actorName`、`occurredAt`、`createdAt`。无事件时返回空数组。患者详情仍附带事件列表，工作区时间轴以该专用读取接口为准。

以下资源仍待后续迁移，前端不得提前调用或模拟成功。仓库中没有对应的急救随访、预后、附件或质控指标表：

```text
GET/POST   /encounters/{encounterId}/follow-ups
GET/POST   /encounters/{encounterId}/attachments
GET        /quality-indicators
POST       /quality-indicators/evaluate
```

MPI/HIS 查询、LIS/PACS、腕带和上传仍需通过后端 Adapter 接入，浏览器不直连院内系统。

