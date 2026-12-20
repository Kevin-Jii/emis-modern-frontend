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
```

权限模块为患者操作权限。接口失败时展示真实错误，不生成模拟病史、医嘱或检查结果。抢救留观患者列表、预检患者列表、留观患者列表、绿色通道患者列表和候诊超时提醒列表通过该抽屉打开详情。
