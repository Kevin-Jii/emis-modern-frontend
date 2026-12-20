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
POST   /api/v1/projects/{projectId}/patients/{emgSeq}/outcomes
GET    /api/v1/projects/{projectId}/room-observation/beds
DELETE /api/v1/projects/{projectId}/patients/{emgSeq}?version=
```

绿色通道、审签、转归登记和删除使用列表返回的患者 `version`。列表未返回 version 时，这四项保持不可用。删除前需要确认，成功后关闭详情抽屉并刷新列表。转归需要床位时读取留观床位 REST；床位列表失败或没有可用床时，页面改为手工填写 `bedId` 与 `bedVersion`。打印接口只登记腕带或医嘱打印任务，不直接驱动打印机。详情抽屉同时提供护理单入口，跳转到已迁移的护理评估、病情护理记录、系统评估、交接单和毒麻药品登记页面，并携带当前 `emgSeq`。权限模块为患者操作权限。接口失败时展示真实错误，不生成模拟病史、医嘱或检查结果。抢救留观患者列表、预检患者列表、留观患者列表、绿色通道患者列表和候诊超时提醒列表通过该抽屉打开详情。
