# 药品管理

页面入口为 `MedicationManagePage.vue`，组件键 `medication-manage`，路径 `/medications`。

接口使用平台管理资源：

```text
GET    /api/v1/admin/medications?projectId={projectId}
POST   /api/v1/admin/medications
PUT    /api/v1/admin/medications/{medicationId}
DELETE /api/v1/admin/medications/{medicationId}
```

权限资源为 `medications`。接口失败时展示真实错误，不生成模拟药品。
