<script setup lang="ts">
import {useRoute, useRouter} from 'vue-router';
import {ElButton, ElMessage} from 'element-plus';
import {patientNursingSheetItems, patientNursingSheetQuery} from './patient-nursing-links';

const props = defineProps<{
  emgSeq: string | number;
  patientName?: string;
}>();

const route = useRoute();
const router = useRouter();
const items = patientNursingSheetItems();

function openNursingSheet(path: string) {
  try {
    const query = patientNursingSheetQuery(props.emgSeq, props.patientName);
    void router.push({path, query: {...route.query, ...query}});
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '无法打开护理单');
  }
}
</script>

<template>
  <section class="nursing-links" aria-label="患者护理单">
    <p>护理单读取护理管理 REST，需要当前患者就诊序号。</p>
    <div class="nursing-links__actions">
      <ElButton v-for="item in items" :key="item.key" @click="openNursingSheet(item.path)">{{ item.title }}</ElButton>
    </div>
  </section>
</template>

<style scoped>
.nursing-links { display: grid; gap: 8px; margin-bottom: 12px; }
.nursing-links p { margin: 0; color: #64748b; font-size: 12px; }
.nursing-links__actions { display: flex; flex-wrap: wrap; gap: 8px; }
</style>
