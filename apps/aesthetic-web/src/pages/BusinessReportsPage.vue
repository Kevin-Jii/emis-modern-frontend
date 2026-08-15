<script setup lang="ts">
import {computed, onMounted, ref} from 'vue';
import {ElButton, ElDatePicker} from 'element-plus';
import {Refresh} from '@element-plus/icons-vue';
import {fetchBusinessReport, formatMoney, type AestheticApiContext, type BusinessReport} from '../api/aesthetic-api';
import {shanghaiBusinessDate, shanghaiMonthRange} from '../business-date';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const currentDate = shanghaiBusinessDate();
const currentMonth = shanghaiMonthRange();
const dateRange = ref<[string, string]>([currentMonth.startDate, currentDate]);
const report = ref<BusinessReport | null>(null);
const {isLoading, isForbidden, accessError, begin, fail, finish} = useRequestState();
const apiContext = computed<AestheticApiContext>(() => props);

async function loadReport() {
  begin();
  try {
    report.value = await fetchBusinessReport(apiContext.value, {from: dateRange.value[0], to: dateRange.value[1]});
  } catch (error) {
    report.value = null;
    fail(error, '经营报表加载失败');
  } finally {
    finish();
  }
}

onMounted(loadReport);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="经营报表" description="按上海业务日统计客户、预约、订单和资金事实。" :meta="report ? `${report.from} 至 ${report.to}` : ''">
      <template #actions><ElButton :icon="Refresh" circle title="刷新报表" @click="loadReport" /></template>
    </PageHeader>
    <section class="filter-bar report-filter"><ElDatePicker v-model="dateRange" type="daterange" value-format="YYYY-MM-DD" start-placeholder="开始日期" end-placeholder="结束日期" /><div class="filter-actions"><ElButton type="primary" @click="loadReport">生成报表</ElButton></div></section>
    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="!report" empty-title="暂无报表结果" empty-description="选择统计日期范围后生成经营汇总。" @retry="loadReport">
      <div v-if="report" class="metric-strip report-metrics" aria-label="经营汇总">
        <article><span>新增客户</span><strong>{{ report.customerCount }}<small>人</small></strong></article>
        <article><span>预约</span><strong>{{ report.appointmentCount }}<small>项</small></strong></article>
        <article><span>订单</span><strong>{{ report.orderCount }}<small>笔</small></strong></article>
        <article><span>收款</span><strong>{{ formatMoney(report.gross) }}</strong></article>
        <article><span>退款</span><strong>{{ formatMoney(report.refund) }}</strong></article>
        <article><span>净收</span><strong>{{ formatMoney(report.net) }}</strong></article>
      </div>
    </RequestState>
  </section>
</template>
