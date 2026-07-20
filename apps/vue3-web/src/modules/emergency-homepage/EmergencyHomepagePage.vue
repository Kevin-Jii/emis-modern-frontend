<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, reactive, ref, watch} from 'vue';
import {ElButton} from 'element-plus';
import type {AuthUser} from '@emis/shared-store';
import {
  getCurrentDayVisits,
  getEmergencySummary,
  getMonthlyTriageLevels,
  getMonthlyVisits,
  getTodayEmergencyStats,
  getTodayHourlyVisits,
  getTodayTriageLevels,
  type EmergencyApiContext,
  type EmergencyChartRow,
  type EmergencySummary,
  type EmergencyTodayStats
} from './emergency-api';

type Props = {
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: AuthUser | null;
  displayMode?: 'home' | 'screen';
};

type ChartState = {
  currentDayVisits: EmergencyChartRow[];
  monthlyTriageLevels: EmergencyChartRow[];
  monthlyVisits: EmergencyChartRow[];
  todayTriageLevels: EmergencyChartRow[];
  todayHourlyVisits: EmergencyChartRow[];
};

const props = withDefaults(defineProps<Props>(), {displayMode: 'home'});
const apiContext = computed<EmergencyApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken,
  hospitalRdn: props.user?.hospitalRdn
}));
const isScreen = computed(() => props.displayMode === 'screen');
const summary = ref<EmergencySummary>({});
const todayStats = ref<EmergencyTodayStats>({});
const chartState = reactive<ChartState>({
  currentDayVisits: [],
  monthlyTriageLevels: [],
  monthlyVisits: [],
  todayTriageLevels: [],
  todayHourlyVisits: []
});
const isLoading = ref(false);
const errorMessage = ref('');
const loadedAt = ref('');
const requestErrors = reactive<Record<string, string>>({});
let refreshTimer: ReturnType<typeof setInterval> | undefined;

const hospitalName = computed(() => props.user?.hospitalName || '当前院区');
const daySummary = computed(() => numberValue(summary.value.currDay?.CURRDAY));
const dayObservation = computed(() => numberValue(summary.value.currDaylq?.CURRDAYLQ));
const monthSummary = computed(() => numberValue(summary.value.currMonth?.CURRMONTH));
const monthObservation = computed(() => numberValue(summary.value.currMonthlq?.CURRMONTHLQ));
const triageTotal = computed(() => chartState[isScreen.value ? 'todayTriageLevels' : 'monthlyTriageLevels']
  .reduce((total, row) => total + numberValue(row.jzsl), 0));
const trendVisits = computed(() => chartState[isScreen.value ? 'todayHourlyVisits' : 'monthlyVisits']);
const lastUpdatedLabel = computed(() => loadedAt.value ? `更新于 ${loadedAt.value}` : '尚未更新');

function numberValue(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatNumber(value: unknown, digits = 0) {
  return numberValue(value).toLocaleString('zh-CN', {maximumFractionDigits: digits});
}

function rowLabel(row: EmergencyChartRow) {
  return row.name || (row.code === undefined ? '-' : `${row.code}`);
}

function rowsHaveValues(rows: EmergencyChartRow[]) {
  return rows.some(row => numberValue(row.jzsl) > 0);
}

function chartError(key: string) {
  return requestErrors[key] || '';
}

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function dayBounds(offsetDays = 0) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() + offsetDays);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  const toDate = (value: Date) => {
    const pad = (part: number) => String(part).padStart(2, '0');
    return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  };
  return {starttime: toDate(start), endtime: toDate(end)};
}

function monthBounds() {
  const end = new Date();
  end.setHours(0, 0, 0, 0);
  const start = new Date(end);
  start.setDate(start.getDate() - 30);
  const toDate = (value: Date) => {
    const pad = (part: number) => String(part).padStart(2, '0');
    return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  };
  return {starttime: toDate(start), endtime: toDate(end)};
}

function clearRequestErrors() {
  Object.keys(requestErrors).forEach(key => delete requestErrors[key]);
}

