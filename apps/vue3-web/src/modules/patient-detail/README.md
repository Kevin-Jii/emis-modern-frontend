# 患者详情

`PatientDetailDrawer.vue` 按就诊序号读取患者操作 REST：

```text
GET /api/v1/projects/{projectId}/patients/{emgSeq}/history
GET /api/v1/projects/{projectId}/patients/{emgSeq}/orders
GET /api/v1/projects/{projectId}/patients/{emgSeq}/temperature
GET /api/v1/projects/{projectId}/patients/{emgSeq}/exam-results
GET /api/v1/projects/{projectId}/patients/{emgSeq}/outcomes
GET /api/v1/projects/{projectId}/patients/{emgSeq}/consultations
GET /api/v1/projects/{projectId}/patients/{emgSeq}/health-education
GET /api/v1/projects/{projectId}/patients/health-education/catalog
```

详情抽屉同时接入已有写接口：

```text
PUT    /api/v1/projects/{projectId}/patients/{emgSeq}/green-channel
PUT    /api/v1/projects/{projectId}/patients/{emgSeq}/signature
POST   /api/v1/projects/{projectId}/patients/{emgSeq}/health-education
DELETE /api/v1/projects/{projectId}/patients/{emgSeq}/health-education/{educationId}
POST   /api/v1/projects/{projectId}/patients/{emgSeq}/consultations
POST   /api/v1/projects/{projectId}/patients/{emgSeq}/print-jobs
```

绿色通道和审签使用列表返回的患者 `version`。列表未返回 version 时，这两项保持不可用。打印接口只登记腕带或医嘱打印任务，不直接驱动打印机。权限模块为患者操作权限。接口失败时展示真实错误，不生成模拟病史、医嘱或检查结果。抢救留观患者列表、预检患者列表、留观患者列表、绿色通道患者列表和候诊超时提醒列表通过该抽屉打开详情。
