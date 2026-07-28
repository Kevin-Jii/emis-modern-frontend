<script setup lang="ts">
import {
  Bell,
  ChatDotRound,
  Check,
  CircleCheck,
  DocumentChecked,
  House,
  RefreshRight,
  WarningFilled
} from '@element-plus/icons-vue';
import {ElMessage, ElPopover} from 'element-plus';
import {computed, onBeforeUnmount, onMounted, ref, watch} from 'vue';
import {
  applyNotificationStreamUpdate,
  NOTIFICATION_CHANGED_EVENT,
  announceNotificationChanged,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  notificationStreamUrl,
  parseNotificationSseEventBlock,
  type NotificationApiContext,
  type NotificationCategory,
  type NotificationCenterItem
} from './notification-center-api';

type CategoryFilter = 'all' | NotificationCategory;
type ConnectionState = 'connecting' | 'live' | 'polling' | 'offline';

const props = withDefaults(defineProps<{
  apiBaseUrl: string;
  accessToken?: string;
  streamUrl?: string;
  pollIntervalMs?: number;
}>(), {
  accessToken: '',
  streamUrl: '',
  pollIntervalMs: 30_000
});

const filters: Array<{key: CategoryFilter; label: string}> = [
  {key: 'all', label: '全部'},
  {key: 'critical', label: '危急值'},
  {key: 'consultation', label: '会诊'},
  {key: 'bed', label: '床位'},
  {key: 'exam', label: '检查完成'},
  {key: 'review', label: '待审核'}
];
const categoryLabels: Record<NotificationCategory, string> = {
  critical: '危急值',
  consultation: '会诊',
  bed: '床位',
  exam: '检查完成',
  review: '待审核'
};
const categoryIcons = {
  critical: WarningFilled,
  consultation: ChatDotRound,
  bed: House,
  exam: CircleCheck,
  review: DocumentChecked
};

const visible = ref(false);
const activeFilter = ref<CategoryFilter>('all');
const notifications = ref<NotificationCenterItem[]>([]);
const loading = ref(true);
const refreshing = ref(false);
const loadError = ref('');
const connectionState = ref<ConnectionState>('connecting');
const pendingReadIds = ref(new Set<string>());
const markingAll = ref(false);
const serverUnreadCount = ref<number | null>(null);
const serverUnreadByCategory = ref<Partial<Record<NotificationCategory, number>>>({});

let streamController: AbortController | null = null;
let streamConnected = false;
let pollingTimer: number | undefined;
let reconnectTimer: number | undefined;
let connectTimer: number | undefined;
let reconnectAttempt = 0;
let disposed = false;
let refreshRevision = 0;

const apiContext = computed<NotificationApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  accessToken: props.accessToken
}));
const unreadCount = computed(() => serverUnreadCount.value ?? notifications.value.filter(item => !item.read).length);
const criticalUnreadCount = computed(() => serverUnreadByCategory.value.critical
  ?? notifications.value.filter(item => item.category === 'critical' && !item.read).length);
const unreadLabel = computed(() => unreadCount.value > 99 ? '99+' : String(unreadCount.value));
const filteredNotifications = computed(() => activeFilter.value === 'all'
  ? notifications.value
  : notifications.value.filter(item => item.category === activeFilter.value));
const triggerLabel = computed(() => {
  const unread = unreadCount.value ? `${unreadCount.value} 条未读消息` : '暂无未读消息';
  const critical = criticalUnreadCount.value ? `，其中 ${criticalUnreadCount.value} 条危急值` : '';
  return `消息中心，${unread}${critical}`;
});
const connectionCopy = computed(() => ({
  connecting: '正在连接实时消息',
  live: '实时接收',
  polling: '连接中断，已切换轮询',
  offline: '网络已断开'
}[connectionState.value]));

function unreadByFilter(filter: CategoryFilter) {
  if (filter === 'all') return unreadCount.value;
  return serverUnreadByCategory.value[filter]
    ?? notifications.value.filter(item => !item.read && item.category === filter).length;
}

