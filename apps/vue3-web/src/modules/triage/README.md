# 预检分诊页面

组件键与路径：

- `pre-triage-patients`：`/pre-triage/patients`
- `mass-casualty-events`：`/pre-triage/injury`
- `triage-timeout-rules`：`/pre-triage/grade`
- `green-way-patients`：`/pre-triage/greenway`
- `triage-timeout-reminders`：`/pre-triage/reminder`
- `equipment-lease`：`/pre-triage/equipment`

群伤事件页调用：

```text
GET/POST        /api/v1/projects/{projectId}/triage/mass-casualty-events
PUT/DELETE      /api/v1/projects/{projectId}/triage/mass-casualty-events/{eventId}
GET             /api/v1/projects/{projectId}/triage/mass-casualty-events/{eventId}/members
PATCH/DELETE    /api/v1/projects/{projectId}/triage/mass-casualty-events/{eventId}/members/{memberId}
POST            /api/v1/projects/{projectId}/triage/mass-casualty-events/{eventId}/members/emergency-registration
GET/POST        /api/v1/projects/{projectId}/triage/mass-casualty-events/{eventId}/coordinations
PUT/DELETE      /api/v1/projects/{projectId}/triage/mass-casualty-events/{eventId}/coordinations/{coordinationId}
GET             /api/v1/projects/{projectId}/triage/mass-casualty-statistics
```

人员写操作使用 `memberId` 和 `version`。急诊建档依赖 MPI/HIS，未配置时展示真实错误，不生成模拟患者。

绿色通道患者列表和候诊超时提醒列表可通过详情抽屉读取患者操作 REST，并提交绿色通道开关、审签、会诊、健康宣教和打印任务。

候诊超时提醒列表调用：

```text
GET /api/v1/projects/{projectId}/pre-triage/outtimelist
```

提醒确认没有可验证的本地持久化契约：`patients` 与 `triage_timeout_rules` 没有确认字段，后端也没有确认表或确认 REST。审签、转归和二次分诊不能当作确认。提醒页因此保持只读查询，不提供确认按钮。WebSocket 推送缺少实时消息基础设施，页面只支持手动刷新。
