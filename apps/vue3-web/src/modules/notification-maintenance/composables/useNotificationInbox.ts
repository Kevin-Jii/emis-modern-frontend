import {ElMessage} from 'element-plus';
import {computed, ref, watch, type Ref} from 'vue';
import {
  announceNotificationChanged,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationApiContext,
  type NotificationCategory,
  type NotificationCenterItem
} from '../../../components/notification-center-api';
import {
  filterNotificationMaintenanceItems,
  type NotificationReadFilter
} from '../notification-maintenance';
import type {
  MaintenanceView,
  NotificationMaintenancePageProps
} from './notification-maintenance-shared';

export function useNotificationInbox(
  props: NotificationMaintenancePageProps,
  activeView: Ref<MaintenanceView>,
  lastSyncedAt: Ref<Date | null>
) {
  const notifications = ref<NotificationCenterItem[]>([]);
  const categoryFilter = ref<'all' | NotificationCategory>('all');
  const readStateFilter = ref<NotificationReadFilter>('all');
  const keyword = ref('');
  const unreadCount = ref(0);
  const unreadByCategory = ref<Partial<Record<NotificationCategory, number>>>({});
  const inboxLoading = ref(false);
  const inboxRefreshing = ref(false);
  const inboxError = ref('');
  const pendingReadIds = ref(new Set<string>());
  const markingAll = ref(false);
  let inboxRequestRevision = 0;

  const inboxApiContext = computed<NotificationApiContext>(() => ({
    apiBaseUrl: props.apiBaseUrl,
    accessToken: props.accessToken
  }));
  const visibleNotifications = computed(() => filterNotificationMaintenanceItems(notifications.value, {
    category: categoryFilter.value,
    readState: readStateFilter.value,
    keyword: keyword.value
  }));
  const criticalUnreadCount = computed(() => unreadByCategory.value.critical || 0);

  async function loadInbox(silent = false) {
    const revision = ++inboxRequestRevision;
    const category = categoryFilter.value === 'all' ? undefined : categoryFilter.value;
    inboxRefreshing.value = true;
    if (!silent) inboxLoading.value = true;
    try {
      const result = await listNotifications(inboxApiContext.value, category);
      if (revision !== inboxRequestRevision) return;
      notifications.value = result.items;
      unreadCount.value = result.unreadCount;
      unreadByCategory.value = result.unreadByCategory;
      lastSyncedAt.value = new Date();
      inboxError.value = '';
    } catch (error) {
      if (revision !== inboxRequestRevision) return;
      inboxError.value = error instanceof Error ? error.message : '用户通知加载失败';
    } finally {
      if (revision === inboxRequestRevision) {
        inboxRefreshing.value = false;
        inboxLoading.value = false;
      }
    }
  }

  function resetInboxFilters() {
    readStateFilter.value = 'all';
    keyword.value = '';
    if (categoryFilter.value === 'all') {
      void loadInbox();
      return;
    }
    categoryFilter.value = 'all';
  }

  async function markRead(item: NotificationCenterItem) {
    if (item.read || pendingReadIds.value.has(item.id)) return;
    const previousItems = notifications.value;
    const previousUnreadCount = unreadCount.value;
    const previousCategoryCount = unreadByCategory.value;
    pendingReadIds.value = new Set(pendingReadIds.value).add(item.id);
    notifications.value = notifications.value.map(current => current.id === item.id ? {...current, read: true} : current);
    unreadCount.value = Math.max(0, unreadCount.value - 1);
    unreadByCategory.value = {
      ...unreadByCategory.value,
      [item.category]: Math.max(0, (unreadByCategory.value[item.category] || 0) - 1)
    };
    try {
      await markNotificationRead(inboxApiContext.value, item.id);
      announceNotificationChanged();
      ElMessage.success('消息已标记为已读');
    } catch (error) {
      notifications.value = previousItems;
      unreadCount.value = previousUnreadCount;
      unreadByCategory.value = previousCategoryCount;
      ElMessage.error(error instanceof Error ? error.message : '标记已读失败');
    } finally {
      const next = new Set(pendingReadIds.value);
      next.delete(item.id);
      pendingReadIds.value = next;
    }
  }

  async function markAllRead() {
    if (!unreadCount.value || markingAll.value) return;
    const previousItems = notifications.value;
    const previousUnreadCount = unreadCount.value;
    const previousCategoryCount = unreadByCategory.value;
    markingAll.value = true;
    notifications.value = notifications.value.map(item => ({...item, read: true}));
    unreadCount.value = 0;
    unreadByCategory.value = {critical: 0, consultation: 0, bed: 0, exam: 0, review: 0};
    try {
      await markAllNotificationsRead(inboxApiContext.value);
      announceNotificationChanged();
      ElMessage.success('全部消息已标记为已读');
    } catch (error) {
      notifications.value = previousItems;
      unreadCount.value = previousUnreadCount;
      unreadByCategory.value = previousCategoryCount;
      ElMessage.error(error instanceof Error ? error.message : '全部已读操作失败');
    } finally {
      markingAll.value = false;
    }
  }

  watch(categoryFilter, () => {
    if (activeView.value !== 'inbox') return;
    notifications.value = [];
    void loadInbox();
  });

  return {
    notifications,
    categoryFilter,
    readStateFilter,
    keyword,
    unreadCount,
    unreadByCategory,
    inboxLoading,
    inboxRefreshing,
    inboxError,
    pendingReadIds,
    markingAll,
    inboxApiContext,
    visibleNotifications,
    criticalUnreadCount,
    loadInbox,
    resetInboxFilters,
    markRead,
    markAllRead
  };
}
