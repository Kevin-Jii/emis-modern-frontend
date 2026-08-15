---
title: 业务应用
description: 五个 Vue 3 应用的职责、端口、发布路径和后端边界。
---

## 应用清单

| 应用 | Workspace | 端口 | 发布基路径 | 主要职责 |
| --- | --- | ---: | --- | --- |
| 急诊综合系统 | `@emis/emergency-suite` | 8706 | `/vue3/` | 应用中心、护士工作站、文书、系统设置和急诊业务模块 |
| 医生工作站 | `@emis/doctor-app` | 8710 | `/doctor/` | 医嘱管理、医嘱撤销、费用撤销和患者级医嘱开设 |
| 急救中心 | `@emis/first-aid-web` | 8711 | `/first-aid/` | 急诊协同、三大中心、动态表单和旧系统迁移工作台 |
| 动态表单平台 | `@emis/dynamic-form-web` | 8712 | `/dynamic-form/` | 表单定义、设计、预览和记录管理 |
| 医美运营 | `@emis/aesthetic-web` | 8713 | `/aesthetic/` | 客户、预约、咨询、收银、治疗、随访、日结和报表 |

## 共同运行约定

- 所有应用使用 Vue 3、Vite 和 Vue Router。
- 默认 API 地址为同源 `/api`，开发代理目标是 `http://127.0.0.1:8921`。
- `access_token` 只保存在当前标签页的 `sessionStorage`。
- 项目级业务资源使用 `/api/v1/projects/{projectId}/...`。
- 页面可见性和按钮状态只改善交互，最终权限必须由后端校验。
- 接口不可用时显示真实错误状态，不生成业务 mock 成功结果。

## 急诊综合系统

`apps/vue3-web` 是急诊内部应用中心。`src/application-registry.ts` 定义应用与菜单信息架构；认证平台只负责让用户进入急诊项目，不维护急诊内部菜单。

应用切换必须回到应用中心。医生工作站既能作为该应用中心的页面运行，也有 `apps/doctor-remote` 独立构建入口，但它不是 Module Federation Remote。

## 急救中心

急救中心承接旧 `emergency-vue` 的分阶段迁移。当前优先覆盖患者流转、候诊分诊、绿色通道、危急值、抢救、转归，以及胸痛、卒中和创伤中心工作流。旧资源只作为迁移参考，不直接复制 Vue 2 页面源码。

## 医美运营

医美应用的业务请求进入 `/api/v1/projects/{projectId}/aesthetic/...`。写操作沿用后端权限、`If-Match` 乐观锁和幂等凭证；后端以独立进程和独立数据库边界运行。
