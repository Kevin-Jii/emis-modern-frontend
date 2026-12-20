<script setup lang="ts">
import type {PatientStatistics} from './patient-list-statistics-api';

defineProps<{
  statistics: PatientStatistics | null;
  errorMessage: string;
  loading: boolean;
}>();
</script>

<template>
  <section class="patient-statistics" aria-label="患者统计">
    <p v-if="loading" class="patient-statistics-state" role="status">正在请求患者统计...</p>
    <p v-else-if="errorMessage" class="patient-statistics-error">{{ errorMessage }}</p>
    <template v-else-if="statistics">
      <dl>
        <div><dt>合计</dt><dd>{{ statistics.total }}</dd></div>
        <div><dt>已审签</dt><dd>{{ statistics.signed }}</dd></div>
        <div><dt>未审签</dt><dd>{{ statistics.unsigned }}</dd></div>
        <div><dt>超 72 小时</dt><dd>{{ statistics.over72Hours }}</dd></div>
      </dl>
      <ul v-if="statistics.types.length">
        <li v-for="item in statistics.types" :key="`${item.code}-${item.name}`">{{ item.name }} {{ item.count }}</li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.patient-statistics { display: grid; gap: 8px; padding: 10px 16px; border-bottom: 1px solid #e6edf2; background: #f8fafc; }
.patient-statistics dl { display: flex; flex-wrap: wrap; gap: 16px; margin: 0; }
.patient-statistics dl div { display: grid; gap: 2px; }
.patient-statistics dt { color: #64748b; font-size: 12px; }
.patient-statistics dd { margin: 0; color: #0f172a; font-size: 16px; font-weight: 650; }
.patient-statistics ul { display: flex; flex-wrap: wrap; gap: 8px 12px; margin: 0; padding: 0; list-style: none; color: #334155; font-size: 12px; }
.patient-statistics-state, .patient-statistics-error { margin: 0; font-size: 12px; }
.patient-statistics-error { color: #b42318; }
</style>
