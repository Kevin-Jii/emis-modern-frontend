import type {NotificationCategory, NotificationCenterItem} from '../../components/notification-center-api';
import type {
  NotificationTask,
  NotificationTaskCategory,
  NotificationTaskInput,
  NotificationTaskSeverity
} from './notification-maintenance-api';

export type NotificationReadFilter = 'all' | 'unread' | 'read';

export type NotificationMaintenanceFilters = {
  category: 'all' | NotificationCategory;
  readState: NotificationReadFilter;
  keyword: string;
};

export type NotificationTaskDraft = Omit<NotificationTaskInput, 'version' | 'recipientUserId'> & {
  recipientUserId: number | null;
};

export const notificationTaskCategoryOptions: Array<{value: NotificationTaskCategory; label: string}> = [
  {value: 'CRITICAL_VALUE', label: '危急值'},
  {value: 'CONSULTATION', label: '会诊'},
  {value: 'BED', label: '床位'},
  {value: 'EXAM_COMPLETED', label: '检查完成'},
  {value: 'PENDING_REVIEW', label: '待审核'}
];

export const notificationTaskSeverityOptions: Array<{value: NotificationTaskSeverity; label: string}> = [
  {value: 'CRITICAL', label: '危急'},
  {value: 'WARNING', label: '警告'},
  {value: 'INFO', label: '普通'}
];

export function notificationTaskCategoryLabel(category: NotificationTaskCategory) {
  return notificationTaskCategoryOptions.find(option => option.value === category)?.label || category;
}

export function notificationTaskSeverityLabel(severity: NotificationTaskSeverity) {
  return notificationTaskSeverityOptions.find(option => option.value === severity)?.label || severity;
}

export function createNotificationTaskSourceId(now = Date.now(), random = Math.random()) {
  return `manual-${now}-${Math.floor(random * 1_000_000).toString(36)}`;
}

export function createNotificationTaskDraft(now = new Date()): NotificationTaskDraft {
  const occurredAt = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 19).replace('T', ' ');
  return {
    recipientUserId: null,
    category: 'CONSULTATION',
    severity: 'INFO',
    title: '',
    content: '',
    targetUrl: '',
    sourceType: 'MANUAL_NOTIFICATION',
    sourceId: createNotificationTaskSourceId(now.getTime()),
    occurredAt
  };
}

export function notificationTaskToDraft(task: NotificationTask): NotificationTaskDraft {
  return {
    recipientUserId: task.recipientUserId,
    category: task.category,
    severity: task.severity,
    title: task.title,
    content: task.content,
    targetUrl: task.targetUrl,
    sourceType: task.sourceType,
    sourceId: task.sourceId,
    occurredAt: task.occurredAt
  };
}

export function filterNotificationMaintenanceItems(
  items: NotificationCenterItem[],
  filters: NotificationMaintenanceFilters
) {
  const keyword = filters.keyword.trim().toLocaleLowerCase();
  return items.filter(item => {
    if (filters.category !== 'all' && item.category !== filters.category) return false;
    if (filters.readState === 'unread' && item.read) return false;
    if (filters.readState === 'read' && !item.read) return false;
    if (!keyword) return true;
    return [item.title, item.description, item.patientName, item.sourceName]
      .some(value => value.toLocaleLowerCase().includes(keyword));
  });
}
