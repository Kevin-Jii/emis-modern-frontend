---
title: "emergency-vue 旧资源清单"
description: "从 modern-monorepo 根目录同步的前端专题文档。"
---

<!-- 此文件由 scripts/sync-backend-docs.mjs 同步，请修改原始文档。 -->
# emergency-vue 旧资源清单

## API 文件分组

| 旧 API 文件 | 调用数 | 迁移目标 |
| --- | ---: | --- |
| `BaseData/df-handle` | 7 | 动态表单记录 REST |
| `BaseData/form-designer` | 20 | 动态表单定义 REST |
| `dynamicEcharts/*`、`menuQualityControl/*` | 14 | 质量指标与导出服务 |
| `home` | 3 | first-aid 工作台统计 |
| `manegeRatings`、`menuChestPain` | 14 | 动态量表与专病评估 |
| `menu-consultation-reg` | 2 | 会诊登记资源 |
| `menuFirstAidCenter/drugMaintenance` | 2 | 药品/字典 Adapter |
| `menuFirstAidCenter/firstAidBasics` | 71 | 项目配置资源拆分 |
| `menuFirstAidCenter/firstAidChest` | 47 | 患者、病历、文件和交接资源 |
| `menuFirstAidCenter/firstAidTemplate` | 15 | 动态表单模板与时间轴配置 |
| `menuFirstAidCenter/index` | 11 | 患者详情聚合资源 |
| `timeout`、`uploading` | 4 | 外部同步与上传任务 |
| `menuPatientsInfo` | 14 | 专病表单、LIS/PACS Adapter |
| `user` | 8 | 统一身份平台替代 |

共检测到 230 个 `url:` 调用声明。存在重复路径、双斜杠路径、无 `.json` 路径和浏览器直连 `/recognize`、`/emis` 的情况，迁移时不能机械映射。

## 已复制静态资源

旧项目中 56 个 PNG、1 个 JPG、66 个 SVG 和 1 个 ICO 已复制到：

```text
apps/first-aid-web/public/legacy/public
apps/first-aid-web/public/legacy/src/assets
apps/first-aid-web/public/legacy/src/icons
```

保留来源目录是为了迁移时追踪引用。页面迁移完成后，应通过 `rg` 确认使用情况，未引用资产再单独清理。

## 高风险旧接口

- `/firstaid/sso/*`：由统一身份平台替代，不迁移密码或免密逻辑到浏览器。
- `/recognize/cdr/*`：必须封装为后端外部 Adapter，禁止前端跨域直连。
- `/df/*`：旧模型和数据表耦合较深，转换为动态表单定义与记录资源。
- `/report/*`：不能迁移可配置 SQL 或任意数据源执行能力。
- `/firstaid/fld/*`：同时承担字段、ECG、字段分组和专病配置，需要按资源重新拆分。
- `/firstaid/jzzx/*`：患者列表、保存、导出、医院和完成状态混在同一控制器，需要按患者/就诊/导出拆分。

