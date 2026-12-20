# 急诊协同

页面入口为 `EmergencyCoordinationPage.vue`。六个应用中心组件键共用同一工作区，按当前路径选择资源：

| 组件键 | 路径 | 资源 |
| --- | --- | --- |
| `emergency-patient-flow` | `/emergency/flows` | `patient-flows` |
| `emergency-triage-queue` | `/emergency/triage-queue` | `triage-queue` |
| `emergency-green-pathway` | `/emergency/green-pathways` | `green-pathways` |
| `emergency-critical-value` | `/emergency/critical-values` | `critical-values` |
| `emergency-resuscitation` | `/emergency/resuscitations` | `resuscitations` |
| `emergency-disposition` | `/emergency/dispositions` | `dispositions` |

接口：

```text
GET/POST /api/v1/projects/{projectId}/emergency-coordination/{resource}
PUT      /api/v1/projects/{projectId}/emergency-coordination/{resource}/{recordId}
GET/POST /api/v1/projects/{projectId}/emergency-coordination/{resource}/{recordId}/events
POST     /api/v1/projects/{projectId}/emergency-coordination/{resource}/{recordId}/transition
```

创建记录必须提供真实 `emgSeq`。更新、追加事件和状态流转必须携带 `version`。临床记录不提供物理删除。接口失败时展示真实错误，不生成模拟协同记录。LIS/PACS 危急值来源、HIS 床位同步和叫号屏仍待外部接入。
