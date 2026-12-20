<script setup lang="ts">
import {computed} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {ElButton, ElTag} from 'element-plus';
import {WarningFilled} from '@element-plus/icons-vue';
import NursingPatientContextMenu from './components/NursingPatientContextMenu.vue';
import {nursingSheetDispositionForPath} from './nursing-sheet-contract';

const route = useRoute();
const router = useRouter();
const disposition = computed(() => nursingSheetDispositionForPath(route.path));
const title = computed(() => disposition.value?.title || '专科护理单');
const blockerReason = computed(() => disposition.value?.blockerReason || '该专科护理单尚未接入对应 REST，页面不会改用通用病情、交接或毒麻列表。');
const missingRest = computed(() => disposition.value?.missingRest || '缺少专科护理单 REST');
const hasPatientContext = computed(() => Boolean(String(route.query.emgSeq || '').trim()));

function openNurseWorkstation() {
  void router.push({path: '/nurse/order-execution', query: route.query});
}

function openConditionRecords() {
  void router.push({
    path: '/menu_manage_nursing_nursing_sheet_condition_condition_record_sheet',
    query: route.query
  });
}
</script>

<template>
  <section class="nursing-unavailable-page">
    <NursingPatientContextMenu />

    <div class="nursing-unavailable-page__body">
      <header class="nursing-unavailable-page__header">
        <div>
          <p class="nursing-unavailable-page__kicker">护理管理 / 迁移状态</p>
          <h1>{{ title }}</h1>
          <p class="nursing-unavailable-page__lead">{{ blockerReason }}</p>
        </div>
        <ElTag type="warning" effect="plain">缺少专科 REST</ElTag>
      </header>

      <section class="nursing-unavailable-page__notice" role="status">
        <span class="nursing-unavailable-page__icon" aria-hidden="true"><WarningFilled /></span>
        <div>
          <strong>当前路径不会进入通用护理列表</strong>
          <p>病情护理记录、交接单与告知书、毒麻药品登记只承接各自已迁移业务。本页保持阻塞，直到补齐该专科单的项目级 REST、权限和字段契约。</p>
        </div>
      </section>

      <dl class="nursing-unavailable-page__details">
        <div>
          <dt>当前路径</dt>
          <dd>{{ route.path }}</dd>
        </div>
        <div>
          <dt>缺失资源</dt>
          <dd>{{ missingRest }}</dd>
        </div>
        <div>
          <dt>患者上下文</dt>
          <dd>{{ hasPatientContext ? `已携带 emgSeq ${route.query.emgSeq}` : '未携带 emgSeq，专科单仍需从患者入口进入' }}</dd>
        </div>
        <div>
          <dt>接入条件</dt>
          <dd>新增该专科单的查询与写入 REST、项目隔离、权限模块和真实字段后再替换本状态页。</dd>
        </div>
      </dl>

      <div class="nursing-unavailable-page__actions">
        <ElButton type="primary" @click="openNurseWorkstation">返回护士工作站</ElButton>
        <ElButton v-if="hasPatientContext" @click="openConditionRecords">打开已迁移的病情护理记录</ElButton>
      </div>
    </div>
  </section>
</template>

<style scoped>
.nursing-unavailable-page { min-height: 100%; color: #233944; background: #f4f7f9; }
.nursing-unavailable-page__body { width: min(880px, calc(100% - 48px)); margin: 0 auto; padding: 28px 0 40px; }
.nursing-unavailable-page__header { display: flex; justify-content: space-between; gap: 18px; align-items: flex-start; }
.nursing-unavailable-page__kicker { margin: 0 0 8px; color: #0b67b2; font-size: 12px; font-weight: 700; }
.nursing-unavailable-page h1 { margin: 0; font-size: 24px; line-height: 1.3; }
.nursing-unavailable-page__lead { max-width: 640px; margin: 10px 0 0; color: #5d717a; font-size: 13px; line-height: 1.7; }
.nursing-unavailable-page__notice {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  gap: 14px;
  margin-top: 22px;
  padding: 16px 18px;
  border: 1px solid #f0d7a8;
  background: #fff8eb;
}
.nursing-unavailable-page__icon {
  display: grid;
  width: 44px;
  height: 44px;
  place-items: center;
  color: #a15c07;
  background: #fff;
}
.nursing-unavailable-page__icon svg { width: 22px; height: 22px; }
.nursing-unavailable-page__notice strong { color: #7a4b08; font-size: 14px; }
.nursing-unavailable-page__notice p { margin: 6px 0 0; color: #7a5a2a; font-size: 12px; line-height: 1.65; }
.nursing-unavailable-page__details { display: grid; gap: 0; margin: 22px 0 0; border: 1px solid #dbe4e8; background: #fff; }
.nursing-unavailable-page__details div { display: grid; grid-template-columns: 108px minmax(0, 1fr); gap: 12px; padding: 12px 16px; border-top: 1px solid #eef3f5; }
.nursing-unavailable-page__details div:first-child { border-top: 0; }
.nursing-unavailable-page__details dt { color: #6b7c84; font-size: 12px; }
.nursing-unavailable-page__details dd { margin: 0; color: #294752; font-size: 13px; line-height: 1.55; overflow-wrap: anywhere; }
.nursing-unavailable-page__actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 20px; }

@media (max-width: 640px) {
  .nursing-unavailable-page__body { width: calc(100% - 32px); padding-top: 20px; }
  .nursing-unavailable-page__header { display: block; }
  .nursing-unavailable-page__header :deep(.el-tag) { margin-top: 12px; }
  .nursing-unavailable-page__notice { grid-template-columns: 1fr; }
  .nursing-unavailable-page__details div { grid-template-columns: 1fr; gap: 4px; }
}
</style>
