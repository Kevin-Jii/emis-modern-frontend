<script setup lang="ts">
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CopyDocument,
  Refresh,
  Search,
  Select,
  Setting,
  Upload
} from '@element-plus/icons-vue';
import {
  ElAlert,
  ElButton,
  ElCheckbox,
  ElDatePicker,
  ElEmpty,
  ElInput,
  ElOption,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTag
} from 'element-plus';
import {rowIdentity, type NurseSchedulingProps} from './composables/nurse-scheduling-shared';
import {useNurseSchedulingState} from './composables/nurse-scheduling-use-state';
import {useNurseSchedulingWeek} from './composables/nurse-scheduling-use-week';
import {useNurseSchedulingEditing} from './composables/nurse-scheduling-use-editing';

const props = defineProps<NurseSchedulingProps>();

const scheduleState = useNurseSchedulingState(props);
const {
  weekPicker, scheduleRows, shiftOptions, permissions, keyword, departmentFilter, selectedRows,
  batchDay, batchShiftCode, batchOnlyEmpty, isLoading, isSaving, isCopying, errorMessage,
  weekDays, weekRangeLabel, departments, filteredRows, hasShiftDictionary, isDirty, canSave,
  assignmentCount, unassignedCount, nightShiftCount, leaveCount, dailyCoverage,
  consecutiveNightWarnings, hasScheduleData, scheduleStatus
} = scheduleState;

const scheduleWeek = useNurseSchedulingWeek(props, scheduleState);
const {loadWeek, moveWeek, chooseWeek, goCurrentWeek, refreshWeek, openShiftMaintenance} = scheduleWeek;

const {
  updateAssignment, shiftTone, shiftTime, applyBatchSchedule, restoreChanges, copyPreviousWeek,
  saveSchedule
} = useNurseSchedulingEditing(scheduleState, scheduleWeek);
</script>

