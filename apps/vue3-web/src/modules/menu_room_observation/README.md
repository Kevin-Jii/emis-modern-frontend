# 留观病区

- `source_prefix`: `menu-room-observation`
- `table_name`: `emis_menu_room_observation`
- 旧版业务入口：`observation-patient-card`、`observation-patient-list`、`observation-patient-wait`
- Vue 入口：`ObservationRoomPage.vue`
- 专属 API：`observation-room-api.ts`

页面保留旧版的床位卡、留观患者和待分配患者工作区。患者查询使用 Go 已保留的真实兼容接口：

```text
POST /emis/emg/pageLgLqPatient.json
```

患者查询权限由 Go 服务端的项目级 `PATIENT` 查询权限和患者数据范围控制，页面不在客户端推断权限或注入数据。床位页面沿用旧版真实路径：

```text
POST /emis/bed/getEmidBedEmgInfo.json
POST /emis/emg/getWaitBedList.json
POST /emis/bed/changeEmgBed.json
POST /emis/bed/updateBedEmgSeqIsNull.json
```

以上床位接口当前在 `emis-Unified-go` 的迁移面板中仍是未实现状态。页面会显示服务端真实错误，不使用 mock 床位或患者数据；后端完成后无需改变 Vue API 调用边界。

共享 `main.ts`、`route-whitelist.ts` 未在本模块内修改。主会话需要把以下旧版组件路径映射到 `ObservationRoomPage`，并保留三入口菜单的服务端权限：

```text
src/views/menu-room-observation/observation-patient-card/index.vue
src/views/menu-room-observation/observation-patient-list/index.vue
src/views/menu-room-observation/observation-patient-wait/index.vue
```
