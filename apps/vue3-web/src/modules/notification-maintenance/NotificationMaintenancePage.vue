<script setup lang="ts">
import {
  Bell,
  Check,
  Delete,
  EditPen,
  Plus,
  Refresh,
  Search,
  WarningFilled
} from '@element-plus/icons-vue';
import {
  ElAlert,
  ElButton,
  ElInput,
  ElOption,
  ElPagination,
  ElSelect,
  ElTabPane,
  ElTabs,
  ElTooltip
} from 'element-plus';
import {computed, onBeforeUnmount, onMounted, ref, watch} from 'vue';
import {NOTIFICATION_CHANGED_EVENT} from '../../components/notification-center-api';
import NotificationTaskDrawer from './NotificationTaskDrawer.vue';
import {
  notificationTaskCategoryLabel,
  notificationTaskCategoryOptions,
  notificationTaskSeverityLabel,
  notificationTaskSeverityOptions
} from './notification-maintenance';
import {
  categoryLabel,
  categoryOptions,
  formatOccurredAt,
  readStateOptions,
  taskCategoryClass,
  taskSeverityClass,
  taskStatusLabel,
  taskStatusOptions,
  type MaintenanceView,
  type NotificationMaintenancePageProps
} from './composables/notification-maintenance-shared';
import {useNotificationInbox} from './composables/useNotificationInbox';
import {useNotificationTasks} from './composables/useNotificationTasks';

defineOptions({inheritAttrs: false});

const props = defineProps<NotificationMaintenancePageProps>();

const activeView = ref<MaintenanceView>('tasks');
const lastSyncedAt = ref<Date | null>(null);

const {
  taskRows,
  taskTotal,
  taskPermissions,
  taskQuery,
  taskLoading,
  taskRefreshing,
  taskError,
  taskDrawerOpen,
  editingTask,
  taskSaving,
  taskApiContext,
  activeTaskCount,
  unreadTaskCount,
  criticalTaskCount,
  loadTasks,
  applyTaskFilters,
  resetTaskFilters,
  openCreateTask,
  openEditTask,
  saveTask,
  removeTask,
  changeTaskPage,
  changeTaskPageSize
} = useNotificationTasks(props, lastSyncedAt);

const {
  notifications,
  categoryFilter,
  readStateFilter,
  keyword,
  unreadCount,
  inboxLoading,
  inboxRefreshing,
  inboxError,
  pendingReadIds,
  markingAll,
  visibleNotifications,
  criticalUnreadCount,
  loadInbox,
  resetInboxFilters,
  markRead,
  markAllRead
} = useNotificationInbox(props, activeView, lastSyncedAt);

let refreshTimer: number | undefined;

const syncedAtLabel = computed(() => {
  if (!lastSyncedAt.value) return '尚未同步';
  return lastSyncedAt.value.toLocaleTimeString('zh-CN', {hour12: false});
});

function refreshActiveView(silent = false) {
  if (activeView.value === 'tasks') return loadTasks(silent);
  return loadInbox(silent);
}

function handleVisibilityChange() {
  if (document.visibilityState === 'visible') void refreshActiveView(true);
}

function handleNotificationChanged() {
  void refreshActiveView(true);
}

watch(activeView, view => {
  if (view === 'tasks') void loadTasks();
  else void loadInbox();
});

watch(() => [props.projectId, props.apiBaseUrl, props.accessToken], () => {
  taskRows.value = [];
  notifications.value = [];
  void refreshActiveView();
});

onMounted(() => {
  window.addEventListener(NOTIFICATION_CHANGED_EVENT, handleNotificationChanged);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  refreshTimer = window.setInterval(() => { void refreshActiveView(true); }, 30_000);
  void loadTasks();
});

onBeforeUnmount(() => {
  window.removeEventListener(NOTIFICATION_CHANGED_EVENT, handleNotificationChanged);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  if (refreshTimer !== undefined) window.clearInterval(refreshTimer);
});
</script>

