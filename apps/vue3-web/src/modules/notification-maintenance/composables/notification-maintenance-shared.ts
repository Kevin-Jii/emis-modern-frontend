import type {AuthUser} from '@emis/shared-store';
import type {NotificationCategory} from '../../../components/notification-center-api';
import type {
  NotificationTask,
  NotificationTaskCategory,
  NotificationTaskPermissions,
  NotificationTaskSeverity,
  NotificationTaskStatus
} from '../notification-maintenance-api';
import type {NotificationReadFilter} from '../notification-maintenance';

export type NotificationMaintenancePageProps = {
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: AuthUser | null;
  embedded?: boolean;
};

export type MaintenanceView = 'tasks' | 'inbox';

export const categoryOptions: Array<{value: 'all' | NotificationCategory; label: string}> = [
  {value: 'all', label: '全部类型'},
  {value: 'critical', label: '危急值'},
  {value: 'consultation', label: '会诊'},
  {value: 'bed', label: '床位'},
  {value: 'exam', label: '检查完成'},
  {value: 'review', label: '待审核'}
];
export const readStateOptions: Array<{value: NotificationReadFilter; label: string}> = [
  {value: 'all', label: '全部状态'},
  {value: 'unread', label: '仅未读'},
  {value: 'read', label: '仅已读'}
];
export const taskStatusOptions: Array<{value: NotificationTaskStatus | 'ALL'; label: string}> = [
  {value: 'ACTIVE', label: '有效任务'},
  {value: 'DELETED', label: '已删除'},
  {value: 'ALL', label: '全部状态'}
];
export const categoryLabels: Record<NotificationCategory, string> = {
  critical: '危急值',
  consultation: '会诊',
  bed: '床位',
  exam: '检查完成',
  review: '待审核'
};
export const emptyTaskPermissions: NotificationTaskPermissions = {query: false, create: false, update: false, delete: false};

export function categoryLabel(category: NotificationCategory) {
  return categoryLabels[category];
}

export function formatOccurredAt(value: string) {
  if (!value) return '时间未知';
  const date = /^\d{10,13}$/.test(value)
    ? new Date(value.length === 10 ? Number(value) * 1000 : Number(value))
    : new Date(value.replace(/^(\d{4}-\d{2}-\d{2})\s+/, '$1T'));
  if (Number.isNaN(date.getTime())) return value;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hour = String(date.getHours()).padStart(2, '0');
  const minute = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${hour}:${minute}`;
}

export function taskCategoryClass(category: NotificationTaskCategory) {
  return {
    CRITICAL_VALUE: 'critical',
    CONSULTATION: 'consultation',
    BED: 'bed',
    EXAM_COMPLETED: 'exam',
    PENDING_REVIEW: 'review'
  }[category];
}

export function taskSeverityClass(severity: NotificationTaskSeverity) {
  return severity.toLocaleLowerCase();
}

export function taskStatusLabel(task: NotificationTask) {
  if (task.status === 'DELETED') return '已删除';
  return task.read ? '已读' : '未读';
}
