# 健康教育目录

页面入口：组件键 `health-education-catalog`，路径 `/basic-manage-education`。

页面调用：

```text
GET/POST        /api/v1/projects/{projectId}/health-education/items
GET/PUT/DELETE  /api/v1/projects/{projectId}/health-education/items/{itemId}
```

患者详情抽屉继续读取 `GET /api/v1/projects/{projectId}/patients/health-education/catalog`，只展示启用条目。维护页读取全部状态，更新和删除必须携带 `version`。`enableState` 只使用表约束中的 `0`、`1`、`3`；其中 `1` 为启用，`0` 为停用，`3` 按原值展示。接口失败时展示真实 403/409/500 错误，不生成模拟目录。
