<script setup lang="ts">
import {
  isDocumentClassificationPath,
  isInspectItemCatalogPath,
  isInstrumentMaintenancePath,
  isInstrumentNursingPath,
  isPrinterConfigurationPath
} from './basic-management-paths';

const currentPath = window.location.pathname;
const isDocumentClassification = isDocumentClassificationPath(currentPath);
const isPrinterConfiguration = isPrinterConfigurationPath(currentPath);
const isInstrumentMaintenance = isInstrumentMaintenancePath(currentPath);
const isInstrumentNursing = isInstrumentNursingPath(currentPath);
const isInstrumentPage = isInstrumentMaintenance || isInstrumentNursing;
const isInspectItemCatalog = isInspectItemCatalogPath(currentPath);
const pageTitle = isDocumentClassification
  ? '文书分类尚未接入当前后端'
  : isPrinterConfiguration
    ? '打印机配置尚未接入当前后端'
    : isInstrumentMaintenance
      ? '仪器维护尚未接入当前后端'
      : isInstrumentNursing
        ? '仪器护理尚未接入当前后端'
        : isInspectItemCatalog
          ? '检查检验项目尚未接入当前后端'
          : '该基础管理页面尚未接入当前后端';
</script>

<template>
  <section class="basic-management-unavailable">
    <div class="basic-management-unavailable-content">
      <span class="basic-management-unavailable-kicker">基础管理 / 迁移状态</span>
      <h1>{{ pageTitle }}</h1>
      <p v-if="isDocumentClassification">
        旧版 `documentClassification` 是独立于文书模板维护的页面。当前文书中心只提供模板、文书记录和打印任务 REST。模板上的 `templateType` 是模板属性，模板维护页的类型筛选也不是分类目录。没有分类表、分类 REST 或可验证的旧接口契约，因此本页不发送推断请求，也不展示模拟数据。
      </p>
      <p v-else-if="isPrinterConfiguration">
        旧版 `basic-manage-printer` 是打印机配置目录页。当前后端只有文书打印任务、患者打印任务和打印服务适配，没有打印机目录表、字段、权限或 REST。文书打印页 `/basic-doc-print` 读取的是 `/document-center/render-jobs`，不能代替打印机配置。本页不发送推断请求，也不展示模拟打印机数据。
      </p>
      <p v-else-if="isInstrumentPage">
        旧路由把仪器维护、仪器护理和设备台账登记为不同页面。当前 Go 服务只提供 `equipment_devices` 设备台账、租借和维修 REST，权限模块是 `BASIC_DEVICE` 与 `PRE_TRIAGE_LEASE`。没有仪器专用表、字段、权限或 OpenAPI 路径，因此本页不复用设备台账，不发送推断请求，也不展示模拟数据。
      </p>
      <p v-else-if="isInspectItemCatalog">
        旧版 `basic-manage-project` 维护检查检验项目目录，包含列表、编辑、部位和检查/检验页签。当前后端只有患者检查检验结果查询，以及护士工作站 `inspections` 记录、医生医嘱 `SERVICE`/`TEXT` 目录。这些都不是项目目录。没有检查检验项目表、目录 REST、维护权限或可验证的旧接口字段，因此本页不发送推断请求，也不展示模拟数据。
      </p>
      <p v-else>旧版页面和接口契约已完成登记，但当前 Go 服务尚未提供对应的项目级 REST handler。页面暂不发送未经确认的请求，也不会展示模拟数据。</p>
      <dl>
        <div><dt>当前路径</dt><dd>{{ currentPath }}</dd></div>
        <div><dt>模块</dt><dd>menu_manage_basic</dd></div>
        <div v-if="isDocumentClassification"><dt>已核对契约</dt><dd>`/document-center/templates`、`/documents`、`/render-jobs`；`document_templates.template_type`</dd></div>
        <div v-else-if="isPrinterConfiguration"><dt>已核对契约</dt><dd>`/document-center/render-jobs`、`patient_print_jobs`、`PrintService`；这些都是打印任务或外部适配，不是打印机目录</dd></div>
        <div v-else-if="isInstrumentPage"><dt>已核对契约</dt><dd>`/equipment/devices`、`equipment_devices`、`BASIC_DEVICE`；旧路由 `basic-device-manage`</dd></div>
        <div v-else-if="isInspectItemCatalog"><dt>已核对契约</dt><dd>`GET /patients/{emgSeq}/exam-results`、护士工作站 `inspections`、医生医嘱目录 `SERVICE`/`TEXT`、LIS/PACS 结果接口</dd></div>
        <div v-if="isDocumentClassification"><dt>缺失契约</dt><dd>文书分类表、分类目录 REST、分类维护权限和 OpenAPI 路径</dd></div>
        <div v-else-if="isPrinterConfiguration"><dt>缺失契约</dt><dd>打印机配置表、目录字段、维护权限和 OpenAPI 路径</dd></div>
        <div v-else-if="isInstrumentPage"><dt>缺失契约</dt><dd>仪器维护/仪器护理表、字段、权限模块、REST 和 OpenAPI 路径</dd></div>
        <div v-else-if="isInspectItemCatalog"><dt>缺失契约</dt><dd>检查检验项目目录表、字段、项目隔离、维护权限、目录 REST 和 OpenAPI 路径</dd></div>
        <div v-if="isDocumentClassification"><dt>后续条件</dt><dd>先补齐可验证的文书分类表、字段、项目隔离、权限和 OpenAPI，再接入真实页面</dd></div>
        <div v-else-if="isPrinterConfiguration"><dt>后续条件</dt><dd>先补齐可验证的打印机配置表、字段、项目隔离、权限和 OpenAPI，再接入真实页面</dd></div>
        <div v-else-if="isInstrumentPage"><dt>后续条件</dt><dd>先补齐可验证的仪器表、字段、项目隔离、权限和 OpenAPI，再接入真实页面</dd></div>
        <div v-else-if="isInspectItemCatalog"><dt>后续条件</dt><dd>先补齐可验证的检查检验项目目录表、字段、项目隔离、权限和 OpenAPI，再接入真实页面</dd></div>
        <div v-else><dt>后续条件</dt><dd>补齐对应 basic-management REST 资源、项目隔离和权限测试</dd></div>
      </dl>
    </div>
  </section>
</template>

<style scoped>
.basic-management-unavailable { display: grid; min-height: 100%; place-items: center; padding: 32px 22px; background: #f8fafc; color: #172033; }
.basic-management-unavailable-content { width: min(680px, 100%); padding: 28px; background: #fff; border: 1px solid #dbe3ec; border-radius: 8px; }
.basic-management-unavailable-kicker { color: #0f766e; font-size: 12px; font-weight: 700; }
.basic-management-unavailable h1 { margin: 12px 0 10px; font-size: 22px; line-height: 1.35; }
.basic-management-unavailable p { margin: 0; color: #475569; font-size: 14px; line-height: 1.7; }
.basic-management-unavailable dl { display: grid; gap: 10px; margin: 24px 0 0; }
.basic-management-unavailable dl div { display: grid; grid-template-columns: 90px 1fr; gap: 12px; padding-top: 10px; border-top: 1px solid #eef2f6; }
.basic-management-unavailable dt { color: #64748b; font-size: 12px; }
.basic-management-unavailable dd { margin: 0; color: #334155; font-size: 13px; line-height: 1.5; overflow-wrap: anywhere; }

@media (max-width: 600px) {
  .basic-management-unavailable { padding: 18px 16px; }
  .basic-management-unavailable-content { padding: 20px; }
  .basic-management-unavailable dl div { grid-template-columns: 1fr; gap: 4px; }
}
</style>