<template>
  <section class="nurse-scheduling-page">
    <header class="schedule-header">
      <div class="schedule-heading">
        <div class="schedule-title-row">
          <h1>护士排班</h1>
          <ElTag v-if="isDirty" type="warning" effect="plain" size="small">未保存</ElTag>
        </div>
        <p>按周维护护理人员班次与出勤安排</p>
      </div>
      <div class="schedule-header-actions">
        <ElButton :icon="Setting" @click="openShiftMaintenance">班次维护</ElButton>
        <ElButton :icon="CopyDocument" :loading="isCopying" :disabled="!permissions.update || !hasScheduleData || !hasShiftDictionary" @click="copyPreviousWeek">复制上周</ElButton>
        <ElButton :icon="Refresh" :loading="isLoading" @click="refreshWeek">刷新</ElButton>
        <ElButton type="primary" :icon="Upload" :loading="isSaving" :disabled="!canSave" @click="saveSchedule">保存排班</ElButton>
      </div>
    </header>

    <div class="schedule-period-bar">
      <div class="week-navigation" aria-label="排班周选择">
        <ElButton :icon="ArrowLeft" circle title="上一周" aria-label="上一周" @click="moveWeek(-1)" />
        <div class="week-current">
          <Calendar aria-hidden="true" />
          <span><strong>{{ weekRangeLabel }}</strong><small>{{ scheduleStatus }}</small></span>
        </div>
        <ElButton :icon="ArrowRight" circle title="下一周" aria-label="下一周" @click="moveWeek(1)" />
        <ElDatePicker
          v-model="weekPicker"
          class="week-date-picker"
          type="date"
          :clearable="false"
          format="YYYY-MM-DD"
          aria-label="选择排班周内日期"
          @change="chooseWeek"
        />
        <ElButton @click="goCurrentWeek">本周</ElButton>
      </div>
      <div class="schedule-filters" aria-label="排班筛选">
        <ElSelect v-model="departmentFilter" clearable placeholder="全部科室" class="department-filter">
          <ElOption v-for="department in departments" :key="department" :label="department" :value="department" />
        </ElSelect>
        <ElInput v-model="keyword" clearable :prefix-icon="Search" placeholder="搜索姓名、工号或岗位" class="staff-search" />
        <span class="filter-result">{{ filteredRows.length }}/{{ scheduleRows.length }} 人</span>
      </div>
    </div>

    <div v-if="hasScheduleData" class="schedule-overview" aria-label="本周排班概览">
      <dl class="overview-totals">
        <div><dt>排班人员</dt><dd>{{ scheduleRows.length }}</dd></div>
        <div><dt>已排班次</dt><dd>{{ assignmentCount }}</dd></div>
        <div><dt>待排班次</dt><dd :class="{'has-attention': unassignedCount > 0}">{{ unassignedCount }}</dd></div>
        <div><dt>夜班</dt><dd>{{ nightShiftCount }}</dd></div>
        <div><dt>请假</dt><dd>{{ leaveCount }}</dd></div>
        <div><dt>夜班提醒</dt><dd :class="{'has-attention': consecutiveNightWarnings > 0}">{{ consecutiveNightWarnings }}</dd></div>
      </dl>
      <div class="daily-coverage" aria-label="每日在岗人数">
        <div v-for="coverage in dailyCoverage" :key="coverage.date">
          <span>{{ coverage.weekday }}</span>
          <strong>{{ coverage.working }}<small> 在岗</small></strong>
          <small><span>{{ coverage.rest }}休</span><span>{{ coverage.leave }}假</span><span>{{ coverage.unassigned }}未</span></small>
        </div>
      </div>
    </div>

    <ElAlert
      v-if="errorMessage"
      class="schedule-alert"
      type="error"
      :closable="false"
      :title="errorMessage"
      show-icon
    >
      <template #default>
        <ElButton link type="primary" @click="loadWeek()">重新加载</ElButton>
      </template>
    </ElAlert>

    <ElAlert
      v-else-if="hasScheduleData && !isLoading && !hasShiftDictionary"
      class="schedule-alert"
      type="warning"
      :closable="false"
      title="当前项目尚未配置启用班次，请先在班次维护中新增并启用班次"
      show-icon
    >
      <template #default>
        <ElButton link type="primary" @click="openShiftMaintenance">前往班次维护</ElButton>
      </template>
    </ElAlert>

    <div v-if="selectedRows.length" class="batch-toolbar" aria-label="批量排班">
      <span class="batch-selection"><Select aria-hidden="true" />已选择 {{ selectedRows.length }} 人</span>
      <ElSelect v-model="batchDay" class="batch-day" aria-label="批量排班日期">
        <ElOption label="整周" value="all" />
        <ElOption v-for="day in weekDays" :key="day.date" :label="`${day.weekday} ${day.displayDate}`" :value="day.date" />
      </ElSelect>
      <ElSelect v-model="batchShiftCode" clearable class="batch-shift" placeholder="选择班次" aria-label="批量排班班次">
        <ElOption v-for="shift in shiftOptions" :key="shift.code" :label="shift.name" :value="shift.code">
          <span class="shift-option"><i :class="shiftTone(shift.code)"></i><strong>{{ shift.name }}</strong><small>{{ shiftTime(shift) }}</small></span>
        </ElOption>
      </ElSelect>
      <ElCheckbox v-model="batchOnlyEmpty">仅填空班</ElCheckbox>
      <ElButton type="primary" plain :disabled="!hasShiftDictionary" @click="applyBatchSchedule">应用</ElButton>
    </div>

    <div class="schedule-content">
      <div v-if="isLoading && !scheduleRows.length" class="schedule-skeleton" aria-label="正在加载排班">
        <span v-for="index in 56" :key="index"></span>
      </div>

      <ElEmpty
        v-else-if="!scheduleRows.length"
        :description="errorMessage ? '排班数据暂不可用' : '当前周暂无可排班人员'"
      >
        <ElButton v-if="!errorMessage" :icon="Refresh" @click="loadWeek()">刷新排班</ElButton>
      </ElEmpty>

      <ElTable
        v-else
        :data="filteredRows"
        :row-key="rowIdentity"
        height="100%"
        class="schedule-table"
        empty-text="没有符合筛选条件的人员"
        @selection-change="selectedRows = $event"
      >
        <ElTableColumn type="selection" width="40" fixed reserve-selection />
        <ElTableColumn label="护理人员" width="156" fixed>
          <template #default="scope">
            <div class="nurse-cell">
              <span class="nurse-avatar">{{ scope.row.empName.slice(-1) || '?' }}</span>
              <span class="nurse-copy">
                <strong>{{ scope.row.empName || '未命名人员' }}</strong>
                <small>{{ scope.row.empId || '无工号' }}</small>
              </span>
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn label="岗位" width="96" fixed show-overflow-tooltip>
          <template #default="scope">
            <span class="position-cell">{{ scope.row.position || scope.row.hierarchy || '未配置' }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn
          v-for="day in weekDays"
          :key="day.date"
          :label="day.weekday"
          width="98"
          :class-name="day.isWeekend ? 'weekend-column' : ''"
          :label-class-name="day.isWeekend ? 'weekend-column' : ''"
        >
          <template #header>
            <div class="day-heading" :class="{'is-today': day.isToday}">
              <strong>{{ day.weekday }}</strong>
              <small>{{ day.displayDate }}</small>
              <span v-if="day.isToday">今天</span>
            </div>
          </template>
          <template #default="scope">
            <ElSelect
              :model-value="scope.row.assignments[day.date] || ''"
              clearable
              :disabled="!permissions.update || !hasShiftDictionary"
              :class="['schedule-cell-select', shiftTone(scope.row.assignments[day.date] || '')]"
              placeholder="未排"
              :aria-label="`${scope.row.empName}${day.weekday}班次`"
              @update:model-value="updateAssignment(scope.row, day.date, $event)"
            >
              <ElOption v-for="shift in shiftOptions" :key="shift.code" :label="shift.name" :value="shift.code">
                <span class="shift-option"><i :class="shiftTone(shift.code)"></i><strong>{{ shift.name }}</strong><small>{{ shiftTime(shift) }}</small></span>
              </ElOption>
            </ElSelect>
          </template>
        </ElTableColumn>
        <ElTableColumn label="周班次" width="64" fixed="right" align="center">
          <template #default="scope">
            <strong class="weekly-count">{{ weekDays.filter(day => scope.row.assignments[day.date]).length }}</strong>
          </template>
        </ElTableColumn>
      </ElTable>
    </div>

    <footer class="schedule-footer">
      <div class="shift-legend" aria-label="班次图例">
        <span v-for="shift in shiftOptions" :key="shift.code"><i :class="shiftTone(shift.code)"></i>{{ shift.name }}<small v-if="shiftTime(shift)">{{ shiftTime(shift) }}</small></span>
        <span v-if="!shiftOptions.length" class="legend-empty">尚未配置启用班次</span>
      </div>
      <div class="footer-actions">
        <span v-if="isDirty" role="status">修改尚未保存</span>
        <ElButton v-if="isDirty" @click="restoreChanges">撤销修改</ElButton>
        <ElButton type="primary" :loading="isSaving" :disabled="!canSave" @click="saveSchedule">保存排班</ElButton>
      </div>
    </footer>
  </section>
</template>

<style scoped>
.nurse-scheduling-page {
  display: flex;
  height: 100%;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  color: #1e3440;
  background: #f3f6f8;
  --schedule-accent: #087f78;
  --schedule-accent-soft: #e7f5f3;
  --schedule-line: #dbe4e8;
}

.schedule-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 16px 22px 14px;
  border-bottom: 1px solid var(--schedule-line);
  background: #fff;
}

