# 医生工作站独立应用

医生工作站可作为独立构建入口运行，也可由急诊综合系统应用中心加载。它只包含医生工作站自己的三个菜单：

- `/doctor/orders`：医嘱管理，权限 `DOCTOR_ORDER`
- `/doctor/order-revocations`：医嘱撤销，权限 `DOCTOR_ORDER_REVOCATION`
- `/doctor/fee-cancellations`：费用撤销，权限 `DOCTOR_FEE_CANCELLATION`

患者列表提供“开设医嘱”按钮，并通过隐藏患者级路由 `/doctor/order-entry` 进入完整开设页。该页面保留旧 `/doctorAdviceTab` 深链兼容，支持药品、收费和文本医嘱检索，父医嘱、剂量与领量、频次、给药方式、暂存、提交、停止、删除、复制和打印。

正式路径、旧动态菜单名、旧组件路径和 `/doctorAdviceTab` 由 `@emis/runtime-contract` 统一声明。页面使用 `doctor-workstation-api.ts` 调用项目级 `/api/v1/projects/{projectId}/doctor-workstation/*`，不会回退到旧 `.json` 接口或模拟患者、医嘱。

患者、记录和按钮能力来自后端。三个权限模块相互独立；医嘱写操作携带 `version`，医嘱编号和医生身份由后端生成。医生医嘱与护士执行共享 Go 服务的 `nurse_workstation_records` 数据源。

本地开发端口为 `8710`。该应用不是 Module Federation Remote，不提供 `remoteEntry.js`。