<template>
  <section class="notification-maintenance-page">
    <header class="notification-maintenance-header">
      <div class="notification-maintenance-title">
        <span aria-hidden="true"><Bell /></span>
        <div>
          <h1>消息通知维护</h1>
          <small>同步于 {{ syncedAtLabel }}</small>
        </div>
      </div>

      <dl v-if="activeView === 'tasks'" class="notification-maintenance-stats" aria-label="消息任务统计">
        <div><dt>任务总数</dt><dd>{{ taskTotal }}</dd></div>
        <div><dt>本页有效</dt><dd>{{ activeTaskCount }}</dd></div>
        <div><dt>本页未读</dt><dd>{{ unreadTaskCount }}</dd></div>
        <div :class="{'has-critical': criticalTaskCount}"><dt>危急级</dt><dd>{{ criticalTaskCount }}</dd></div>
      </dl>
      <dl v-else class="notification-maintenance-stats" aria-label="用户通知统计">
        <div><dt>未读</dt><dd>{{ unreadCount }}</dd></div>
        <div :class="{'has-critical': criticalUnreadCount}"><dt>危急值</dt><dd>{{ criticalUnreadCount }}</dd></div>
        <div><dt>当前结果</dt><dd>{{ visibleNotifications.length }}</dd></div>
      </dl>

      <div v-if="activeView === 'tasks'" class="notification-maintenance-actions">
        <ElButton :loading="taskRefreshing" title="刷新消息任务" @click="loadTasks(true)">
          <Refresh aria-hidden="true" />
          <span>刷新</span>
        </ElButton>
        <ElButton type="primary" :disabled="!taskPermissions.create" @click="openCreateTask">
          <Plus aria-hidden="true" />
          <span>新增消息任务</span>
        </ElButton>
      </div>
      <div v-else class="notification-maintenance-actions">
        <ElButton :loading="inboxRefreshing" title="刷新用户通知" @click="loadInbox(true)">
          <Refresh aria-hidden="true" />
          <span>刷新</span>
        </ElButton>
        <ElButton type="primary" :disabled="!unreadCount" :loading="markingAll" @click="markAllRead">
          <Check aria-hidden="true" />
          <span>全部已读</span>
        </ElButton>
      </div>
    </header>

    <ElTabs v-model="activeView" class="notification-maintenance-tabs">
      <ElTabPane label="消息任务" name="tasks" />
      <ElTabPane label="用户通知" name="inbox" />
    </ElTabs>

    <template v-if="activeView === 'tasks'">
      <section class="notification-task-toolbar" aria-label="消息任务筛选">
        <ElSelect v-model="taskQuery.category" aria-label="任务类型" placeholder="全部类型" clearable @change="applyTaskFilters">
          <ElOption
            v-for="option in notificationTaskCategoryOptions"
            :key="option.value"
            :label="option.label"
            :value="option.value"
          />
        </ElSelect>
        <ElSelect v-model="taskQuery.severity" aria-label="通知级别" placeholder="全部级别" clearable @change="applyTaskFilters">
          <ElOption
            v-for="option in notificationTaskSeverityOptions"
            :key="option.value"
            :label="option.label"
            :value="option.value"
          />
        </ElSelect>
        <ElSelect v-model="taskQuery.status" aria-label="任务状态" @change="applyTaskFilters">
          <ElOption v-for="option in taskStatusOptions" :key="option.value" :label="option.label" :value="option.value" />
        </ElSelect>
        <ElInput
          v-model="taskQuery.keyword"
          clearable
          aria-label="搜索消息任务"
          placeholder="标题、内容、接收人或来源标识"
          @keyup.enter="applyTaskFilters"
          @clear="applyTaskFilters"
        >
          <template #prefix><Search aria-hidden="true" /></template>
        </ElInput>
        <ElButton type="primary" plain @click="applyTaskFilters">查询</ElButton>
        <ElButton @click="resetTaskFilters">重置</ElButton>
      </section>

      <ElAlert v-if="taskError" class="notification-maintenance-alert" type="error" :closable="false" show-icon>
        <template #title>
          <span>{{ taskError }}</span>
          <button type="button" @click="loadTasks()">重新加载</button>
        </template>
      </ElAlert>

      <section class="notification-task-table" aria-label="消息任务列表">
        <div class="notification-task-table-head" role="row">
          <span role="columnheader">状态</span>
          <span role="columnheader">类型</span>
          <span role="columnheader">级别</span>
          <span role="columnheader">消息内容</span>
          <span role="columnheader">接收人</span>
          <span role="columnheader">消息时间</span>
          <span role="columnheader">操作</span>
        </div>

        <template v-if="taskLoading">
          <div v-for="index in 6" :key="index" class="notification-task-skeleton" aria-hidden="true">
            <i></i><i></i><i></i><i></i><i></i><i></i><i></i>
          </div>
          <span class="sr-only">正在加载消息任务</span>
        </template>

        <div v-else-if="!taskRows.length" class="notification-maintenance-empty" role="status">
          <Bell aria-hidden="true" />
          <strong>暂无消息任务</strong>
          <span>调整筛选条件，或创建第一条消息任务。</span>
        </div>

        <article
          v-for="task in taskRows"
          v-else
          :key="task.notificationId"
          class="notification-task-row"
          :class="[
            `is-${taskCategoryClass(task.category)}`,
            `is-${taskSeverityClass(task.severity)}`,
            {'is-unread': !task.read && task.status === 'ACTIVE', 'is-deleted': task.status === 'DELETED'}
          ]"
        >
          <div class="notification-task-status">
            <span aria-hidden="true"></span>
            <strong>{{ taskStatusLabel(task) }}</strong>
          </div>
          <div class="notification-task-type">
            <span :class="`is-${taskCategoryClass(task.category)}`">
              <WarningFilled v-if="task.category === 'CRITICAL_VALUE'" aria-hidden="true" />
              {{ notificationTaskCategoryLabel(task.category) }}
            </span>
          </div>
          <div class="notification-task-severity">
            <span :class="`is-${taskSeverityClass(task.severity)}`">{{ notificationTaskSeverityLabel(task.severity) }}</span>
          </div>
          <div class="notification-task-content">
            <strong>{{ task.title }}</strong>
            <p>{{ task.content || '暂无补充内容' }}</p>
            <small>{{ task.sourceType }} · {{ task.sourceId }}</small>
          </div>
          <div class="notification-task-recipient">
            <strong>{{ task.recipientName || '未命名用户' }}</strong>
            <span>{{ task.recipientEmployeeNo || `用户 ${task.recipientUserId}` }}</span>
          </div>
          <time class="notification-task-time" :datetime="task.occurredAt || undefined">
            {{ formatOccurredAt(task.occurredAt) }}
          </time>
          <div class="notification-task-operations">
            <template v-if="task.status === 'ACTIVE'">
              <ElTooltip content="编辑任务" placement="top">
                <button
                  type="button"
                  :disabled="!taskPermissions.update"
                  :aria-label="`编辑“${task.title}”`"
                  @click="openEditTask(task)"
                ><EditPen aria-hidden="true" /></button>
              </ElTooltip>
              <ElTooltip content="删除任务" placement="top">
                <button
                  type="button"
                  class="is-danger"
                  :disabled="!taskPermissions.delete"
                  :aria-label="`删除“${task.title}”`"
                  @click="removeTask(task)"
                ><Delete aria-hidden="true" /></button>
              </ElTooltip>
            </template>
            <span v-else>—</span>
          </div>
        </article>

        <footer v-if="taskTotal" class="notification-task-pagination">
          <ElPagination
            background
            layout="total, sizes, prev, pager, next"
            :total="taskTotal"
            :current-page="taskQuery.pageNum"
            :page-size="taskQuery.pageSize"
            :page-sizes="[20, 50, 100]"
            @current-change="changeTaskPage"
            @size-change="changeTaskPageSize"
          />
        </footer>
      </section>
    </template>

    <template v-else>
      <section class="notification-inbox-toolbar" aria-label="用户通知筛选">
        <ElSelect v-model="categoryFilter" aria-label="通知类型" placeholder="通知类型">
          <ElOption v-for="option in categoryOptions" :key="option.value" :label="option.label" :value="option.value" />
        </ElSelect>
        <ElSelect v-model="readStateFilter" aria-label="已读状态" placeholder="已读状态">
          <ElOption v-for="option in readStateOptions" :key="option.value" :label="option.label" :value="option.value" />
        </ElSelect>
        <ElInput v-model="keyword" clearable aria-label="搜索用户通知" placeholder="患者、科室或消息内容">
          <template #prefix><Search aria-hidden="true" /></template>
        </ElInput>
        <ElButton @click="resetInboxFilters">重置</ElButton>
      </section>

      <ElAlert v-if="inboxError" class="notification-maintenance-alert" type="error" :closable="false" show-icon>
        <template #title>
          <span>{{ inboxError }}</span>
          <button type="button" @click="loadInbox()">重新加载</button>
        </template>
      </ElAlert>

      <section class="notification-inbox-table" aria-label="用户通知列表">
        <div class="notification-inbox-table-head" role="row">
          <span role="columnheader">状态</span>
          <span role="columnheader">类型</span>
          <span role="columnheader">消息内容</span>
          <span role="columnheader">患者 / 来源</span>
          <span role="columnheader">接收时间</span>
          <span role="columnheader">操作</span>
        </div>

        <template v-if="inboxLoading">
          <div v-for="index in 6" :key="index" class="notification-inbox-skeleton" aria-hidden="true">
            <i></i><i></i><i></i><i></i><i></i><i></i>
          </div>
          <span class="sr-only">正在加载用户通知</span>
        </template>

        <div v-else-if="!visibleNotifications.length" class="notification-maintenance-empty" role="status">
          <Bell aria-hidden="true" />
          <strong>没有符合条件的消息</strong>
          <span>调整筛选条件后重新查询。</span>
        </div>

        <article
          v-for="item in visibleNotifications"
          v-else
          :key="item.id"
          class="notification-inbox-row"
          :class="[`is-${item.category}`, {'is-unread': !item.read}]"
        >
          <div class="notification-inbox-status">
            <span aria-hidden="true"></span>
            <strong>{{ item.read ? '已读' : '未读' }}</strong>
          </div>
          <div class="notification-inbox-type">
            <span :class="`is-${item.category}`">
              <WarningFilled v-if="item.category === 'critical'" aria-hidden="true" />
              {{ categoryLabel(item.category) }}
            </span>
          </div>
          <div class="notification-inbox-content">
            <strong>{{ item.title }}</strong>
            <p>{{ item.description || '暂无补充内容' }}</p>
          </div>
          <div class="notification-inbox-context">
            <strong>{{ item.patientName ? `患者 ${item.patientName}` : '非患者消息' }}</strong>
            <span>{{ item.sourceName || '来源未标注' }}</span>
          </div>
          <time class="notification-inbox-time" :datetime="item.occurredAt || undefined">
            {{ formatOccurredAt(item.occurredAt) }}
          </time>
          <div class="notification-inbox-operation">
            <button
              v-if="!item.read"
              type="button"
              :disabled="pendingReadIds.has(item.id)"
              :aria-label="`将“${item.title}”标记为已读`"
              title="标记已读"
              @click="markRead(item)"
            ><Check aria-hidden="true" /></button>
            <span v-else aria-label="已读"><Check aria-hidden="true" /></span>
          </div>
        </article>
      </section>
    </template>

    <NotificationTaskDrawer
      v-model="taskDrawerOpen"
      :context="taskApiContext"
      :task="editingTask"
      :saving="taskSaving"
      @submit="saveTask"
    />
  </section>
