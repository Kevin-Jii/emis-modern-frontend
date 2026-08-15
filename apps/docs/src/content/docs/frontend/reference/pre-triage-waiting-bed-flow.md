---
title: "预检分诊与待分配床位流程"
description: "从 modern-monorepo 根目录同步的前端专题文档。"
---

<!-- 此文件由 scripts/sync-backend-docs.mjs 同步，请修改原始文档。 -->
# 预检分诊与待分配床位流程

本文说明预检分诊保存后，患者进入留观病区“待分配患者”或正式床位卡的规则，便于后续维护和问题排查。

## 业务规则

| 预检去向 | 编码 | 床位类型 | 未选择床位 | 已选择空床 |
| --- | --- | --- | --- | --- |
| 留观 | `11` | `290` | 进入待分配患者 | 直接建立正式占床关系 |
| 留抢 | `6` | `291` | 进入待分配患者 | 直接建立正式占床关系 |
| 复苏 | `1` | `292` | 不进入留观待分配列表 | 直接建立正式占床关系 |
| 发热留观 | `19` | `293` | 不进入留观待分配列表 | 直接建立正式占床关系 |

病人去向没有默认值。保存前必须由预检人员明确选择，避免默认去向使必填校验通过，但患者实际不符合待分配条件。

## 床位数据来源

预检页面的 `lgcw`、`lqcw`、`fscw`、`frlgcw` 不再依赖普通项目字典模拟床位，而是由后端从 `room_observation_beds` 读取当前项目的正式空床：

- 下拉值提交 `bed_id`，显示 `bed_num`。
- 保存时后端按项目、床位 ID 和床位类型再次查询并执行 `FOR UPDATE` 锁定。
- 床位已停用、类型不匹配或已被其他患者占用时，整次预检保存回滚并提示刷新床位列表。
- 患者登记、旧字段投影、正式床位占用和预检审计在同一个数据库事务中完成。

## 待分配查询

待分配患者必须同时满足：

1. 去向为 `6` 或 `11`。
2. 当前不存在 `room_observation_beds` 的正式有效占床关系。
3. 在当前用户的项目数据权限范围内。

迁移后的预检页面使用 `state='TRIAGED'` 表示已预检、尚待入区。为兼容修复前只写入旧床位字段但没有建立正式占床关系的记录，`TRIAGED` 患者仍可进入待分配列表；一旦建立正式占床关系，`NOT EXISTS` 条件会将其从待分配列表排除。

前端待分配请求必须提交页面上可见的全部查询条件，包括日期、姓名、就诊卡号、患者类型、已占用床位、未写病历及分页参数。禁止在待分配分支单独写死 `pageSize` 或丢弃筛选条件。

## 排查顺序

患者未出现在待分配列表时，按以下顺序检查：

1. `patients.cst_dsp_cod` 是否为 `6` 或 `11`。
2. 查询日期是否覆盖 `patients.emg_dat`。
3. `room_observation_beds` 是否已经存在该 `emg_seq` 的有效占床关系。
4. 当前用户是否具有患者记录对应的项目、本人或科室数据权限。
5. 浏览器请求是否携带当前筛选条件和实际 `pageNum`、`pageSize`。

## 相关代码

- 前端查询：`apps/vue3-web/src/modules/menu_room_observation/observation-room-api.ts`
- 待分配页面：`apps/vue3-web/src/modules/menu_room_observation/ObservationRoomPage.vue`
- 预检表单默认值：`apps/vue3-web/src/modules/pre-triage/pre-triage-form.ts`
- 后端预检事务：`emis-Unified-go/internal/store/pre_triage.go`
- 后端待分配条件：`emis-Unified-go/internal/store/room_observation.go`

