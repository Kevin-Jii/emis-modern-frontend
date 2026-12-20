# 疾病字典与手术字典

页面入口：

- `DiseaseDictionaryPage.vue`：组件键 `disease-dictionary`，路径 `/disease-dictionary`
- `SurgeryDictionaryPage.vue`：组件键 `surgery-dictionary`，路径 `/surgery-dictionary`

两个页面共用 `KnowledgeDictionaryPage.vue`，分别调用：

```text
GET/POST        /api/v1/projects/{projectId}/disease-dictionary
GET/PUT/DELETE  /api/v1/projects/{projectId}/disease-dictionary/{entryId}
POST            /api/v1/projects/{projectId}/disease-dictionary/import
GET             /api/v1/projects/{projectId}/disease-dictionary/export
GET/POST        /api/v1/projects/{projectId}/surgery-dictionary
GET/PUT/DELETE  /api/v1/projects/{projectId}/surgery-dictionary/{entryId}
POST            /api/v1/projects/{projectId}/surgery-dictionary/import
GET             /api/v1/projects/{projectId}/surgery-dictionary/export
```

更新必须携带 `version`。权限由后端 `knowledge-base` 资源校验。接口失败时展示真实错误，不生成模拟编码。
