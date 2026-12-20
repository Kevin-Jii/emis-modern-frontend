# 护理管理 `menu_manage_nursing`

模块元数据：`source_prefix=menu-manage-nursing`、`table_name=emis_menu_manage_nursing`。

## 应用归属

护理管理入口、护理评估、护理记录、护理交接、系统评估、护理单链接和毒麻药品登记统一归属“护士工作站”应用。患者级护理单需要携带 `emgSeq`。护士工作站选中患者后可打开护理单；患者详情抽屉也提供同一组护理单入口。

已实现：

- `NursingManagementPage.vue`：护理管理入口与患者上下文提示。
- `NursingRecordsPage.vue`：病情护理记录、交接单/告知书和毒麻药品登记，调用项目级护理管理 REST 查询、新增、编辑和删除。
- `NursingAssessmentPage.vue`：入院护理评估和系统评估列表，调用项目级护理管理 REST。入院评估可查看、新增、编辑、删除和打印；系统评估可新增、编辑和删除。系统评估签名仍未接入。
- `NursingThirdLinkPage.vue`：旧版外链没有可验证的固定目标，明确显示阻塞状态，不生成外部跳转。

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
```

页面缺少 `emgSeq` 时不发送护理请求。接口失败时展示真实错误，不回退旧 `.json` 入口，也不生成模拟护理记录。
