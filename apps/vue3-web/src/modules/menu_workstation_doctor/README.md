# 医生工作站 `menu_workstation_doctor`

三个正式页面已迁移到 `DoctorWorkstationPage.vue`：

- `/doctor/orders`：医嘱管理，权限 `DOCTOR_ORDER`
- `/doctor/order-revocations`：医嘱撤销，权限 `DOCTOR_ORDER_REVOCATION`
- `/doctor/fee-cancellations`：费用撤销，权限 `DOCTOR_FEE_CANCELLATION`

正式路径、旧动态菜单名、旧组件路径和 `/doctorAdviceTab` 都由 `doctor-workstation-routes.ts` 显式映射。页面使用 `doctor-workstation-api.ts` 调用项目级 `/api/v1/projects/{projectId}/doctor-workstation/*`，不会回退到旧 `.json` 接口或模拟患者/医嘱。

患者、记录和按钮能力来自后端。三个权限模块相互独立；医嘱写操作携带 `version`，医嘱编号和医生身份由后端生成。医生医嘱与护士执行共享 Go 服务的 `nurse_workstation_records` 数据源。