async function loadDashboard() {
  if (!props.projectId) {
    errorMessage.value = '缺少项目权限，无法加载急诊首页';
    return;
  }
  isLoading.value = true;
  errorMessage.value = '';
  clearRequestErrors();
  const day = dayBounds();
  const month = monthBounds();
  const context = apiContext.value;
  const requests: Array<[string, Promise<void>]> = isScreen.value
    ? [
      ['summary', getEmergencySummary(context).then(value => { summary.value = value || {}; })],
      ['todayTriageLevels', getTodayTriageLevels(context, day.starttime, day.endtime).then(value => { chartState.todayTriageLevels = Array.isArray(value) ? value : []; })],
      ['currentDayVisits', getCurrentDayVisits(context, day.starttime, day.endtime).then(value => { chartState.currentDayVisits = Array.isArray(value) ? value : []; })],
      ['todayHourlyVisits', getTodayHourlyVisits(context, day.starttime, day.endtime).then(value => { chartState.todayHourlyVisits = Array.isArray(value) ? value : []; })],
      ['todayStats', getTodayEmergencyStats(context).then(value => { todayStats.value = value || {}; })]
    ]
    : [
      ['summary', getEmergencySummary(context).then(value => { summary.value = value || {}; })],
      ['currentDayVisits', getCurrentDayVisits(context, day.starttime, day.endtime).then(value => { chartState.currentDayVisits = Array.isArray(value) ? value : []; })],
      ['monthlyTriageLevels', getMonthlyTriageLevels(context, month.starttime, month.endtime).then(value => { chartState.monthlyTriageLevels = Array.isArray(value) ? value : []; })],
      ['monthlyVisits', getMonthlyVisits(context, month.starttime, month.endtime).then(value => { chartState.monthlyVisits = Array.isArray(value) ? value : []; })]
    ];
  const results = await Promise.allSettled(requests.map(([, request]) => request));
  results.forEach((result, index) => {
    if (result.status === 'rejected') {
      const key = requests[index][0];
      requestErrors[key] = errorText(result.reason, '接口请求失败');
    }
  });
  const failed = Object.keys(requestErrors).length;
  if (failed === requests.length) errorMessage.value = '急诊统计接口暂时不可用，请检查当前项目权限或服务状态';
  loadedAt.value = new Intl.DateTimeFormat('zh-CN', {hour: '2-digit', minute: '2-digit', second: '2-digit'}).format(new Date());
  isLoading.value = false;
}

function summaryValue(key: keyof EmergencyTodayStats) {
  return formatNumber(todayStats.value[key], key === 'fenzhenlv' || key === 'lqzhiliusj' || key === 'drzhiliusj' ? 2 : 0);
}

function maxValue(rows: EmergencyChartRow[]) {
  return Math.max(1, ...rows.map(row => numberValue(row.jzsl)));
}

function barHeight(row: EmergencyChartRow, rows: EmergencyChartRow[]) {
  return Math.max(4, numberValue(row.jzsl) / maxValue(rows) * 100);
}

function linePoints(rows: EmergencyChartRow[]) {
  if (!rows.length) return '';
  const max = maxValue(rows);
  const width = 600;
  const height = 180;
  return rows.map((row, index) => {
    const x = rows.length === 1 ? width / 2 : index / (rows.length - 1) * width;
    const y = height - numberValue(row.jzsl) / max * (height - 16) - 8;
    return `${x},${y}`;
  }).join(' ');
}

function triageSegments(rows: EmergencyChartRow[]) {
  const total = Math.max(1, rows.reduce((sum, row) => sum + numberValue(row.jzsl), 0));
  let offset = 0;
  return rows.map((row, index) => {
    const value = numberValue(row.jzsl);
    const segment = {name: rowLabel(row), value, length: value / total * 100, offset, color: ['#e06b4c', '#d6a245', '#2f8f87', '#647f9b', '#8f9e9b'][index % 5]};
    offset += segment.length;
    return segment;
  });
}

function requestFullscreen() {
  const element = document.documentElement;
  if (document.fullscreenElement) {
    void document.exitFullscreen();
  } else {
    void element.requestFullscreen?.();
  }
}