function formatOccurredAt(value: string) {
  if (!value) return '时间未知';
  const normalized = /^\d{10,13}$/.test(value)
    ? new Date(value.length === 10 ? Number(value) * 1000 : Number(value))
    : new Date(value.replace(/^(\d{4}-\d{2}-\d{2})\s+/, '$1T'));
  if (Number.isNaN(normalized.getTime())) return value;
  const elapsed = Date.now() - normalized.getTime();
  if (elapsed >= 0 && elapsed < 60_000) return '刚刚';
  if (elapsed >= 0 && elapsed < 60 * 60_000) return `${Math.floor(elapsed / 60_000)} 分钟前`;
  if (elapsed >= 0 && elapsed < 24 * 60 * 60_000) return `${Math.floor(elapsed / (60 * 60_000))} 小时前`;
  const month = String(normalized.getMonth() + 1).padStart(2, '0');
  const day = String(normalized.getDate()).padStart(2, '0');
  const hour = String(normalized.getHours()).padStart(2, '0');
  const minute = String(normalized.getMinutes()).padStart(2, '0');
  return `${month}-${day} ${hour}:${minute}`;
}

async function refreshNotifications(silent = false) {
  const revision = ++refreshRevision;
  const category = activeFilter.value === 'all' ? undefined : activeFilter.value;
  refreshing.value = true;
  if (!silent) loading.value = true;
  try {
    const result = await listNotifications(apiContext.value, category);
    if (revision !== refreshRevision) return;
    notifications.value = result.items;
    serverUnreadCount.value = result.unreadCount;
    serverUnreadByCategory.value = result.unreadByCategory;
    loadError.value = '';
  } catch (error) {
    if (revision !== refreshRevision) return;
    loadError.value = error instanceof Error ? error.message : '消息列表加载失败';
  } finally {
    if (revision === refreshRevision) {
      refreshing.value = false;
      loading.value = false;
    }
  }
}

function selectFilter(filter: CategoryFilter) {
  if (activeFilter.value === filter) return;
  activeFilter.value = filter;
  notifications.value = [];
  void refreshNotifications();
}

function stopPolling() {
  if (pollingTimer !== undefined) window.clearInterval(pollingTimer);
  pollingTimer = undefined;
}

function startPolling() {
  if (disposed || !navigator.onLine) {
    connectionState.value = 'offline';
    return;
  }
  connectionState.value = 'polling';
  if (pollingTimer === undefined) {
    pollingTimer = window.setInterval(() => { void refreshNotifications(true); }, props.pollIntervalMs);
  }
}

function clearStreamTimers() {
  if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer);
  if (connectTimer !== undefined) window.clearTimeout(connectTimer);
  reconnectTimer = undefined;
  connectTimer = undefined;
}

function scheduleReconnect() {
  if (disposed || !navigator.onLine || reconnectTimer !== undefined) return;
  const delay = Math.min(30_000, 1_000 * (2 ** reconnectAttempt));
  reconnectAttempt = Math.min(reconnectAttempt + 1, 5);
  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = undefined;
    connectStream();
  }, delay);
}

function closeStream() {
  const current = streamController;
  streamController = null;
  streamConnected = false;
  current?.abort();
}

function applyStreamBlock(block: string) {
  const update = parseNotificationSseEventBlock(block);
  if (!update) return;
  notifications.value = applyNotificationStreamUpdate(notifications.value, update);
  void refreshNotifications(true);
}