.schedule-title-row,
.schedule-header-actions,
.week-navigation,
.schedule-filters,
.batch-toolbar,
.footer-actions,
.shift-legend {
  display: flex;
  align-items: center;
}

.schedule-title-row { gap: 9px; }
.schedule-heading h1 { margin: 0; color: #17323e; font-size: 20px; line-height: 1.25; letter-spacing: 0; }
.schedule-heading p { margin: 4px 0 0; color: #61737c; font-size: 12px; }
.schedule-header-actions { gap: 8px; }

.schedule-period-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 22px;
  border-bottom: 1px solid var(--schedule-line);
  background: #fff;
}

.week-navigation { gap: 7px; min-width: 0; }
.week-current { display: flex; min-width: 194px; align-items: center; gap: 9px; padding: 0 5px; }
.week-current > svg { width: 18px; height: 18px; flex: 0 0 auto; color: var(--schedule-accent); }
.week-current > span { display: grid; min-width: 0; gap: 2px; }
.week-current strong { color: #213b47; font-size: 13px; white-space: nowrap; }
.week-current small { color: #71828a; font-size: 11px; }
.week-date-picker { width: 132px; }
.schedule-filters { justify-content: flex-end; gap: 8px; }
.department-filter { width: 132px; }
.staff-search { width: 220px; }
.filter-result { min-width: 52px; color: #60747e; font-size: 12px; text-align: right; white-space: nowrap; }

.schedule-overview {
  display: grid;
  grid-template-columns: minmax(480px, .8fr) minmax(520px, 1.2fr);
  gap: 18px;
  padding: 12px 22px;
  border-bottom: 1px solid var(--schedule-line);
  background: #f8fafb;
}

.overview-totals {
  display: grid;
  grid-template-columns: repeat(6, minmax(72px, 1fr));
  gap: 0;
  margin: 0;
}

.overview-totals > div { min-width: 0; padding: 4px 13px; border-right: 1px solid #dfe7ea; }
.overview-totals > div:first-child { padding-left: 0; }
.overview-totals > div:last-child { border-right: 0; }
.overview-totals dt { overflow: hidden; color: #657881; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.overview-totals dd { margin: 3px 0 0; color: #183743; font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums; }
.overview-totals dd.has-attention { color: #b85f0a; }

.daily-coverage { display: grid; grid-template-columns: repeat(7, minmax(62px, 1fr)); gap: 5px; }
.daily-coverage > div { display: grid; gap: 1px; min-width: 0; padding: 5px 7px; border-radius: 6px; background: #edf3f5; }
.daily-coverage span { color: #667983; font-size: 10px; }
.daily-coverage strong { color: #1e4651; font-size: 14px; font-variant-numeric: tabular-nums; }
.daily-coverage strong small { color: #59717b; font-size: 10px; font-weight: 500; }
.daily-coverage > div > small { display: flex; justify-content: space-between; gap: 2px; color: #72858e; font-size: 10px; white-space: nowrap; }

.schedule-alert { margin: 12px 22px 0; }
.schedule-alert :deep(.el-alert__content) { display: flex; align-items: center; gap: 10px; }
.schedule-alert :deep(.el-alert__description) { margin: 0; }

.batch-toolbar {
  flex-wrap: wrap;
  gap: 8px;
  padding: 9px 22px;
  border-bottom: 1px solid #b9ddd8;
  background: var(--schedule-accent-soft);
}

.batch-selection { display: inline-flex; align-items: center; gap: 6px; margin-right: 4px; color: #16635e; font-size: 12px; font-weight: 650; }
.batch-selection svg { width: 16px; height: 16px; }
.batch-day { width: 132px; }
.batch-shift { width: 148px; }

.schedule-content { min-height: 0; flex: 1 1 auto; padding: 12px 22px 0; overflow: hidden; }
.schedule-table { height: 100%; border: 1px solid var(--schedule-line); border-bottom: 0; border-radius: 7px 7px 0 0; }
.schedule-table :deep(.el-table__header th) { height: 49px; padding: 0; color: #526872; background: #f1f5f6; font-size: 11px; font-weight: 650; }
.schedule-table :deep(.el-table__body td) { height: 51px; padding: 5px 0; }
.schedule-table :deep(.el-table__cell) { border-right-color: #e4ebee; }
.schedule-table :deep(.weekend-column) { background: #f8fafb; }
.schedule-table :deep(.el-table__row:hover > td.el-table__cell) { background: #f3f8f8; }
.schedule-table :deep(.el-table-fixed-column--left),
.schedule-table :deep(.el-table-fixed-column--right) { background: #fff; }

.day-heading { display: grid; place-items: center; gap: 1px; line-height: 1.15; }
.day-heading strong { color: #445d67; font-size: 11px; }
.day-heading small { color: #7b8d95; font-size: 10px; font-variant-numeric: tabular-nums; }
.day-heading span { margin-top: 1px; color: var(--schedule-accent); font-size: 10px; font-weight: 700; }
.day-heading.is-today strong { color: var(--schedule-accent); }

.nurse-cell { display: flex; min-width: 0; align-items: center; gap: 9px; }
.nurse-avatar { display: grid; width: 30px; height: 30px; flex: 0 0 30px; place-items: center; border-radius: 6px; color: #08736d; background: #e3f2f0; font-size: 12px; font-weight: 700; }
.nurse-copy { display: grid; min-width: 0; gap: 2px; }
.nurse-copy strong,
.nurse-copy small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nurse-copy strong { color: #24424f; font-size: 12px; }
.nurse-copy small { color: #7a8c94; font-size: 10px; font-variant-numeric: tabular-nums; }
.position-cell { color: #536a74; font-size: 11px; }
.weekly-count { color: #284c57; font-size: 13px; font-variant-numeric: tabular-nums; }

.schedule-cell-select { width: 100%; }
.schedule-cell-select :deep(.el-select__wrapper) { min-height: 31px; border-radius: 5px; box-shadow: inset 0 0 0 1px #dce5e8; }
.schedule-cell-select :deep(.el-select__placeholder) { color: #687c85; font-size: 11px; }
.schedule-cell-select :deep(.el-select__selected-item) { font-size: 11px; font-weight: 650; }
.schedule-cell-select.is-day :deep(.el-select__wrapper) { color: #0b6963; background: #e5f4f1; box-shadow: inset 0 0 0 1px #b4dcd6; }
.schedule-cell-select.is-evening :deep(.el-select__wrapper) { color: #2d5e98; background: #edf4fc; box-shadow: inset 0 0 0 1px #c6d9ef; }
.schedule-cell-select.is-night :deep(.el-select__wrapper) { color: #4c4f83; background: #f0f0fa; box-shadow: inset 0 0 0 1px #d1d2eb; }
.schedule-cell-select.is-leave :deep(.el-select__wrapper) { color: #a24f0c; background: #fff1e4; box-shadow: inset 0 0 0 1px #f1c99f; }
.schedule-cell-select.is-rest :deep(.el-select__wrapper) { color: #5c6d75; background: #f0f3f4; box-shadow: inset 0 0 0 1px #d6dfe2; }
.schedule-cell-select.is-other :deep(.el-select__wrapper) { color: #49606b; background: #eef3f5; box-shadow: inset 0 0 0 1px #d4dfe3; }

.shift-option { display: grid; grid-template-columns: 9px minmax(0, 1fr) auto; align-items: center; gap: 7px; }
.shift-option i,
.shift-legend i { width: 8px; height: 8px; border-radius: 2px; background: #94a3a8; }
.shift-option i.is-day,
.shift-legend i.is-day { background: #15958b; }
.shift-option i.is-evening,
.shift-legend i.is-evening { background: #4e82be; }
.shift-option i.is-night,
.shift-legend i.is-night { background: #696aa4; }
.shift-option i.is-leave,
.shift-legend i.is-leave { background: #d67b2b; }
.shift-option i.is-rest,
.shift-legend i.is-rest { background: #8b9ba2; }
.shift-option strong { overflow: hidden; color: #304b56; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.shift-option small { color: #809097; font-size: 10px; font-variant-numeric: tabular-nums; }

.schedule-skeleton {
  display: grid;
  min-width: 1080px;
  grid-template-columns: 40px 156px 96px repeat(7, 98px) 64px;
  grid-auto-rows: 48px;
  gap: 1px;
  overflow: hidden;
  border: 1px solid var(--schedule-line);
  border-radius: 7px;
  background: #dfe7ea;
}
.schedule-skeleton span { background: linear-gradient(90deg, #edf2f4, #f8fafb, #edf2f4); background-size: 220% 100%; }

.schedule-footer {
  display: flex;
  min-height: 54px;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 10px 22px 12px;
  border-top: 1px solid var(--schedule-line);
  background: #fff;
}
.shift-legend { flex-wrap: wrap; gap: 8px 13px; min-width: 0; }
.shift-legend > span { display: inline-flex; align-items: center; gap: 5px; color: #536b74; font-size: 10px; white-space: nowrap; }
.shift-legend small { color: #87969c; font-variant-numeric: tabular-nums; }
.legend-empty { color: #8a989e !important; }
.footer-actions { flex: 0 0 auto; gap: 8px; }
.footer-actions > span { color: #aa5b12; font-size: 11px; }

@media (prefers-reduced-motion: no-preference) {
  .schedule-skeleton span { animation: schedule-loading 1.25s ease-in-out infinite; }
}

@keyframes schedule-loading { to { background-position: -120% 0; } }

@media (max-width: 1180px) {
  .schedule-header,
  .schedule-period-bar { align-items: flex-start; flex-direction: column; }
  .schedule-header-actions,
  .schedule-filters { width: 100%; justify-content: flex-start; }
  .schedule-period-bar { gap: 10px; }
  .schedule-overview { grid-template-columns: 1fr; }
  .schedule-filters { justify-content: flex-end; }
}

@media (max-width: 760px) {
  .schedule-header,
  .schedule-period-bar,
  .schedule-overview,
  .batch-toolbar,
  .schedule-content,
  .schedule-footer { padding-right: 14px; padding-left: 14px; }
  .overview-totals { grid-template-columns: repeat(3, minmax(90px, 1fr)); row-gap: 9px; }
  .overview-totals > div:nth-child(3) { border-right: 0; }
  .schedule-header-actions,
  .week-navigation,
  .schedule-filters { flex-wrap: wrap; }
  .week-navigation { width: 100%; }
  .schedule-filters { justify-content: flex-start; }
  .staff-search { width: min(260px, 100%); }
  .daily-coverage { grid-template-columns: repeat(7, minmax(70px, 1fr)); overflow-x: auto; }
  .schedule-footer { align-items: flex-start; flex-direction: column; }
  .footer-actions { width: 100%; justify-content: flex-end; }
}
</style>
