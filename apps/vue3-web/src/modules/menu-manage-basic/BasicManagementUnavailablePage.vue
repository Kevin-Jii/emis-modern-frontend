<script setup lang="ts">
const currentPath = window.location.pathname;
</script>

<template>
  <section class="basic-management-unavailable">
    <div class="basic-management-unavailable-content">
      <span class="basic-management-unavailable-kicker">基础管理 / 迁移状态</span>
      <h1>该基础管理页面尚未接入当前后端</h1>
      <p>旧版页面和接口契约已完成登记，但当前 Go 服务尚未提供对应的项目级 REST handler。页面暂不发送未经确认的请求，也不会展示模拟数据。</p>
      <dl>
        <div><dt>当前路径</dt><dd>{{ currentPath }}</dd></div>
        <div><dt>模块</dt><dd>menu_manage_basic</dd></div>
        <div><dt>后续条件</dt><dd>补齐对应 basic-management REST 资源、项目隔离和权限测试</dd></div>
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
