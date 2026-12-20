# 留观病区

- `source_prefix`: `menu-room-observation`
- `table_name`: `emis_menu_room_observation`
- 旧版业务入口：`observation-patient-card`、`observation-patient-list`、`observation-patient-wait`
- Vue 入口：`ObservationRoomPage.vue`
- 专属 API：`observation-room-api.ts`

页面保留旧版的床位卡、留观患者和待分配患者工作区。患者、床位库存和床位调配统一使用项目级 REST 接口：

```text
GET    /api/v1/projects/{projectId}/room-observation/patients
GET    /api/v1/projects/{projectId}/room-observation/waiting-patients
GET    /api/v1/projects/{projectId}/room-observation/beds
POST   /api/v1/projects/{projectId}/room-observation/beds
PUT    /api/v1/projects/{projectId}/room-observation/beds/{bedId}
DELETE /api/v1/projects/{projectId}/room-observation/beds/{bedId}
PUT    /api/v1/projects/{projectId}/room-observation/beds/{bedId}/assignment
DELETE /api/v1/projects/{projectId}/room-observation/beds/{bedId}/assignment
```

患者查询同时校验 `MENU_ROOM_OBSERVATION` 和 `PATIENT` 查询权限，并按用户数据范围过滤。留观患者和待分配患者列表可通过详情抽屉读取患者操作 REST。床位新增、编辑、删除、换床和清床由后端执行权限校验、version 乐观锁和事务审计。空库存返回空列表，由有权用户通过页面录入真实床位，不生成 mock 床号。

应用中心使用符号组件键 `observation-room` 解析到 `ObservationRoomPage`。Go 后端迁移 `061_room_observation_application.sql` 注册“留观病区”应用和“床位卡”菜单，路由为 `/observation-room/bed-cards`，权限模块为 `MENU_ROOM_OBSERVATION`。留观患者和待分配患者继续作为页内工作区，不重复生成顶部菜单。
