# 知识库管理

页面入口为 `KnowledgeBaseManagePage.vue`，组件键 `knowledge-base-manage`，路径 `/knowledge-base`。

接口使用项目级知识库管理 REST：

```text
GET    /api/v1/projects/{projectId}/knowledge-base/management
POST   /api/v1/projects/{projectId}/knowledge-base/management/libraries
PUT    /api/v1/projects/{projectId}/knowledge-base/management/libraries/{knowledgeBaseId}
DELETE /api/v1/projects/{projectId}/knowledge-base/management/libraries/{knowledgeBaseId}
GET    /api/v1/projects/{projectId}/knowledge-base/management/libraries/{knowledgeBaseId}/nodes
POST   /api/v1/projects/{projectId}/knowledge-base/management/libraries/{knowledgeBaseId}/nodes
PUT    /api/v1/projects/{projectId}/knowledge-base/management/libraries/{knowledgeBaseId}/nodes/{nodeId}
DELETE /api/v1/projects/{projectId}/knowledge-base/management/libraries/{knowledgeBaseId}/nodes/{nodeId}
GET    /api/v1/projects/{projectId}/knowledge-base/management/departments/{departmentId}/permissions
PUT    /api/v1/projects/{projectId}/knowledge-base/management/departments/{departmentId}/permissions
POST   /api/v1/projects/{projectId}/knowledge-base/management/import
GET    /api/v1/projects/{projectId}/knowledge-base/management/libraries/{knowledgeBaseId}/export
```

权限资源为 `knowledge-base`。更新目录和节点必须携带 `version`。选项超过页面编辑上限时，页面只允许导出后用 Excel 维护，避免用残缺选项覆盖原数据。接口失败时展示真实错误，不生成模拟知识库。