watch(() => props.projectId, () => {
  summary.value = {};
  todayStats.value = {};
  Object.keys(chartState).forEach(key => { chartState[key as keyof ChartState] = []; });
  void loadDashboard();
});

onMounted(() => {
  void loadDashboard();
  if (isScreen.value) refreshTimer = setInterval(() => { void loadDashboard(); }, 60_000);
});

onBeforeUnmount(() => {
  if (refreshTimer) clearInterval(refreshTimer);
});
</script>

<template>
  <main class="emergency-page" :class="{ 'emergency-page--screen': isScreen }">
    <header class="page-header">
      <div class="header-actions">
        <span class="live-state"><span class="live-dot" aria-hidden="true"></span>{{ lastUpdatedLabel }}</span>
        <ElButton v-if="isScreen" text aria-label="切换全屏" title="切换全屏" @click="requestFullscreen">⛶</ElButton>
        <ElButton :loading="isLoading" text aria-label="刷新统计" title="刷新统计" @click="loadDashboard">↻</ElButton>
      </div>
    </header>

    <p v-if="errorMessage" class="page-error" role="alert">{{ errorMessage }}</p>

    <template v-if="!isScreen">
      <section class="home-intro" aria-label="今日急诊摘要">
        <div class="intro-reading">
          <span>今日急诊接诊</span>
          <strong>{{ formatNumber(daySummary) }}</strong>
          <small>{{ hospitalName }}</small>
        </div>
      </section>

      <section class="metric-grid" aria-label="急诊核心指标">
        <article class="metric-block metric-block--attention"><span>当日急诊接诊</span><strong>{{ formatNumber(daySummary) }}</strong><small>当前自然日</small></article>
        <article class="metric-block metric-block--flow"><span>当日留观抢救</span><strong>{{ formatNumber(dayObservation) }}</strong><small>当前自然日</small></article>
        <article class="metric-block"><span>当月急诊接诊</span><strong>{{ formatNumber(monthSummary) }}</strong><small>近 30 天汇总</small></article>
        <article class="metric-block"><span>当月留观抢救</span><strong>{{ formatNumber(monthObservation) }}</strong><small>近 30 天汇总</small></article>
      </section>

      <section class="chart-section" aria-labelledby="home-analytics-title">
        <div class="section-heading"><div><p class="section-kicker">CLINICAL FLOW</p><h2 id="home-analytics-title">科室流动</h2></div><p>图表仅显示当前项目接口返回的数据。</p></div>
        <div class="chart-grid chart-grid--home">
          <article class="chart-panel chart-panel--wide"><header><div><span>今日</span><h3>患者就诊时段</h3></div><strong>{{ formatNumber(chartState.currentDayVisits.reduce((sum, row) => sum + numberValue(row.jzsl), 0)) }} 人</strong></header><div v-if="rowsHaveValues(chartState.currentDayVisits)" class="chart-canvas"><svg viewBox="0 0 600 220" role="img" aria-label="今日患者就诊时段柱状图"><line class="chart-axis" x1="0" y1="204" x2="600" y2="204" /><g v-for="(row, index) in chartState.currentDayVisits" :key="`${rowLabel(row)}-${index}`"><rect class="bar bar--teal" :x="index * (600 / chartState.currentDayVisits.length) + 10" :y="204 - barHeight(row, chartState.currentDayVisits) * 1.7" :width="Math.max(8, 520 / chartState.currentDayVisits.length)" :height="barHeight(row, chartState.currentDayVisits) * 1.7" rx="2" /><text :x="index * (600 / chartState.currentDayVisits.length) + 10" y="218">{{ rowLabel(row) }}</text></g></svg></div><div v-else class="chart-empty">{{ chartError('currentDayVisits') || '暂无今日就诊统计' }}</div></article>
          <article class="chart-panel"><header><div><span>近 30 天</span><h3>患者分级比例</h3></div><strong>{{ formatNumber(triageTotal) }} 人</strong></header><div v-if="rowsHaveValues(chartState.monthlyTriageLevels)" class="chart-canvas chart-canvas--donut"><svg viewBox="0 0 220 220" role="img" aria-label="近 30 天急诊患者分级比例"><circle class="donut-track" cx="110" cy="110" r="72" /><circle v-for="segment in triageSegments(chartState.monthlyTriageLevels)" :key="segment.name" class="donut-segment" cx="110" cy="110" r="72" :stroke="segment.color" :stroke-dasharray="`${segment.length * 4.52} 452`" :stroke-dashoffset="`${-segment.offset * 4.52}`" /></svg><div class="donut-label"><strong>{{ formatNumber(triageTotal) }}</strong><span>总人数</span></div><ul class="legend-list"><li v-for="segment in triageSegments(chartState.monthlyTriageLevels)" :key="`legend-${segment.name}`"><span :style="{backgroundColor: segment.color}" aria-hidden="true"></span>{{ segment.name }} <b>{{ formatNumber(segment.value) }}</b></li></ul></div><div v-else class="chart-empty">{{ chartError('monthlyTriageLevels') || '暂无分级统计' }}</div></article>
          <article class="chart-panel chart-panel--wide"><header><div><span>近 30 天</span><h3>急诊患者趋势</h3></div><strong>{{ trendVisits.length }} 个时点</strong></header><div v-if="rowsHaveValues(chartState.monthlyVisits)" class="chart-canvas"><svg viewBox="0 0 600 220" role="img" aria-label="近 30 天急诊患者趋势折线图"><line class="chart-axis" x1="0" y1="204" x2="600" y2="204" /><polyline class="line-path" :points="linePoints(chartState.monthlyVisits)" /><circle v-for="(row, index) in chartState.monthlyVisits" :key="`${rowLabel(row)}-${index}`" class="line-point" :cx="chartState.monthlyVisits.length === 1 ? 300 : index / (chartState.monthlyVisits.length - 1) * 600" :cy="180 - numberValue(row.jzsl) / maxValue(chartState.monthlyVisits) * 164" r="3" /></svg></div><div v-else class="chart-empty">{{ chartError('monthlyVisits') || '暂无趋势统计' }}</div></article>
        </div>
      </section>
    </template>

    <template v-else>
      <section class="screen-summary" aria-label="今日急诊核心指标">
        <article><span>日急诊人数</span><strong>{{ formatNumber(daySummary) }}</strong></article><article><span>月急诊人数</span><strong>{{ formatNumber(monthSummary) }}</strong></article><article><span>当日留观抢救</span><strong>{{ formatNumber(dayObservation) }}</strong></article><article><span>当月留观抢救</span><strong>{{ formatNumber(monthObservation) }}</strong></article>
      </section>
      <section class="chart-grid chart-grid--screen" aria-label="急诊大屏统计">
        <article class="chart-panel"><header><div><span>今日</span><h2>患者分级统计</h2></div><strong>{{ formatNumber(triageTotal) }} 人</strong></header><div v-if="rowsHaveValues(chartState.todayTriageLevels)" class="chart-canvas chart-canvas--donut"><svg viewBox="0 0 220 220" role="img" aria-label="今日急诊患者分级统计"><circle class="donut-track" cx="110" cy="110" r="72" /><circle v-for="segment in triageSegments(chartState.todayTriageLevels)" :key="segment.name" class="donut-segment" cx="110" cy="110" r="72" :stroke="segment.color" :stroke-dasharray="`${segment.length * 4.52} 452`" :stroke-dashoffset="`${-segment.offset * 4.52}`" /></svg><div class="donut-label"><strong>{{ formatNumber(triageTotal) }}</strong><span>今日总人数</span></div><ul class="legend-list"><li v-for="segment in triageSegments(chartState.todayTriageLevels)" :key="`screen-legend-${segment.name}`"><span :style="{backgroundColor: segment.color}" aria-hidden="true"></span>{{ segment.name }} <b>{{ formatNumber(segment.value) }}</b></li></ul></div><div v-else class="chart-empty">{{ chartError('todayTriageLevels') || '暂无今日分级统计' }}</div></article>
        <article class="chart-panel chart-panel--wide"><header><div><span>今日</span><h2>急诊科患者就诊统计</h2></div><strong>{{ formatNumber(chartState.currentDayVisits.reduce((sum, row) => sum + numberValue(row.jzsl), 0)) }} 人</strong></header><div v-if="rowsHaveValues(chartState.currentDayVisits)" class="chart-canvas"><svg viewBox="0 0 600 220" role="img" aria-label="今日急诊科患者就诊统计柱状图"><line class="chart-axis" x1="0" y1="204" x2="600" y2="204" /><g v-for="(row, index) in chartState.currentDayVisits" :key="`screen-bar-${rowLabel(row)}-${index}`"><rect class="bar bar--orange" :x="index * (600 / chartState.currentDayVisits.length) + 10" :y="204 - barHeight(row, chartState.currentDayVisits) * 1.7" :width="Math.max(8, 520 / chartState.currentDayVisits.length)" :height="barHeight(row, chartState.currentDayVisits) * 1.7" rx="2" /><text :x="index * (600 / chartState.currentDayVisits.length) + 10" y="218">{{ rowLabel(row) }}</text></g></svg></div><div v-else class="chart-empty">{{ chartError('currentDayVisits') || '暂无今日就诊统计' }}</div></article>
        <article class="chart-panel"><header><div><span>今日</span><h2>急诊间运营</h2></div><strong>实时</strong></header><div class="ops-grid"><div><span>分诊挂号</span><strong>{{ summaryValue('ghfenzhenrs') }}</strong></div><div><span>总挂号</span><strong>{{ summaryValue('ghzongrs') }}</strong></div><div><span>分诊率</span><strong>{{ summaryValue('fenzhenlv') }}%</strong></div><div><span>当日入观</span><strong>{{ summaryValue('drliuguanrs') }}</strong></div><div><span>当日入抢</span><strong>{{ summaryValue('drliuqiangrs') }}</strong></div><div><span>平均滞留</span><strong>{{ summaryValue('drzhiliusj') }} 小时</strong></div></div><div v-if="chartError('todayStats')" class="inline-error">{{ chartError('todayStats') }}</div></article>
        <article class="chart-panel chart-panel--wide"><header><div><span>今日 24 小时</span><h2>患者就诊趋势</h2></div><strong>{{ trendVisits.length }} 个时点</strong></header><div v-if="rowsHaveValues(chartState.todayHourlyVisits)" class="chart-canvas"><svg viewBox="0 0 600 220" role="img" aria-label="今日患者就诊趋势折线图"><line class="chart-axis" x1="0" y1="204" x2="600" y2="204" /><polyline class="line-path" :points="linePoints(chartState.todayHourlyVisits)" /><circle v-for="(row, index) in chartState.todayHourlyVisits" :key="`screen-point-${rowLabel(row)}-${index}`" class="line-point" :cx="chartState.todayHourlyVisits.length === 1 ? 300 : index / (chartState.todayHourlyVisits.length - 1) * 600" :cy="180 - numberValue(row.jzsl) / maxValue(chartState.todayHourlyVisits) * 164" r="3" /></svg></div><div v-else class="chart-empty">{{ chartError('todayHourlyVisits') || '暂无今日趋势统计' }}</div></article>
      </section>
    </template>
  </main>
