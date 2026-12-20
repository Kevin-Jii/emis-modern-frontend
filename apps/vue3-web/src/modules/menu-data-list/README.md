# 数据列表 `menu_data_list`

页面入口为 `MenuDataListPage.vue`，应用中心组件键 `menu-data-list`，规范路径 `/data/list`。

页面调用项目级 REST：

```text
GET    /api/v1/projects/{projectId}/base-data/list-condition
GET    /api/v1/projects/{projectId}/base-data/list
GET    /api/v1/projects/{projectId}/base-data/data
POST   /api/v1/projects/{projectId}/base-data/data
PUT    /api/v1/projects/{projectId}/base-data/data
DELETE /api/v1/projects/{projectId}/base-data/data
POST   /api/v1/projects/{projectId}/base-data/submit-approva
```

默认 `modelCode` 为 `menu_data_list`，也可由 URL 的 `modelCode`、`model_code` 或 `code` 覆盖。权限模块为 `MENU_DATA_LIST`。模型未配置、无权限或接口失败时展示后端真实错误，不生成模拟记录。
