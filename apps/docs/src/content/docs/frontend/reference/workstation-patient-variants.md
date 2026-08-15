---
title: "工作站患者模块院区变体"
description: "从 modern-monorepo 根目录同步的前端专题文档。"
---

<!-- 此文件由 scripts/sync-backend-docs.mjs 同步，请修改原始文档。 -->
# 工作站患者模块院区变体

## 目标

工作站患者目录和转归操作包含少量院区差异，例如字段显隐、筛选条件、列标题和操作入口。此类差异必须通过业务能力配置表达，Vue 模板和控制器不得直接比较院区编码。

不允许继续增加以下代码：

```vue
<ElFormItem v-if="controller.hospitalCode() === 12">
```

应读取语义化能力：

```vue
<ElFormItem v-if="features.outcome.showRemark">
```

配置实现位于 `packages/ui-vue/src/components/workstation-patient-variants.ts`。患者目录和操作弹窗通过 `WorkstationPatientController.features()` 使用同一份解析结果。

## 解析流程

最终配置按以下优先级逐层合并，右侧覆盖左侧：

```text
模块默认配置 < 内置院区差异 < variantConfig 运行时覆盖
```

- 模块默认配置保证未知院区也能完整渲染页面。
- 内置院区差异只保存相对默认值发生变化的字段。
- `variantConfig` 供宿主传入项目会话或后端模块配置，实现运行时调整。
- 返回配置及各业务域均被冻结，页面不能在运行时修改规则。

```ts
const features = resolveWorkstationPatientVariant(hospitalCode, variantConfig);
```

配置按业务边界分为四组：

| 配置域 | 负责内容 |
| --- | --- |
| `directory` | 患者标识列、床位列、临时输液列、修改人列、初步诊断标题 |
| `filters` | 首诊状态、审签状态、分科、未写病历、临时输液筛选 |
| `actions` | 主操作位置、护士转归入口、护理管理入口、绿通和院区专属操作 |
| `outcome` | 转院医院控件、死亡诊断、处置情况、转归备注、ROSC、气管插管 |

## 当前院区差异

未列出的能力继承默认配置。

| 院区编码 | 差异 |
| --- | --- |
| `8` | 护士可查看转归记录 |
| `11` | 显示处置情况和处置内容 |
| `12` | “初步印象”显示为“主诉”；护士可登记和查看转归；显示转归备注；护理管理不在更多菜单重复展示 |
| `13` | 主操作移入更多菜单；启用首诊、分科和未写病历筛选；护士可登记和查看转归；启用绿通、历史就诊、转院字典、死亡诊断、ROSC 和气管插管 |
| `14` | 使用病历号；隐藏抢救/复苏/留观床位列和修改人；启用临时输液、护士转归和检查检验结果 |

## 运行时覆盖

`WorkstationPatientDirectory` 和 `WorkstationPatientOperations` 均接受可选的 `variantConfig`。宿主从项目会话或模块配置接口取得 JSON 后，应先完成结构校验，再将其传给组件：

```vue
<WorkstationPatientDirectory
  :hospital-code="user?.hospitalCode"
  :variant-config="projectModuleConfig.workstationPatient"
/>
```

运行时配置只需提供差异字段：

```ts
const variantConfig = {
  filters: {
    showTemporaryInfusion: true
  },
  outcome: {
    showRemark: true
  }
};
```

`hospitalCode` 只用于选择基础变体。页面不得根据它推导 UI，也不得把它作为权限判断。服务端权限和数据范围仍由业务接口校验，前端配置不能替代权限控制。

## 新增或修改院区

1. 先确认差异属于字段、标题、筛选或入口显隐，而不是新的业务流程。
2. 在 `WorkstationPatientVariantConfig` 中增加语义化能力；不要使用 `isHospital12` 一类名称。
3. 在 `HOSPITAL_VARIANT_OVERRIDES` 中只填写与默认配置不同的值。
4. 页面只读取 `features.<domain>.<capability>`，不读取院区编码。
5. 在 `workstation-patient-variants.test.ts` 锁定配置合并结果，并在控制器测试中覆盖受影响的列或操作。
6. 执行 `pnpm --filter @emis/ui-vue test` 和 `pnpm --filter @emis/ui-vue typecheck`。

如果差异涉及接口路径、请求参数、Payload、校验、计算或提交流程，应新增明确的 Strategy 或 Adapter，不能继续向变体配置添加回调函数。完全不同的流程应拆成独立页面并记录原因。

## 维护约束

- 院区编码只能出现在院区映射、认证上下文和传参边界中。
- 配置字段必须描述业务能力，不能描述具体院区。
- 不允许使用 `eval`、`new Function` 或后端下发 JavaScript 实现动态差异。
- 不要为了一个显隐条件把整张表单改成 Schema；只有字段数量和布局也需要配置时才升级为 Schema 驱动。
- 内置配置和运行时覆盖必须保持相同的 TypeScript 契约。