</template>

<style scoped>
:global(body) { background: #f7f8f7; }
.emergency-page { --ink: #19313b; --muted: #60747a; --line: #d9e2df; --surface: #ffffff; --paper: #f7f8f7; --orange: #d56d4b; --teal: #2f8f87; min-height: 100%; padding: 26px clamp(18px, 4vw, 64px) 48px; color: var(--ink); background: var(--paper); }
.page-header, .home-intro, .section-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 24px; max-width: 1500px; margin: 0 auto; }
.page-header { align-items: center; min-height: 58px; border-bottom: 1px solid var(--line); }
.page-kicker, .section-kicker { margin: 0 0 8px; color: var(--orange); font-size: 11px; font-weight: 700; letter-spacing: .13em; }
h1, h2, h3, p { margin-top: 0; }
h1 { margin-bottom: 0; font-size: 22px; font-weight: 650; letter-spacing: 0; }
h2 { margin-bottom: 12px; font-size: 28px; font-weight: 650; letter-spacing: 0; line-height: 1.2; text-wrap: balance; }
h3 { margin: 4px 0 0; font-size: 16px; font-weight: 650; }
.header-actions { display: flex; align-items: center; gap: 8px; }
.live-state { display: inline-flex; align-items: center; gap: 7px; color: var(--muted); font-size: 12px; white-space: nowrap; }
.live-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--teal); }
.page-error, .inline-error { max-width: 1500px; margin: 18px auto 0; padding: 12px 14px; color: #9e392d; background: #fff3f0; border: 1px solid #efc8c0; font-size: 13px; }
.home-intro { align-items: end; padding: 72px 0 48px; }
.home-intro > div:first-child { max-width: 670px; }
.home-intro h2 { max-width: 14ch; font-size: clamp(30px, 4vw, 52px); letter-spacing: -.02em; }
.intro-copy { max-width: 58ch; margin: 0; color: var(--muted); font-size: 15px; line-height: 1.65; }
.intro-reading { min-width: 230px; padding: 18px 0 18px 24px; border-left: 1px solid var(--line); }
.intro-reading span, .intro-reading small { display: block; color: var(--muted); font-size: 12px; }
.intro-reading strong { display: block; margin: 6px 0; color: var(--ink); font-size: 62px; font-weight: 500; letter-spacing: -.04em; line-height: 1; font-variant-numeric: tabular-nums; }
.metric-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); max-width: 1500px; margin: 0 auto; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.metric-block { min-height: 136px; padding: 22px 24px 20px 0; border-right: 1px solid var(--line); }
.metric-block + .metric-block { padding-left: 24px; }
.metric-block:last-child { border-right: 0; }
.metric-block span, .metric-block small { display: block; color: var(--muted); font-size: 12px; }
.metric-block strong { display: block; margin: 18px 0 8px; font-size: 32px; font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; }
.metric-block--attention strong { color: var(--orange); }.metric-block--flow strong { color: var(--teal); }
.chart-section { max-width: 1500px; margin: 0 auto; padding-top: 64px; }
.section-heading { align-items: end; margin-bottom: 24px; }.section-heading > p { margin: 0 0 3px; color: var(--muted); font-size: 12px; }
.chart-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }.chart-grid--home .chart-panel--wide { grid-column: span 2; }
.chart-panel { min-height: 300px; padding: 22px 22px 18px; background: var(--surface); border: 1px solid var(--line); }.chart-panel header { display: flex; justify-content: space-between; gap: 16px; min-height: 42px; }.chart-panel header span { color: var(--orange); font-size: 11px; font-weight: 700; }.chart-panel header strong { color: var(--muted); font-size: 12px; font-weight: 500; white-space: nowrap; }
.chart-canvas { height: 220px; padding-top: 20px; }.chart-canvas svg { display: block; width: 100%; height: 100%; overflow: visible; }.chart-axis { stroke: var(--line); stroke-width: 1; }.bar { fill: var(--teal); }.bar--orange { fill: var(--orange); }.chart-canvas text { fill: var(--muted); font-size: 10px; }.line-path { fill: none; stroke: var(--teal); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }.line-point { fill: var(--surface); stroke: var(--teal); stroke-width: 2; }.chart-empty { display: grid; place-items: center; height: 220px; color: var(--muted); font-size: 13px; }
.chart-canvas--donut { position: relative; display: grid; grid-template-columns: 220px 1fr; align-items: center; gap: 14px; height: 220px; }.chart-canvas--donut svg { transform: rotate(-90deg); }.donut-track, .donut-segment { fill: none; stroke-width: 22; }.donut-track { stroke: #e6ecea; }.donut-segment { stroke-linecap: butt; }.donut-label { position: absolute; left: 110px; top: 108px; width: 100px; transform: translate(-50%, -50%); text-align: center; }.donut-label strong, .donut-label span { display: block; }.donut-label strong { font-size: 24px; font-variant-numeric: tabular-nums; }.donut-label span { color: var(--muted); font-size: 11px; }.legend-list { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; color: var(--muted); font-size: 12px; }.legend-list li { display: grid; grid-template-columns: 9px 1fr auto; align-items: center; gap: 7px; }.legend-list li > span { width: 9px; height: 9px; border-radius: 50%; }.legend-list b { color: var(--ink); font-weight: 600; }
.emergency-page--screen { --ink: #eef5f2; --muted: #94aaa8; --line: #2f494a; --surface: #102d32; --paper: #0a2026; --orange: #e5a25d; --teal: #55c2ae; min-height: 100vh; padding: 24px clamp(16px, 3vw, 48px) 38px; background: var(--paper); }.emergency-page--screen .page-header { border-color: var(--line); }.emergency-page--screen .page-header h1 { font-size: 24px; }.screen-summary { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); max-width: 1500px; margin: 28px auto 18px; border: 1px solid var(--line); }.screen-summary article { padding: 18px 22px; border-right: 1px solid var(--line); }.screen-summary article:last-child { border-right: 0; }.screen-summary span { display: block; color: var(--muted); font-size: 12px; }.screen-summary strong { display: block; margin-top: 10px; color: var(--orange); font-size: 34px; font-weight: 600; font-variant-numeric: tabular-nums; }.chart-grid--screen { max-width: 1500px; margin: 0 auto; }.emergency-page--screen .chart-panel { min-height: 310px; background: var(--surface); border-color: var(--line); }.emergency-page--screen .chart-panel--wide { grid-column: span 2; }.emergency-page--screen .bar--orange { fill: var(--orange); }.emergency-page--screen .bar--teal { fill: var(--teal); }.emergency-page--screen .donut-track { stroke: #1c4143; }.emergency-page--screen .line-path { stroke: var(--teal); }.emergency-page--screen .line-point { fill: var(--surface); stroke: var(--teal); }.ops-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin-top: 22px; border-top: 1px solid var(--line); }.ops-grid div { padding: 16px 14px 14px 0; border-bottom: 1px solid var(--line); }.ops-grid div:nth-child(even) { padding-left: 14px; border-left: 1px solid var(--line); }.ops-grid span { display: block; color: var(--muted); font-size: 11px; }.ops-grid strong { display: block; margin-top: 8px; color: var(--teal); font-size: 22px; font-weight: 600; font-variant-numeric: tabular-nums; }
@media (max-width: 900px) { .home-intro { display: block; padding-top: 48px; }.intro-reading { margin-top: 34px; padding-left: 0; border-left: 0; }.metric-grid, .screen-summary { grid-template-columns: repeat(2, minmax(0, 1fr)); }.metric-block:nth-child(2) { border-right: 0; }.metric-block:nth-child(n + 3) { border-top: 1px solid var(--line); }.chart-grid--home .chart-panel--wide, .emergency-page--screen .chart-panel--wide { grid-column: span 2; } }
@media (max-width: 620px) { .page-header, .section-heading { display: block; }.header-actions { justify-content: space-between; margin-top: 16px; }.page-header { padding-bottom: 16px; }.metric-grid, .chart-grid, .screen-summary { grid-template-columns: 1fr; }.metric-block, .metric-block + .metric-block { padding: 18px 0; border-right: 0; }.metric-block:nth-child(n + 2) { border-top: 1px solid var(--line); }.chart-grid--home .chart-panel--wide, .emergency-page--screen .chart-panel--wide { grid-column: span 1; }.chart-canvas--donut { grid-template-columns: 180px 1fr; gap: 6px; }.chart-canvas--donut svg { width: 180px; }.donut-label { left: 90px; }.screen-summary article { border-right: 0; border-bottom: 1px solid var(--line); }.screen-summary article:last-child { border-bottom: 0; }.emergency-page--screen .chart-panel { padding: 16px; } }
@media (prefers-reduced-motion: reduce) { * { scroll-behavior: auto !important; transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; } }
</style>