async function consumeStream(current: AbortController) {
  try {
    const headers: Record<string, string> = {
      Accept: 'text/event-stream',
      'Cache-Control': 'no-cache'
    };
    if (props.accessToken) headers.Authorization = `Bearer ${props.accessToken}`;
    const response = await fetch(notificationStreamUrl(apiContext.value, props.streamUrl), {
      method: 'GET',
      credentials: 'include',
      headers,
      signal: current.signal
    });
    if (!response.ok) throw new Error(`SSE HTTP ${response.status}`);
    if (!response.body) throw new Error('SSE response body is unavailable');
    if (streamController !== current || disposed) return;

    if (connectTimer !== undefined) window.clearTimeout(connectTimer);
    connectTimer = undefined;
    reconnectAttempt = 0;
    streamConnected = true;
    connectionState.value = 'live';
    stopPolling();

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (!disposed && streamController === current) {
      const {done, value} = await reader.read();
      if (done) throw new Error('SSE connection closed');
      buffer += decoder.decode(value, {stream: true}).replace(/\r\n/g, '\n');
      let boundary = buffer.indexOf('\n\n');
      while (boundary !== -1) {
        applyStreamBlock(buffer.slice(0, boundary));
        buffer = buffer.slice(boundary + 2);
        boundary = buffer.indexOf('\n\n');
      }
    }
  } catch {
    if (streamController !== current || disposed) return;
    streamController = null;
    streamConnected = false;
    if (connectTimer !== undefined) window.clearTimeout(connectTimer);
    connectTimer = undefined;
    startPolling();
    scheduleReconnect();
  }
}

function connectStream() {
  clearStreamTimers();
  closeStream();
  if (disposed) return;
  if (!navigator.onLine) {
    stopPolling();
    connectionState.value = 'offline';
    return;
  }

  connectionState.value = 'connecting';
  const current = new AbortController();
  streamController = current;
  connectTimer = window.setTimeout(() => {
    if (streamController !== current || streamConnected) return;
    streamController = null;
    current.abort();
    startPolling();
    scheduleReconnect();
  }, 5_000);
  void consumeStream(current);
}

async function markRead(item: NotificationCenterItem) {
  if (item.read || pendingReadIds.value.has(item.id)) return;
  const previousUnreadCount = serverUnreadCount.value;
  const previousUnreadByCategory = serverUnreadByCategory.value;
  pendingReadIds.value = new Set(pendingReadIds.value).add(item.id);
  notifications.value = notifications.value.map(current => current.id === item.id ? {...current, read: true} : current);
  if (serverUnreadCount.value !== null) serverUnreadCount.value = Math.max(0, serverUnreadCount.value - 1);
  if (serverUnreadByCategory.value[item.category] !== undefined) {
    serverUnreadByCategory.value = {
      ...serverUnreadByCategory.value,
      [item.category]: Math.max(0, (serverUnreadByCategory.value[item.category] || 0) - 1)
    };
  }
  try {
    await markNotificationRead(apiContext.value, item.id);
    announceNotificationChanged();
  } catch (error) {
    notifications.value = notifications.value.map(current => current.id === item.id ? {...current, read: false} : current);
    serverUnreadCount.value = previousUnreadCount;
    serverUnreadByCategory.value = previousUnreadByCategory;
    ElMessage.error(error instanceof Error ? error.message : '标记已读失败');
  } finally {
    const next = new Set(pendingReadIds.value);
    next.delete(item.id);
    pendingReadIds.value = next;
  }
}

async function markAllRead() {
  if (!unreadCount.value || markingAll.value) return;
  const previous = notifications.value;
  const previousUnreadCount = serverUnreadCount.value;
  const previousUnreadByCategory = serverUnreadByCategory.value;
  markingAll.value = true;
  notifications.value = notifications.value.map(item => ({...item, read: true}));
  serverUnreadCount.value = 0;
  serverUnreadByCategory.value = {
    critical: 0,
    consultation: 0,
    bed: 0,
    exam: 0,
    review: 0
  };
  try {
    await markAllNotificationsRead(apiContext.value);
    announceNotificationChanged();
  } catch (error) {
    notifications.value = previous;
    serverUnreadCount.value = previousUnreadCount;
    serverUnreadByCategory.value = previousUnreadByCategory;
    ElMessage.error(error instanceof Error ? error.message : '全部已读操作失败');
  } finally {
    markingAll.value = false;
  }
}

function handleOnline() {
  void refreshNotifications(true);
  connectStream();
}

function handleOffline() {
  clearStreamTimers();
  closeStream();
  stopPolling();
  connectionState.value = 'offline';
}

