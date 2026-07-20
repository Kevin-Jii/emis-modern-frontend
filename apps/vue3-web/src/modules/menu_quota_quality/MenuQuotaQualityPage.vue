<script setup lang="ts">
import {computed, nextTick, onMounted, reactive, ref, watch} from 'vue';
import {
  ElAlert,
  ElButton,
  ElDatePicker,
  ElEmpty,
  ElInput,
  ElInputNumber,
  ElOption,
  ElSelect,
  ElSkeleton,
  ElTable,
  ElTableColumn,
  ElTag,
  ElPagination,
  ElMessage
} from 'element-plus';
import {
  getQualityChartData,
  getQualityTableData,
  initQualityReport,
  QualityApiError,
  type QualityApiContext,
  type QualityChartDefinition,
  type QualityChartParameter,
  type QualityQuery,
  type QualityReportPage,
  type QualityRow,
  type QualitySearchOption
} from './menu-quota-quality-api';

type Props = {
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
};

const props = defineProps<Props>();

const DEFAULT_REPORT_CODE = 'QUALITY_INDICATOR';
const PAGE_SIZES = [15, 30, 70, 100];
const routeQuery = new URLSearchParams(window.location.search);
const reportCode = (routeQuery.get('baobiaobh') || routeQuery.get('reportCode') || routeQuery.get('report_code') || DEFAULT_REPORT_CODE).trim();
const apiContext = computed<QualityApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));

const pageData = ref<QualityReportPage>({});
const searchOptions = ref<QualitySearchOption[]>([]);
const queryForm = reactive<Record<string, string | number | undefined>>({});
const chartRows = ref<QualityRow[]>([]);
const tableRows = ref<QualityRow[]>([]);
const tableColumns = ref<string[]>([]);
const tableTotal = ref(0);
const pageNum = ref(1);
const pageSize = ref(PAGE_SIZES[0]);
const isLoading = ref(false);
const isTableLoading = ref(false);
const isExporting = ref(false);
const errorMessage = ref('');
const chartError = ref('');
const hasLoaded = ref(false);
const chartHost = ref<HTMLElement>();

const chartDefinition = computed<QualityChartDefinition>(() => pageData.value.rptTuBiaoxxes?.[0] || {});
const chartParameters = computed<QualityChartParameter[]>(() => chartDefinition.value.rptTuBiaoParmList || []);
const hasChart = computed(() => (pageData.value.rptTuBiaoxxes?.length || 0) > 0);
const hasTable = computed(() => isEnabled(pageData.value.liebiaobz));
const canExport = computed(() => isEnabled(pageData.value.daochubz) && hasTable.value);
const isServerPaged = computed(() => isEnabled(pageData.value.fenyebz));
const chartType = computed(() => chartTypeName(chartDefinition.value.tubiaolx));
const filteredSearchOptions = computed(() => [...searchOptions.value]
  .filter(option => option.ziduanmc)
  .sort((left, right) => Number(left.xuhao || 0) - Number(right.xuhao || 0)));
const displayColumns = computed(() => tableColumns.value.length ? tableColumns.value : ['暂无字段']);
const chartModel = computed(() => buildChartModel(chartRows.value, chartParameters.value, chartType.value));

function isEnabled(value: unknown) {
  return value === 1 || value === '1' || value === true;
}

function chartTypeName(value: unknown) {
  const type = String(value ?? '3');
  return ({'1': 'line', '2': 'pie', '3': 'bar', '4': 'scatter', '5': 'gauge', '6': 'candlestick', '7': 'funnel'} as Record<string, string>)[type] || 'bar';
}

