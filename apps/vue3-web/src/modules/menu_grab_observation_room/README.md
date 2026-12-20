# 抢救与留观 `menu_grab_observation_room`

页面入口为 `GrabObservationRoomPage.vue`，应用中心组件键 `grab-observation-room`，规范路径 `/grab-patient-list`。

患者列表调用项目级 REST：

```text
GET /api/v1/projects/{projectId}/patients
```

查询参数包括 `pageNum`、`pageSize`、`startTime`、`endTime`、`condition`、`cstNam`、`vstCad`、`cstDspCod`、`emgDepCod`、`usingBed` 和 `noWriteWs`。权限模块为 `PATIENT`。接口失败时页面展示真实错误，不回退到旧 `.json` 入口，也不生成模拟患者。

床位卡、患者详情和护理记录仍由留观病区与护理管理模块承接，本页只负责抢救留观患者列表。