function handleVisibilityChange() {
  if (document.visibilityState !== 'visible') return;
  void refreshNotifications(true);
  if (!streamController || !streamConnected) connectStream();
}

function handleNotificationChanged() {
  void refreshNotifications(true);
}

function teardown() {
  disposed = true;
  clearStreamTimers();
  closeStream();
  stopPolling();
}

watch(() => [props.apiBaseUrl, props.accessToken, props.streamUrl], () => {
  notifications.value = [];
  serverUnreadCount.value = null;
  serverUnreadByCategory.value = {};
  loadError.value = '';
  activeFilter.value = 'all';
  disposed = false;
  void refreshNotifications();
  connectStream();
});

onMounted(() => {
  disposed = false;
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  window.addEventListener(NOTIFICATION_CHANGED_EVENT, handleNotificationChanged);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  void refreshNotifications();
  connectStream();
});

onBeforeUnmount(() => {
  window.removeEventListener('online', handleOnline);
  window.removeEventListener('offline', handleOffline);
  window.removeEventListener(NOTIFICATION_CHANGED_EVENT, handleNotificationChanged);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  teardown();
});
</script>

<template>
  <div class="global-notification-center">
    <ElPopover
      v-model:visible="visible"
      placement="bottom-end"
      :width="460"
      trigger="click"
      popper-class="global-notification-popper"
      :show-arrow="false"
    >
      <template #reference>
        <button
          type="button"
          class="notification-trigger"
          :class="{'has-critical': criticalUnreadCount > 0}"
          :aria-label="triggerLabel"
          :aria-expanded="visible"
          title="消息中心"
        >
          <span class="notification-bell" aria-hidden="true">
            <Bell />
            <span v-if="unreadCount" class="notification-unread-badge">{{ unreadLabel }}</span>
          </span>
          <span v-if="criticalUnreadCount" class="notification-critical-status" aria-hidden="true">
            <WarningFilled />
            <span class="notification-critical-label">危急</span>
            <span>{{ criticalUnreadCount }}</span>
          </span>
        </button>
      </template>

      <section class="notification-panel" aria-label="消息中心" @keydown.esc="visible = false">
        <header class="notification-panel-header">
          <div>
            <strong>消息中心</strong>
            <span>{{ unreadCount ? `${unreadCount} 条未读` : '消息已全部处理' }}</span>
          </div>
          <button
            type="button"
            class="notification-read-all"
            :disabled="!unreadCount || markingAll"
            @click="markAllRead"
          >
            <Check aria-hidden="true" />
            <span>{{ markingAll ? '处理中' : '全部已读' }}</span>
          </button>
        </header>

        <div class="notification-filters" role="tablist" aria-label="消息分类">
          <button
            v-for="filter in filters"
            :key="filter.key"
            type="button"
            role="tab"
            :aria-selected="activeFilter === filter.key"
            :class="{active: activeFilter === filter.key, critical: filter.key === 'critical'}"
            @click="selectFilter(filter.key)"
          >
            <span>{{ filter.label }}</span>
            <small v-if="unreadByFilter(filter.key)">{{ unreadByFilter(filter.key) }}</small>
          </button>
        </div>

        <div class="notification-list" aria-live="polite">
          <template v-if="loading">
            <div v-for="index in 4" :key="index" class="notification-skeleton" aria-hidden="true">
              <span></span><div><i></i><i></i><i></i></div>
            </div>
            <span class="sr-only">正在加载消息</span>
          </template>

          <div v-else-if="loadError && !notifications.length" class="notification-empty is-error" role="status">
            <WarningFilled aria-hidden="true" />
            <strong>消息服务暂不可用</strong>
            <span>{{ loadError }}</span>
            <button type="button" :disabled="refreshing" @click="refreshNotifications()">
              <RefreshRight aria-hidden="true" />
              <span>重新加载</span>
            </button>
          </div>

          <div v-else-if="!filteredNotifications.length" class="notification-empty" role="status">
            <CircleCheck aria-hidden="true" />
            <strong>{{ activeFilter === 'all' ? '暂时没有消息' : `暂无${filters.find(item => item.key === activeFilter)?.label}消息` }}</strong>
            <span>新的业务提醒会在这里出现。</span>
          </div>

          <article
            v-for="item in filteredNotifications"
            v-else
            :key="item.id"
            class="notification-item"
            :class="[`is-${item.category}`, {'is-unread': !item.read}]"
          >
            <span class="notification-category-icon" aria-hidden="true">
              <component :is="categoryIcons[item.category]" />
            </span>
            <div class="notification-item-content">
              <div class="notification-item-title">
                <strong>{{ item.title }}</strong>
                <span :class="{critical: item.category === 'critical'}">{{ categoryLabels[item.category] }}</span>
              </div>
              <p v-if="item.description">{{ item.description }}</p>
              <div v-if="item.patientName || item.sourceName" class="notification-item-context">
                <span v-if="item.patientName">患者 {{ item.patientName }}</span>
                <span v-if="item.sourceName">{{ item.sourceName }}</span>
              </div>
              <time :datetime="item.occurredAt || undefined">{{ formatOccurredAt(item.occurredAt) }}</time>
            </div>
            <button
              v-if="!item.read"
              type="button"
              class="notification-item-read"
              :disabled="pendingReadIds.has(item.id)"
              :aria-label="`将“${item.title}”标记为已读`"
              title="标记已读"
              @click="markRead(item)"
            >
              <Check aria-hidden="true" />
            </button>
          </article>
        </div>

        <footer class="notification-panel-footer">
          <span class="notification-connection-dot" :class="connectionState" aria-hidden="true"></span>
          <span>{{ connectionCopy }}</span>
          <button type="button" :disabled="refreshing" title="刷新消息" aria-label="刷新消息" @click="refreshNotifications(true)">
            <RefreshRight :class="{spinning: refreshing}" aria-hidden="true" />
          </button>
        </footer>
      </section>
    </ElPopover>
  </div>