function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function errorText(error: unknown, fallback: string) {
  if (error instanceof QualityApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

function readValue(row: QualityRow, key: string) {
  const value = row[key];
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function rowKey(row: QualityRow, index: number) {
  return String(row.ROW_ID ?? row.id ?? row.ID ?? row.seq ?? (JSON.stringify(row) || index));
}

function setDefaultQuery(options: QualitySearchOption[]) {
  Object.keys(queryForm).forEach(key => delete queryForm[key]);
  queryForm.BEGINTIME = today();
  queryForm.ENDTIME = today();
  options.forEach(option => {
    const field = option.ziduanmc;
    if (!field) return;
    if (option.tiaojianlx === '4' && option.morenzhi !== undefined && option.morenzhi !== null) {
      queryForm[field] = option.morenzhi;
    }
  });
}

function querySnapshot(): QualityQuery {
  return Object.fromEntries(Object.entries(queryForm)
    .filter(([, value]) => value !== undefined && value !== '')) as QualityQuery;
}

function tableKeys(rows: QualityRow[]) {
  const keys = new Set<string>();
  rows.forEach(row => Object.keys(row).forEach(key => {
    if (key !== 'ROW_ID') keys.add(key);
  }));
  return [...keys];
}

function numberValue(value: unknown) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const text = String(value ?? '').trim();
  const firstPart = text.includes('/') ? text.slice(0, text.indexOf('/')) : text;
  const matched = firstPart.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
  return matched ? Number(matched[0]) : 0;
}

function buildChartModel(rows: QualityRow[], parameters: QualityChartParameter[], type: string) {
  const xParameter = parameters.find(parameter => parameter.xszType === 'X');
  const seriesParameters = parameters.filter(parameter => parameter.xszType === 'S');
  const xKey = xParameter?.xszKey;
  const series = seriesParameters.length ? seriesParameters : inferSeries(rows, xKey);
  if (type === 'pie') {
    const labelKey = xKey || firstTextKey(rows);
    const valueKey = series[0]?.xszKey || firstNumericKey(rows, labelKey);
    return {
      labels: rows.map(row => readValue(row, labelKey || '') || '未命名'),
      series: [{name: series[0]?.xszShowname || valueKey || '数值', values: rows.map(row => numberValue(row[valueKey || '']))}],
      pie: true
    };
  }
  const labels = rows.map(row => readValue(row, xKey || firstTextKey(rows) || '') || '未命名');
  return {
    labels,
    series: series.map(parameter => ({
      name: parameter.xszShowname || parameter.xszKey || '数值',
      values: rows.map(row => numberValue(row[parameter.xszKey || '']))
    })),
    pie: false
  };
}

function inferSeries(rows: QualityRow[], xKey?: string) {
  const keys = new Set<string>();
  rows.forEach(row => Object.keys(row).forEach(key => {
    if (key !== xKey && key !== 'ROW_ID' && typeof row[key] !== 'object' && numberValue(row[key]) !== 0) keys.add(key);
  }));
  return [...keys].map(key => ({xszKey: key, xszShowname: key}));
}

function firstTextKey(rows: QualityRow[]) {
  const row = rows[0];
  return row ? Object.keys(row).find(key => key !== 'ROW_ID' && Number.isNaN(Number(row[key]))) : undefined;
}

function firstNumericKey(rows: QualityRow[], excluded?: string) {
  const row = rows[0];
  return row ? Object.keys(row).find(key => key !== excluded && key !== 'ROW_ID' && !Number.isNaN(Number(row[key]))) : undefined;
}

function chartX(index: number, count: number) {
  return count <= 1 ? 400 : 74 + index * (652 / (count - 1));
}

function chartY(value: number, max: number, min: number) {
  const range = max - min || 1;
  return 304 - ((value - min) / range) * 240;
}

function linePoints(values: number[], max: number, min: number) {
  return values.map((value, index) => `${chartX(index, values.length)},${chartY(value, max, min)}`).join(' ');
}

function maxValue() {
  return Math.max(1, ...chartModel.value.series.flatMap(series => series.values));
}

function minValue() {
  return Math.min(0, ...chartModel.value.series.flatMap(series => series.values));
}

function yLabel(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function pieSlicePath(index: number, total: number, start: number, end: number) {
  const cx = 260;
  const cy = 190;
  const radius = 118;
  const point = (angle: number) => [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
  const [startX, startY] = point(start);
  const [endX, endY] = point(end);
  const largeArc = end - start > Math.PI ? 1 : 0;
  return `M ${cx} ${cy} L ${startX} ${startY} A ${radius} ${radius} 0 ${largeArc} 1 ${endX} ${endY} Z`;
}

function pieColor(index: number) {
  return ['#168c8c', '#e28a33', '#4f6f8f', '#9e5b75', '#6c8a55', '#7c6f9f'][index % 6];
}

function formatNumber(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function csvCell(value: unknown) {
  const text = value === null || value === undefined ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCsv(rows: QualityRow[], columns: string[]) {
  const csv = [columns, ...rows.map(row => columns.map(column => row[column]))]
    .map(row => row.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], {type: 'text/csv;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${chartDefinition.value.tubiaomc || '指标质量'}-导出结果.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

async function loadTable() {
  if (!props.projectId) return;
  isTableLoading.value = true;
  try {
    const result = await getQualityTableData(apiContext.value, reportCode, querySnapshot(), {
      isNeedPage: isServerPaged.value,
      pageNum: pageNum.value,
      pageSize: pageSize.value
    });
    tableRows.value = result.rows;
    tableTotal.value = result.total;
    tableColumns.value = tableKeys(result.rows);
  } catch (error) {
    tableRows.value = [];
    tableTotal.value = 0;
    errorMessage.value = errorText(error, '指标质量表格加载失败');
  } finally {
    isTableLoading.value = false;
  }
}

async function loadChart() {
  if (!props.projectId || !hasChart.value) return;
  chartError.value = '';
  try {
    const result = await getQualityChartData(apiContext.value, reportCode, querySnapshot());
    const value = result[reportCode] ?? Object.values(result)[0] ?? [];
    chartRows.value = Array.isArray(value) ? value.filter(item => item && typeof item === 'object') as QualityRow[] : [];
  } catch (error) {
    chartRows.value = [];
    chartError.value = errorText(error, '指标质量图表加载失败');
  }
}

async function search() {
  if (!props.projectId) {
    errorMessage.value = '当前菜单未提供项目 ID，无法加载指标质量数据';
    return;
  }
  pageNum.value = 1;
  errorMessage.value = '';
  isLoading.value = true;
  await Promise.all([loadTable(), loadChart()]);
  isLoading.value = false;
  hasLoaded.value = true;
  await nextTick();
  window.dispatchEvent(new Event('resize'));
}

async function initialize() {
  if (!props.projectId) {
    errorMessage.value = '当前菜单未提供项目 ID，页面不会发起业务请求';
    return;
  }
  isLoading.value = true;
  errorMessage.value = '';
  try {
    pageData.value = await initQualityReport(apiContext.value, reportCode);
    searchOptions.value = pageData.value.rptChaXunTjList || [];
    setDefaultQuery(searchOptions.value);
    await search();
  } catch (error) {
    pageData.value = {};
    searchOptions.value = [];
    errorMessage.value = errorText(error, '指标质量页面初始化失败');
  } finally {
    isLoading.value = false;
  }
}

async function exportRows() {
  if (isExporting.value || !canExport.value) return;
  isExporting.value = true;
  try {
    const result = await getQualityTableData(apiContext.value, reportCode, querySnapshot(), {
      isNeedPage: false,
      pageNum: 1,
      pageSize: tableTotal.value || pageSize.value
    });
    const columns = tableColumns.value.length ? tableColumns.value : tableKeys(result.rows);
    if (!result.rows.length || !columns.length) {
      ElMessage.warning('无导出数据，请确认查询条件');
      return;
    }
    downloadCsv(result.rows, columns);
    ElMessage.success(`已导出 ${result.rows.length} 条记录`);
  } catch (error) {
    errorMessage.value = errorText(error, '指标质量数据导出失败');
  } finally {
    isExporting.value = false;
  }
}

function handlePageChange(value: number) {
  pageNum.value = value;
  void loadTable();
}

function handlePageSizeChange(value: number) {
  pageSize.value = value;
  pageNum.value = 1;
  void loadTable();
}

function optionLabel(option: QualitySearchOption) {
  return option.tishimc || option.ziduanmc || '查询条件';
}

function selectOptions(option: QualitySearchOption) {
  return option.selectValue || [];
}

function isDateOption(option: QualitySearchOption) {
  return ['2', '5', '6'].includes(String(option.tiaojianlx));
}

function isNumberOption(option: QualitySearchOption) {
  return String(option.tiaojianlx) === '3';
}

function isSelectOption(option: QualitySearchOption) {
  return String(option.tiaojianlx) === '4';
}

function isTextOption(option: QualitySearchOption) {
  return !isDateOption(option) && !isNumberOption(option) && !isSelectOption(option);
}

function numberQueryValue(field: string) {
  const value = queryForm[field];
  return typeof value === 'number' ? value : value === undefined || value === '' ? undefined : Number(value);
}

function updateNumberQueryValue(field: string, value: number | undefined) {
  queryForm[field] = value;
}

function selectOptionValue(option: {INFOCODE?: string | number}) {
  return option.INFOCODE ?? '';
}

watch(() => [props.projectId, props.accessToken], () => {
  void initialize();
});

onMounted(() => {
  void initialize();
});
</script>

<template>
  <section ref="chartHost" class="menu-quota-quality-page">
    <header class="quality-header">
      <div class="quality-header-meta">
        <ElTag type="info" effect="plain">{{ reportCode }}</ElTag>
        <ElButton :loading="isLoading" @click="initialize">刷新</ElButton>
      </div>
    </header>

    <ElAlert v-if="errorMessage" class="quality-alert" type="error" :closable="false" :title="errorMessage" />
    <ElAlert v-else-if="!projectId" class="quality-alert" type="warning" :closable="false" title="未获取项目上下文，页面不会发起业务请求" />

    <form v-if="filteredSearchOptions.length" class="quality-filters" @submit.prevent="search">
      <label v-for="option in filteredSearchOptions" :key="option.ziduanmc" class="quality-filter-field">
        <span>{{ optionLabel(option) }}</span>
        <ElDatePicker v-if="isDateOption(option)" v-model="queryForm[option.ziduanmc!]" type="date" value-format="YYYY-MM-DD" clearable />
        <ElInputNumber v-else-if="isNumberOption(option)" :model-value="numberQueryValue(option.ziduanmc!)" :controls="false" @update:model-value="value => updateNumberQueryValue(option.ziduanmc!, value ?? undefined)" />
        <ElSelect v-else-if="isSelectOption(option)" v-model="queryForm[option.ziduanmc!]" clearable>
          <ElOption v-for="selectOption in selectOptions(option)" :key="String(selectOption.INFOCODE)" :label="String(selectOption.INFO ?? '')" :value="selectOptionValue(selectOption)" />
        </ElSelect>
        <ElInput v-else-if="isTextOption(option)" v-model="queryForm[option.ziduanmc!]" clearable />
      </label>
      <div class="quality-filter-actions">
        <ElButton native-type="submit" type="primary" :loading="isLoading">查询</ElButton>
      </div>
    </form>

    <div class="quality-workspace" :class="{'quality-workspace--table-only': !hasChart || !hasTable}">
      <section v-if="hasChart" class="quality-chart-panel" aria-label="指标质量图表">
        <header class="panel-heading">
          <div>
            <h2>{{ chartDefinition.tubiaomc || '指标趋势' }}</h2>
            <span>{{ chartType }} · {{ chartRows.length }} 个数据点</span>
          </div>
          <ElTag effect="plain">图表</ElTag>
        </header>
        <ElAlert v-if="chartError" class="panel-alert" type="error" :closable="false" :title="chartError" />
        <ElSkeleton v-else-if="isLoading && !chartRows.length" :rows="8" animated />
        <ElEmpty v-else-if="!chartRows.length" description="接口未返回图表数据" />
        <div v-else-if="chartModel.pie" class="quality-pie-chart">
          <svg viewBox="0 0 720 380" role="img" :aria-label="chartDefinition.tubiaomc || '指标质量饼图'">
            <path v-for="(slice, index) in chartModel.series[0].values" :key="`${slice}-${index}`" :d="pieSlicePath(index, chartModel.series[0].values.length, chartModel.series[0].values.slice(0, index).reduce((sum, value) => sum + value, 0) / Math.max(1, chartModel.series[0].values.reduce((sum, value) => sum + value, 0)) * Math.PI * 2 - Math.PI / 2, chartModel.series[0].values.slice(0, index + 1).reduce((sum, value) => sum + value, 0) / Math.max(1, chartModel.series[0].values.reduce((sum, value) => sum + value, 0)) * Math.PI * 2 - Math.PI / 2)" :fill="pieColor(index)" stroke="#fff" stroke-width="2" />
            <g v-for="(label, index) in chartModel.labels" :key="`${label}-${index}`" transform="translate(440, 30)">
              <rect :y="index * 28" width="12" height="12" :fill="pieColor(index)" rx="2" />
              <text x="22" :y="index * 28 + 11">{{ label }} · {{ formatNumber(chartModel.series[0].values[index]) }}</text>
            </g>
          </svg>
        </div>
        <div v-else class="quality-axis-chart">
          <svg viewBox="0 0 800 380" role="img" :aria-label="chartDefinition.tubiaomc || '指标质量图表'">
            <line v-for="tick in 5" :key="`grid-${tick}`" x1="72" :y1="64 + (tick - 1) * 60" x2="744" :y2="64 + (tick - 1) * 60" class="chart-grid-line" />
            <text v-for="tick in 5" :key="`label-${tick}`" x="60" :y="68 + (tick - 1) * 60" text-anchor="end" class="chart-axis-label">{{ yLabel(maxValue() - (maxValue() - minValue()) * (tick - 1) / 4) }}</text>
            <template v-for="(series, seriesIndex) in chartModel.series" :key="series.name">
              <polyline v-if="chartType === 'line' || chartType === 'scatter'" :points="linePoints(series.values, maxValue(), minValue())" fill="none" :stroke="pieColor(seriesIndex)" stroke-width="3" stroke-linejoin="round" />
              <circle v-if="chartType === 'line' || chartType === 'scatter'" v-for="(value, index) in series.values" :key="`${series.name}-${index}`" :cx="chartX(index, series.values.length)" :cy="chartY(value, maxValue(), minValue())" r="4" :fill="pieColor(seriesIndex)" />
              <rect v-if="chartType !== 'line' && chartType !== 'scatter'" v-for="(value, index) in series.values" :key="`${series.name}-${index}`" :x="chartX(index, series.values.length) - Math.max(8, 18 / chartModel.series.length) + seriesIndex * (Math.max(8, 18 / chartModel.series.length) * 2 / chartModel.series.length)" :y="chartY(Math.max(0, value), maxValue(), minValue())" :width="Math.max(8, 18 / chartModel.series.length)" :height="Math.abs(chartY(value, maxValue(), minValue()) - chartY(0, maxValue(), minValue()))" :fill="pieColor(seriesIndex)" rx="2" />
            </template>
            <text v-for="(label, index) in chartModel.labels" :key="`x-${label}-${index}`" :x="chartX(index, chartModel.labels.length)" y="338" text-anchor="middle" class="chart-axis-label">{{ label }}</text>
          </svg>
          <div class="quality-chart-legend"><span v-for="(series, index) in chartModel.series" :key="series.name"><i :style="{backgroundColor: pieColor(index)}" />{{ series.name }}</span></div>
        </div>
      </section>

      <section v-if="hasTable" class="quality-table-panel" aria-label="指标质量明细">
        <header class="panel-heading">
          <div><h2>明细数据</h2><span>{{ tableTotal ? `共 ${tableTotal} 条` : '服务端明细' }}</span></div>
          <ElButton v-if="canExport" size="small" :loading="isExporting" @click="exportRows">导出 CSV</ElButton>
        </header>
        <div class="quality-table-wrap">
          <ElSkeleton v-if="isTableLoading && !tableRows.length" :rows="8" animated />
          <ElTable v-else-if="tableRows.length" :data="tableRows" :row-key="rowKey" border stripe size="small" height="100%" :empty-text="errorMessage ? '接口请求失败' : '暂无数据'">
            <ElTableColumn type="index" label="#" width="52" align="center" />
            <ElTableColumn v-for="column in displayColumns" :key="column" :prop="column" :label="column" min-width="140" show-overflow-tooltip>
              <template #default="{row}">{{ readValue(row, column) }}</template>
            </ElTableColumn>
          </ElTable>
          <ElEmpty v-else description="接口未返回明细数据" />
          <div v-if="isTableLoading && tableRows.length" class="quality-table-loading" role="status">正在刷新数据...</div>
        </div>
        <ElPagination v-if="isServerPaged && tableTotal" class="quality-pagination" background layout="total, sizes, prev, pager, next" :total="tableTotal" :page-size="pageSize" :current-page="pageNum" :page-sizes="PAGE_SIZES" @current-change="handlePageChange" @size-change="handlePageSizeChange" />
      </section>
    </div>

    <footer class="quality-footer"><span v-if="hasLoaded">数据由当前项目质量接口实时返回</span><span>页面访问权限由认证菜单会话控制</span></footer>
  </section>
</template>

<style scoped>
.menu-quota-quality-page { display: flex; min-width: 0; min-height: 100%; flex-direction: column; color: #172033; background: #f4f7f8; }
.quality-header, .quality-filters, .quality-footer { flex: 0 0 auto; background: #fff; }
.quality-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; padding: 18px 22px 14px; border-bottom: 1px solid #dce5e7; }
.quality-header-meta { display: flex; align-items: center; flex: 0 0 auto; gap: 10px; }
.quality-alert { margin: 12px 22px 0; }
.quality-filters { display: flex; align-items: end; gap: 12px; flex-wrap: wrap; padding: 12px 22px; border-bottom: 1px solid #dce5e7; }
.quality-filter-field { display: grid; min-width: 180px; gap: 5px; color: #344054; font-size: 12px; font-weight: 600; }
.quality-filter-field :deep(.el-input), .quality-filter-field :deep(.el-input-number), .quality-filter-field :deep(.el-select), .quality-filter-field :deep(.el-date-editor) { width: 100%; }
.quality-filter-actions { min-height: 32px; }
.quality-workspace { display: grid; min-width: 0; min-height: 360px; flex: 1 1 auto; grid-template-columns: minmax(0, 1.25fr) minmax(360px, .75fr); gap: 12px; padding: 12px 18px 0; }
.quality-workspace--table-only { grid-template-columns: minmax(0, 1fr); }
.quality-chart-panel, .quality-table-panel { display: flex; min-width: 0; min-height: 0; flex-direction: column; border: 1px solid #dce5e7; background: #fff; }
.panel-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; min-height: 58px; padding: 11px 14px; border-bottom: 1px solid #e7eef0; }
.panel-heading h2 { margin: 0; font-size: 15px; font-weight: 650; line-height: 22px; }
.panel-heading span { display: block; margin-top: 2px; color: #667482; font-size: 12px; }
.panel-alert { margin: 12px; }
.quality-axis-chart, .quality-pie-chart { min-height: 300px; flex: 1 1 auto; padding: 14px; }
.quality-axis-chart svg, .quality-pie-chart svg { display: block; width: 100%; height: 100%; min-height: 280px; }
.chart-grid-line { stroke: #e7eef0; stroke-width: 1; }
.chart-axis-label { fill: #667482; font-size: 11px; }
.quality-chart-legend { display: flex; gap: 12px; flex-wrap: wrap; padding: 0 10px; color: #526173; font-size: 12px; }
.quality-chart-legend span { display: inline-flex; align-items: center; gap: 5px; }
.quality-chart-legend i { width: 9px; height: 9px; border-radius: 2px; }
.quality-pie-chart text { fill: #526173; font-size: 12px; }
.quality-table-wrap { position: relative; min-height: 260px; flex: 1 1 auto; overflow: hidden; }
.quality-table-wrap :deep(.el-table) { height: 100%; }
.quality-table-wrap :deep(.el-skeleton) { padding: 18px; }
.quality-table-wrap :deep(.el-empty) { height: 100%; padding: 50px 0; }
.quality-table-loading { position: absolute; inset: 0; display: grid; place-items: center; color: #526173; font-size: 13px; background: rgb(255 255 255 / 76%); }
.quality-pagination { justify-content: flex-end; padding: 10px 12px; border-top: 1px solid #e7eef0; }
.quality-footer { display: flex; justify-content: space-between; gap: 12px; padding: 10px 22px 12px; color: #667482; font-size: 12px; }
@media (max-width: 980px) { .quality-workspace { grid-template-columns: minmax(0, 1fr); } .quality-chart-panel { min-height: 390px; } }
@media (max-width: 640px) { .quality-header, .quality-footer { flex-direction: column; } .quality-header { padding: 14px; } .quality-filters { padding: 10px 14px; } .quality-filter-field { min-width: min(100%, 240px); flex: 1 1 180px; } .quality-workspace { padding: 10px 10px 0; } .quality-footer { padding: 10px 14px; } .quality-table-panel { min-width: 0; } .quality-pagination { overflow-x: auto; } }
@media (prefers-reduced-motion: reduce) { .menu-quota-quality-page :deep(*) { transition-duration: .01ms; animation-duration: .01ms; } }
</style>
