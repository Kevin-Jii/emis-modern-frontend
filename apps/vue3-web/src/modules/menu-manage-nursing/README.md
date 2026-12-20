# 护理管理 `menu_manage_nursing`

模块元数据：`source_prefix=menu-manage-nursing`、`table_name=emis_menu_manage_nursing`。

## 应用归属

护理管理入口、护理评估、护理记录、护理交接、系统评估、护理单链接和毒麻药品登记统一归属“护士工作站”应用。患者级护理单需要携带 `emgSeq`。护士工作站选中患者后可打开护理单；患者详情抽屉也提供同一组护理单入口。

旧版共登记 87 个组件路径。`nursing-sheet-contract.ts` 按业务而不是按院区文件名决定页面：同一业务的院区变体复用已迁移页，没有对应 REST 的专科单进入迁移状态页。宿主通过 `App.vue` 调用 `resolveNursingCompatibility`，让旧 route name 和历史组件路径真正打开对应页面。

## 继续复用已迁移页

这些路径只是同一已迁移业务的院区或入口变体：

| 业务 | 复用页面 | REST | 覆盖路径 |
| --- | --- | --- | --- |
| 护理管理入口 | `NursingManagementPage.vue` | 无列表请求 | `/nursingManage`、`index.vue` 及旧 route name |
| 入院护理评估 | `NursingAssessmentPage.vue` | `/nursing-management/admission-assessment*` | `nursing-sheet-assessment/index-In*.vue`、`index-Out*.vue` |
| 系统评估 | `NursingAssessmentPage.vue` | `/nursing-management/system-assessments` | `nursing-sys-assessment/index.vue`、`index-ey.vue` |
| 病情护理记录 | `NursingRecordsPage.vue` | `/nursing-management/condition-records` | `condition-record-sheet/index.vue` 及 `index-Basic`、`index-eryuan`、`index-jinyun`、`index-LinAn`、`index-syzyy`、`index-XinChang`、`index-xinhua`、`index-YiWu`、`index-yuhuan`、`index-yuhuan-other` |
| 交接单与告知书 | `NursingRecordsPage.vue` | `/nursing-management/handover-records` | 仅规范菜单 `/menu_manage_nursing_nursing_sheet_handover` |
| 毒麻药品登记 | `NursingRecordsPage.vue` | `/nursing-management/drug-registrations` | `nursing-drug-registration/index.vue` |

病情护理记录的院区变体继续复用已迁移列表，因为它们共用同一病情记录 REST。规范交接菜单继续复用交接列表。专科交接单、告知书和观察单不再假装成这条通用列表。

## 改为迁移状态页

下列专科单没有对应 `/nursing-management` REST，路由进入 `NursingUnavailablePage.vue`。页面展示单名、当前路径和缺失资源，不请求通用病情/交接/毒麻列表，也不写模拟数据。

- 病情专科：`add-condition-treatment`、`condition-blood-sheet`、`condition-critical-sheet`、`condition-sore-sheet`、`condition-treatment-TMC`
- 专科交接与告知：CPR、血透、儿童评估/跌倒/护理/压疮、约束、新冠、高压氧、介入、手术准备、患者转运、危重转运、交接班、护理观察、坠床跌倒、入院告知、授权/跌倒/压疮/约束告知等 `nursing-sheet-handover/*` 历史组件
- 上述专科单的 `index-ey.vue`、`index-yh.vue`、`index-yw.vue` 等院区文件同样进入该专科状态页，不进入通用列表

`nursing-third-link` 继续使用 `NursingThirdLinkPage.vue`。页面请求真实 `GET /nursing-management/external-forms`，展示后端返回的外部契约缺失结果，不生成假跳转。

## 已实现页面

- `NursingManagementPage.vue`：护理管理入口与患者上下文提示。
- `NursingRecordsPage.vue`：病情护理记录、交接单/告知书和毒麻药品登记，调用项目级护理管理 REST 查询、新增、编辑和删除。
- `NursingAssessmentPage.vue`：入院护理评估和系统评估列表，调用项目级护理管理 REST。入院评估可查看、新增、编辑、删除和打印；系统评估可新增、编辑和删除。系统评估签名仍未接入。
- `NursingUnavailablePage.vue`：无对应 REST 的专科护理单状态页。
- `NursingThirdLinkPage.vue`：外部链接真实阻塞页。页面请求真实 `GET /nursing-management/external-forms`，展示后端返回的外部契约缺失结果，不生成假跳转。

真实接口契约保存在 `nursing-api.ts`：

```text
GET    /api/v1/projects/{projectId}/nursing-management/condition-records
POST   /api/v1/projects/{projectId}/nursing-management/condition-records
PUT    /api/v1/projects/{projectId}/nursing-management/condition-records/{recordId}
DELETE /api/v1/projects/{projectId}/nursing-management/condition-records/{recordId}
GET    /api/v1/projects/{projectId}/nursing-management/handover-records
POST   /api/v1/projects/{projectId}/nursing-management/handover-records
PUT    /api/v1/projects/{projectId}/nursing-management/handover-records/{recordId}
DELETE /api/v1/projects/{projectId}/nursing-management/handover-records/{recordId}
GET    /api/v1/projects/{projectId}/nursing-management/drug-registrations
POST   /api/v1/projects/{projectId}/nursing-management/drug-registrations
PUT    /api/v1/projects/{projectId}/nursing-management/drug-registrations/{recordId}
DELETE /api/v1/projects/{projectId}/nursing-management/drug-registrations/{recordId}
GET    /api/v1/projects/{projectId}/nursing-management/admission-assessment
GET    /api/v1/projects/{projectId}/nursing-management/admission-assessments
POST   /api/v1/projects/{projectId}/nursing-management/admission-assessments
PUT    /api/v1/projects/{projectId}/nursing-management/admission-assessments/{recordId}
DELETE /api/v1/projects/{projectId}/nursing-management/admission-assessments/{recordId}
GET    /api/v1/projects/{projectId}/nursing-management/system-assessments
POST   /api/v1/projects/{projectId}/nursing-management/system-assessments
PUT    /api/v1/projects/{projectId}/nursing-management/system-assessments/{recordId}
DELETE /api/v1/projects/{projectId}/nursing-management/system-assessments/{recordId}
GET    /api/v1/projects/{projectId}/nursing-management/external-forms
```

页面缺少 `emgSeq` 时不发送护理列表请求。接口失败时展示真实错误，不回退旧 `.json` 入口，也不生成模拟护理记录。