</template>

<style scoped>
.global-notification-center { display: flex; flex: 0 0 auto; align-items: center; }
.notification-trigger {
  display: flex;
  min-width: 34px;
  height: 34px;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0 8px;
  border: 0;
  border-radius: 6px;
  color: #fff;
  background: transparent;
  cursor: pointer;
  font: inherit;
}
.notification-trigger:hover,
.notification-trigger[aria-expanded="true"] { background: rgb(255 255 255 / 14%); }
.notification-trigger:focus-visible { outline: 2px solid rgb(255 255 255 / 88%); outline-offset: 2px; }
.notification-bell { position: relative; display: grid; width: 20px; height: 20px; flex: 0 0 20px; place-items: center; }
.notification-bell > svg { width: 18px; height: 18px; }
.notification-unread-badge {
  position: absolute;
  top: -8px;
  left: 11px;
  display: grid;
  min-width: 17px;
  height: 17px;
  place-items: center;
  padding: 0 4px;
  border: 2px solid #0b56ad;
  border-radius: 9px;
  color: #fff;
  background: #d93535;
  font-size: 9px;
  font-weight: 750;
  line-height: 1;
}
.notification-trigger:hover .notification-unread-badge,
.notification-trigger[aria-expanded="true"] .notification-unread-badge { border-color: #2d6db8; }
.notification-critical-status {
  display: inline-flex;
  height: 24px;
  align-items: center;
  gap: 4px;
  padding: 0 7px;
  border-radius: 4px;
  color: #fff;
  background: #b9232d;
  font-size: 10px;
  font-weight: 700;
  white-space: nowrap;
}
.notification-critical-status svg { width: 12px; height: 12px; }

.notification-panel { display: flex; min-height: 360px; max-height: min(620px, calc(100dvh - 82px)); flex-direction: column; color: #273746; }
.notification-panel-header { display: flex; min-height: 62px; align-items: center; justify-content: space-between; gap: 18px; padding: 0 18px; border-bottom: 1px solid #e4e9ee; }
.notification-panel-header > div { display: grid; gap: 2px; }
.notification-panel-header strong { color: #1f2d3a; font-size: 15px; }
.notification-panel-header span { color: #748390; font-size: 11px; }
.notification-read-all {
  display: inline-flex;
  height: 30px;
  align-items: center;
  gap: 5px;
  padding: 0 8px;
  border: 0;
  border-radius: 5px;
  color: #2464a4;
  background: transparent;
  cursor: pointer;
  font: inherit;
  font-size: 11px;
}
.notification-read-all:hover:not(:disabled) { background: #edf5fd; }
.notification-read-all:focus-visible,
.notification-filters button:focus-visible,
.notification-item-read:focus-visible,
.notification-panel-footer button:focus-visible,
.notification-empty button:focus-visible { outline: 2px solid #0c68d6; outline-offset: 2px; }
.notification-read-all:disabled { color: #a4afb8; cursor: not-allowed; }
.notification-read-all svg { width: 14px; height: 14px; }

.notification-filters { display: flex; flex: 0 0 auto; gap: 2px; padding: 8px 12px; overflow-x: auto; border-bottom: 1px solid #e8edf1; background: #f7f9fb; scrollbar-width: thin; }
.notification-filters button {
  display: inline-flex;
  height: 30px;
  flex: 0 0 auto;
  align-items: center;
  gap: 5px;
  padding: 0 9px;
  border: 0;
  border-radius: 5px;
  color: #5c6b78;
  background: transparent;
  cursor: pointer;
  font: inherit;
  font-size: 11px;
}
.notification-filters button:hover { color: #244c72; background: #eaf0f5; }
.notification-filters button.active { color: #0b5ba8; background: #e4effa; font-weight: 650; }
.notification-filters button.critical.active { color: #a51f2a; background: #fbeaec; }
.notification-filters small { display: grid; min-width: 16px; height: 16px; place-items: center; padding: 0 4px; border-radius: 8px; color: #fff; background: #66798b; font-size: 9px; line-height: 1; }
.notification-filters button.active small { background: #0b5ba8; }
.notification-filters button.critical small { background: #c92c36; }

.notification-list { min-height: 0; flex: 1 1 auto; overflow-y: auto; overscroll-behavior: contain; }
.notification-item { position: relative; display: grid; min-width: 0; grid-template-columns: 34px minmax(0, 1fr) 28px; gap: 10px; padding: 14px 14px 13px; border-bottom: 1px solid #edf0f3; background: #fff; }
.notification-item.is-unread { background: #f4f8fc; }
.notification-item.is-critical { background: #fff8f8; }
.notification-item.is-critical.is-unread { background: #fff1f2; }
.notification-item.is-unread::after { position: absolute; top: 18px; right: 8px; width: 5px; height: 5px; border-radius: 50%; background: #1768b5; content: ''; }
.notification-item.is-critical.is-unread::after { background: #c52833; }
.notification-category-icon { display: grid; width: 32px; height: 32px; place-items: center; border-radius: 6px; color: #2f6d9e; background: #e6f0f7; }
.notification-category-icon svg { width: 16px; height: 16px; }
.notification-item.is-critical .notification-category-icon { color: #b3212c; background: #f9dfe2; }
.notification-item.is-consultation .notification-category-icon { color: #5b4d97; background: #eeebf8; }
.notification-item.is-bed .notification-category-icon { color: #26766a; background: #e4f2ef; }
.notification-item.is-exam .notification-category-icon { color: #2e7453; background: #e7f2ec; }
.notification-item.is-review .notification-category-icon { color: #856323; background: #f6eedb; }
.notification-item-content { min-width: 0; }
.notification-item-title { display: flex; min-width: 0; align-items: center; gap: 7px; }
.notification-item-title strong { min-width: 0; overflow: hidden; color: #2b3946; font-size: 12px; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
.notification-item-title > span { flex: 0 0 auto; padding: 2px 5px; border-radius: 3px; color: #627382; background: #e9eef2; font-size: 9px; }
.notification-item-title > span.critical { color: #a51e29; background: #f7dfe2; font-weight: 700; }
.notification-item p { display: -webkit-box; margin: 6px 0 0; overflow: hidden; color: #52616e; font-size: 11px; line-height: 1.5; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.notification-item-context { display: flex; min-width: 0; gap: 10px; margin-top: 7px; color: #617585; font-size: 10px; }
.notification-item-context span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.notification-item time { display: block; margin-top: 6px; color: #8a98a4; font-size: 10px; }
.notification-item-read { display: grid; width: 26px; height: 26px; place-items: center; align-self: center; padding: 0; border: 0; border-radius: 5px; color: #54718a; background: transparent; cursor: pointer; }
.notification-item-read:hover:not(:disabled) { color: #0b5ba8; background: #dfeaf4; }
.notification-item-read:disabled { opacity: .45; cursor: wait; }
.notification-item-read svg { width: 14px; height: 14px; }

.notification-empty { display: grid; min-height: 260px; place-content: center; justify-items: center; gap: 7px; padding: 28px; color: #85939f; text-align: center; }
.notification-empty > svg { width: 30px; height: 30px; color: #7e9ab0; }
.notification-empty strong { color: #455867; font-size: 13px; }
.notification-empty span { max-width: 320px; font-size: 11px; line-height: 1.5; }
.notification-empty.is-error > svg { color: #bc343d; }
.notification-empty button { display: inline-flex; height: 30px; align-items: center; gap: 5px; padding: 0 10px; margin-top: 5px; border: 0; border-radius: 5px; color: #fff; background: #0c68d6; cursor: pointer; font: inherit; font-size: 11px; }
.notification-empty button:disabled { opacity: .6; cursor: wait; }
.notification-empty button svg { width: 13px; height: 13px; }
.notification-skeleton { display: grid; grid-template-columns: 34px minmax(0, 1fr); gap: 10px; padding: 14px; border-bottom: 1px solid #edf0f3; }
.notification-skeleton > span { width: 32px; height: 32px; border-radius: 6px; background: #e8edf1; }
.notification-skeleton > div { display: grid; gap: 7px; }
.notification-skeleton i { display: block; width: 42%; height: 9px; border-radius: 3px; background: #e8edf1; }
.notification-skeleton i:nth-child(2) { width: 92%; }
.notification-skeleton i:nth-child(3) { width: 28%; }

.notification-panel-footer { display: flex; min-height: 38px; flex: 0 0 auto; align-items: center; gap: 7px; padding: 0 14px; border-top: 1px solid #e5e9ed; color: #798996; background: #fafbfc; font-size: 10px; }
.notification-connection-dot { width: 7px; height: 7px; border-radius: 50%; background: #81909c; }
.notification-connection-dot.live { background: #36865e; }
.notification-connection-dot.polling,
.notification-connection-dot.connecting { background: #c18428; }
.notification-connection-dot.offline { background: #b83a43; }
.notification-panel-footer button { display: grid; width: 26px; height: 26px; place-items: center; padding: 0; margin-left: auto; border: 0; border-radius: 5px; color: #657989; background: transparent; cursor: pointer; }
.notification-panel-footer button:hover:not(:disabled) { color: #0b5ba8; background: #e9f0f6; }
.notification-panel-footer button:disabled { opacity: .55; cursor: wait; }
.notification-panel-footer svg { width: 14px; height: 14px; }
.notification-panel-footer svg.spinning { animation: notification-spin .8s linear infinite; }
@keyframes notification-spin { to { transform: rotate(360deg); } }

@media (max-width: 760px) {
  .notification-trigger { padding: 0 6px; }
  .notification-critical-status { width: 30px; gap: 2px; padding: 0 4px; justify-content: center; }
  .notification-critical-label { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  .notification-panel-footer svg.spinning { animation: none; }
}
</style>

<style>
.global-notification-popper.global-notification-popper.el-popper {
  max-width: calc(100vw - 20px);
  padding: 0;
  overflow: hidden;
  border: 0;
  border-radius: 8px;
  box-shadow: 0 5px 14px rgb(22 43 64 / 20%);
}
</style>
