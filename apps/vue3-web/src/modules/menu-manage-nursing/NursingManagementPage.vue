<script setup lang="ts">
import {computed} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {ElButton, ElTag} from 'element-plus';
import {ArrowRight, Tickets} from '@element-plus/icons-vue';
import NursingPatientContextMenu from './components/NursingPatientContextMenu.vue';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string};
const props = defineProps<Props>();
const route = useRoute();
const router = useRouter();
const hasPatientContext = computed(() => Boolean(String(route.query.emgSeq || '').trim()));

/** 返回护士工作站，由在床患者列表建立护理单需要的患者上下文。 */
function openNurseWorkstation() {
  void router.push({path: '/nurse/order-execution', query: route.query});
}
</script>

<template>
  <section class="nursing-management-page">
    <NursingPatientContextMenu />

    <header class="nursing-management-header">
      <div>
        <span class="nursing-management-icon" aria-hidden="true"><Tickets /></span>
        <span>
          <h1>护理管理</h1>
          <p>{{ hasPatientContext ? '当前患者的护理评估、记录和交接单' : '患者护理单统一从护士工作站进入' }}</p>
        </span>
      </div>
      <ElTag type="info" effect="plain">项目 {{ props.projectId || '未配置' }}</ElTag>
    </header>

    <main class="nursing-management-content">
      <section v-if="hasPatientContext" class="nursing-management-state">
        <strong>患者上下文已就绪</strong>
        <span>请从上方护理单菜单选择需要处理的表单。</span>
        <ElButton :icon="ArrowRight" @click="openNurseWorkstation">返回护士工作站</ElButton>
      </section>
      <section v-else class="nursing-management-state nursing-management-state--empty">
        <span class="nursing-management-state__icon" aria-hidden="true"><Tickets /></span>
        <strong>请先选择患者</strong>
        <span>护理单必须携带患者就诊序号 emgSeq。</span>
        <ElButton type="primary" :icon="ArrowRight" @click="openNurseWorkstation">进入护士工作站</ElButton>
      </section>
    </main>
  </section>
</template>

<style scoped>
.nursing-management-page { min-height: 100%; color: #233944; background: #f4f7f9; }
.nursing-management-header {
  display: flex;
  min-height: 74px;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 12px 24px;
  border-bottom: 1px solid #dbe4e8;
  background: #fff;
}
.nursing-management-header > div { display: flex; min-width: 0; align-items: center; gap: 11px; }
.nursing-management-icon,
.nursing-management-state__icon {
  display: grid;
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  place-items: center;
  border-radius: 6px;
  color: #0b67b2;
  background: #eaf3fc;
}
.nursing-management-icon svg { width: 20px; height: 20px; }
.nursing-management-header h1 { margin: 0; font-size: 17px; letter-spacing: 0; }
.nursing-management-header p { margin: 3px 0 0; color: #6b7c84; font-size: 11px; }
.nursing-management-content { display: grid; min-height: 330px; place-items: center; padding: 24px; }
.nursing-management-state { display: grid; justify-items: center; gap: 8px; color: #687981; text-align: center; }
.nursing-management-state strong { color: #294752; font-size: 15px; }
.nursing-management-state > span:not(.nursing-management-state__icon) { max-width: 430px; font-size: 12px; line-height: 1.6; }
.nursing-management-state :deep(.el-button) { margin-top: 8px; }
.nursing-management-state__icon { width: 48px; height: 48px; margin-bottom: 3px; color: #5e7884; background: #e8eef1; }
.nursing-management-state__icon svg { width: 24px; height: 24px; }

@media (max-width: 640px) {
  .nursing-management-header { align-items: flex-start; padding: 12px 16px; }
  .nursing-management-header > :deep(.el-tag) { display: none; }
  .nursing-management-content { padding: 18px 16px; }
}
</style>