</template>

<style scoped>
.notification-maintenance-page { min-height: 100%; color: #283745; background: #f4f6f8; }
.notification-maintenance-header { display: flex; min-height: 74px; align-items: center; gap: 24px; padding: 12px 20px; border-bottom: 1px solid #dfe5ea; background: #fff; }
.notification-maintenance-title { display: flex; min-width: 220px; align-items: center; gap: 10px; }
.notification-maintenance-title > span { display: grid; width: 34px; height: 34px; flex: 0 0 34px; place-items: center; border-radius: 6px; color: #fff; background: #0b5ba8; }
.notification-maintenance-title svg { width: 17px; height: 17px; }
.notification-maintenance-title h1 { margin: 0; color: #243341; font-size: 16px; letter-spacing: 0; }
.notification-maintenance-title small { display: block; margin-top: 3px; color: #7f8d98; font-size: 10px; }
.notification-maintenance-stats { display: flex; min-width: 0; align-items: center; gap: 20px; margin: 0; }
.notification-maintenance-stats > div { display: flex; align-items: baseline; gap: 5px; }
.notification-maintenance-stats dt { color: #73818c; font-size: 10px; }
.notification-maintenance-stats dd { margin: 0; color: #334656; font-size: 16px; font-weight: 700; }
.notification-maintenance-stats .has-critical dt,
.notification-maintenance-stats .has-critical dd { color: #b5232e; }
.notification-maintenance-actions { display: flex; flex: 0 0 auto; gap: 8px; margin-left: auto; }
.notification-maintenance-actions :deep(.el-button) { margin: 0; }
.notification-maintenance-actions svg { width: 14px; height: 14px; }

.notification-maintenance-tabs { padding: 0 20px; border-bottom: 1px solid #dfe5ea; background: #fff; }
.notification-maintenance-tabs :deep(.el-tabs__header) { margin: 0; }
.notification-maintenance-tabs :deep(.el-tabs__nav-wrap::after) { display: none; }
.notification-maintenance-tabs :deep(.el-tabs__item) { height: 42px; padding: 0 18px; font-size: 12px; }
.notification-maintenance-tabs :deep(.el-tabs__content) { display: none; }

.notification-task-toolbar,
.notification-inbox-toolbar { display: flex; align-items: center; gap: 8px; padding: 10px 20px; border-bottom: 1px solid #e2e7eb; background: #fff; }
.notification-task-toolbar :deep(.el-select) { width: 132px; flex: 0 0 132px; }
.notification-task-toolbar :deep(.el-input) { width: min(360px, 30vw); }
.notification-inbox-toolbar :deep(.el-select) { width: 140px; flex: 0 0 140px; }
.notification-inbox-toolbar :deep(.el-input) { width: min(360px, 36vw); }
.notification-task-toolbar :deep(.el-input__prefix svg),
.notification-inbox-toolbar :deep(.el-input__prefix svg) { width: 14px; height: 14px; }
.notification-maintenance-alert { margin: 12px 20px 0; }
.notification-maintenance-alert button { padding: 0; margin-left: 10px; border: 0; color: #0b5ba8; background: transparent; cursor: pointer; font: inherit; text-decoration: underline; }

.notification-task-table,
.notification-inbox-table { margin-top: 12px; border-top: 1px solid #dfe5ea; border-bottom: 1px solid #dfe5ea; background: #fff; }
.notification-task-table-head,
.notification-task-row { display: grid; grid-template-columns: 72px 98px 72px minmax(260px, 1fr) 150px 126px 76px; gap: 12px; align-items: center; }
.notification-inbox-table-head,
.notification-inbox-row { display: grid; grid-template-columns: 72px 98px minmax(260px, 1fr) 150px 126px 50px; gap: 12px; align-items: center; }
.notification-task-table-head,
.notification-inbox-table-head { min-height: 38px; padding: 0 20px; color: #6f7d88; background: #f7f9fa; font-size: 10px; font-weight: 650; }
.notification-task-row,
.notification-inbox-row { position: relative; min-height: 86px; padding: 12px 20px; border-top: 1px solid #ebeff2; }
.notification-task-row.is-unread,
.notification-inbox-row.is-unread { background: #f5f9fd; }
.notification-task-row.is-critical,
.notification-inbox-row.is-critical { background: #fff8f8; }
.notification-task-row.is-critical.is-unread,
.notification-inbox-row.is-critical.is-unread { background: #fff0f1; }
.notification-task-row.is-deleted { opacity: .68; background: #f6f7f8; }

.notification-task-status,
.notification-inbox-status { display: flex; align-items: center; gap: 6px; color: #7b8995; font-size: 10px; }
.notification-task-status > span,
.notification-inbox-status > span { width: 7px; height: 7px; border-radius: 50%; background: #9aa7b1; }
.notification-task-row.is-unread .notification-task-status,
.notification-inbox-row.is-unread .notification-inbox-status { color: #1768b5; }
.notification-task-row.is-unread .notification-task-status > span,
.notification-inbox-row.is-unread .notification-inbox-status > span { background: #1768b5; }
.notification-task-row.is-critical.is-unread .notification-task-status,
.notification-inbox-row.is-critical.is-unread .notification-inbox-status { color: #bc2732; }
.notification-task-row.is-critical.is-unread .notification-task-status > span,
.notification-inbox-row.is-critical.is-unread .notification-inbox-status > span { background: #bc2732; }

.notification-task-type > span,
.notification-inbox-type > span { display: inline-flex; min-height: 22px; align-items: center; gap: 4px; padding: 0 7px; border-radius: 4px; color: #566b7b; background: #e9eef2; font-size: 10px; white-space: nowrap; }
.notification-task-type > span.is-critical,
.notification-inbox-type > span.is-critical { color: #a8202a; background: #f7dfe2; font-weight: 700; }
.notification-task-type > span.is-consultation,
.notification-inbox-type > span.is-consultation { color: #5b4d97; background: #eeebf8; }
.notification-task-type > span.is-bed,
.notification-inbox-type > span.is-bed { color: #26766a; background: #e4f2ef; }
.notification-task-type > span.is-exam,
.notification-inbox-type > span.is-exam { color: #2e7453; background: #e7f2ec; }
.notification-task-type > span.is-review,
.notification-inbox-type > span.is-review { color: #856323; background: #f6eedb; }
.notification-task-type svg,
.notification-inbox-type svg { width: 11px; height: 11px; }

.notification-task-severity > span { display: inline-flex; min-height: 21px; align-items: center; padding: 0 6px; border-radius: 4px; font-size: 10px; }
.notification-task-severity > span.is-critical { color: #a8202a; background: #f8dfe2; font-weight: 700; }
.notification-task-severity > span.is-warning { color: #87611c; background: #f6edda; }
.notification-task-severity > span.is-info { color: #536a7b; background: #e8eef2; }

.notification-task-content,
.notification-task-recipient,
.notification-inbox-content,
.notification-inbox-context { min-width: 0; }
.notification-task-content strong,
.notification-task-recipient strong,
.notification-inbox-content strong,
.notification-inbox-context strong { display: block; overflow: hidden; color: #2d3d4b; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.notification-task-content p,
.notification-inbox-content p { display: -webkit-box; margin: 5px 0 0; overflow: hidden; color: #5e6d79; font-size: 11px; line-height: 1.45; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.notification-task-content small,
.notification-task-recipient span,
.notification-inbox-context span { display: block; margin-top: 5px; overflow: hidden; color: #75848f; font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
.notification-task-time,
.notification-inbox-time { color: #71808c; font-size: 10px; line-height: 1.4; }

.notification-task-operations { display: flex; align-items: center; justify-content: center; gap: 3px; }
.notification-task-operations button,
.notification-inbox-operation button,
.notification-inbox-operation > span { display: grid; width: 28px; height: 28px; place-items: center; padding: 0; border: 0; border-radius: 5px; }
.notification-task-operations button,
.notification-inbox-operation button { color: #426b8f; background: transparent; cursor: pointer; }
.notification-task-operations button:hover:not(:disabled),
.notification-inbox-operation button:hover:not(:disabled) { color: #0b5ba8; background: #dfeaf4; }
.notification-task-operations button.is-danger:hover:not(:disabled) { color: #b4232d; background: #f8e3e5; }
.notification-task-operations button:focus-visible,
.notification-inbox-operation button:focus-visible { outline: 2px solid #0c68d6; outline-offset: 2px; }
.notification-task-operations button:disabled,
.notification-inbox-operation button:disabled { opacity: .38; cursor: not-allowed; }
.notification-task-operations > span,
.notification-inbox-operation > span { color: #8d9aa4; font-size: 11px; }
.notification-task-operations svg,
.notification-inbox-operation svg { width: 14px; height: 14px; }
.notification-inbox-operation { display: grid; place-items: center; }

.notification-task-skeleton { display: grid; min-height: 86px; grid-template-columns: 72px 98px 72px minmax(260px, 1fr) 150px 126px 76px; gap: 12px; align-items: center; padding: 12px 20px; border-top: 1px solid #ebeff2; }
.notification-inbox-skeleton { display: grid; min-height: 86px; grid-template-columns: 72px 98px minmax(260px, 1fr) 150px 126px 50px; gap: 12px; align-items: center; padding: 12px 20px; border-top: 1px solid #ebeff2; }
.notification-task-skeleton i,
.notification-inbox-skeleton i { display: block; width: 70%; height: 10px; border-radius: 3px; background: #e8edf1; }
.notification-task-skeleton i:nth-child(4),
.notification-inbox-skeleton i:nth-child(3) { width: 88%; height: 28px; }
.notification-maintenance-empty { display: grid; min-height: 280px; place-content: center; justify-items: center; gap: 7px; padding: 24px; color: #81909b; text-align: center; }
.notification-maintenance-empty svg { width: 30px; height: 30px; color: #7894a8; }
.notification-maintenance-empty strong { color: #405361; font-size: 13px; }
.notification-maintenance-empty span { font-size: 11px; }
.notification-task-pagination { display: flex; min-height: 48px; align-items: center; justify-content: flex-end; padding: 4px 20px; border-top: 1px solid #e5e9ed; }

@media (max-width: 760px) {
  .notification-maintenance-header { align-items: flex-start; flex-wrap: wrap; gap: 10px; padding: 12px; }
  .notification-maintenance-title { width: 100%; min-width: 0; }
  .notification-maintenance-stats { width: 100%; justify-content: space-between; gap: 6px; }
  .notification-maintenance-stats dt { font-size: 9px; }
  .notification-maintenance-actions { width: 100%; margin-left: 0; }
  .notification-maintenance-actions :deep(.el-button) { flex: 1 1 0; }
  .notification-maintenance-tabs { padding: 0 12px; }
  .notification-task-toolbar,
  .notification-inbox-toolbar { align-items: stretch; flex-wrap: wrap; padding: 10px 12px; }
  .notification-task-toolbar :deep(.el-select),
  .notification-task-toolbar :deep(.el-input),
  .notification-inbox-toolbar :deep(.el-select),
  .notification-inbox-toolbar :deep(.el-input) { width: 100%; flex: 1 1 100%; }
  .notification-task-toolbar :deep(.el-button),
  .notification-inbox-toolbar :deep(.el-button) { flex: 1 1 0; margin: 0; }
  .notification-maintenance-alert { margin: 10px 12px 0; }
  .notification-task-table,
  .notification-inbox-table { margin-top: 10px; }
  .notification-task-table-head,
  .notification-inbox-table-head { display: none; }
  .notification-task-row { min-width: 0; grid-template-columns: minmax(0, 1fr) 62px; grid-template-areas: "status operations" "content operations" "type operations" "severity operations" "recipient operations" "time operations"; gap: 6px 10px; padding: 12px; }
  .notification-task-status { grid-area: status; }
  .notification-task-type { grid-area: type; }
  .notification-task-severity { grid-area: severity; }
  .notification-task-content { grid-area: content; }
  .notification-task-recipient { grid-area: recipient; }
  .notification-task-time { grid-area: time; }
  .notification-task-operations { grid-area: operations; align-self: center; }
  .notification-inbox-row { min-width: 0; grid-template-columns: minmax(0, 1fr) 34px; grid-template-areas: "status operation" "content operation" "type operation" "context operation" "time operation"; gap: 6px 10px; padding: 12px; }
  .notification-inbox-status { grid-area: status; }
  .notification-inbox-type { grid-area: type; }
  .notification-inbox-content { grid-area: content; }
  .notification-inbox-context { grid-area: context; }
  .notification-inbox-time { grid-area: time; }
  .notification-inbox-operation { grid-area: operation; align-self: center; }
  .notification-task-content strong,
  .notification-task-recipient strong,
  .notification-inbox-content strong,
  .notification-inbox-context strong { white-space: normal; overflow-wrap: anywhere; }
  .notification-task-skeleton,
  .notification-inbox-skeleton { grid-template-columns: minmax(0, 1fr) 50px; padding: 12px; }
  .notification-task-skeleton i:nth-child(n + 3),
  .notification-inbox-skeleton i:nth-child(n + 3) { display: none; }
  .notification-task-pagination { justify-content: flex-start; padding-right: 12px; padding-left: 12px; overflow-x: auto; }
}
</style>
