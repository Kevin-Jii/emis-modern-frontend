# 抢救与留观 `menu_grab_observation_room`

页面入口为 `GrabObservationRoomPage.vue`，应用中心组件键 `grab-observation-room`，规范路径 `/grab-patient-list`。

患者列表调用项目级 REST：

```text
GET /api/v1/projects/{projectId}/patients
```

查询参数包括 `pageNum`、`pageSize`、`startTime`、`endTime`、`condition`、`cstNam`、`vstCad`、`cstDspCod`、`emgDepCod`、`usingBed` 和 `noWriteWs`。权限模块为 `PATIENT`。接口失败时页面展示真实错误，不回退到旧 `.json` 入口，也不生成模拟患者。

本页负责抢救留观患者列表。选中患者后可通过详情抽屉读取历史就诊、医嘱、体温单、检查检验、转归、会诊和健康宣教，并提交绿色通道、审签、转归、会诊、健康宣教、打印任务和删除。详情抽屉同时提供护理单入口，携带当前 `emgSeq` 进入护理管理页面。床位卡仍由留观病区模块承接。
