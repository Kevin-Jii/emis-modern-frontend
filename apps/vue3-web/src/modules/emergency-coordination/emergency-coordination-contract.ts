export type EmergencyCoordinationResource =
  | 'patient-flows'
  | 'triage-queue'
  | 'green-pathways'
  | 'critical-values'
  | 'resuscitations'
  | 'dispositions';

export type EmergencyCoordinationKind =
  | 'PATIENT_FLOW'
  | 'TRIAGE_QUEUE'
  | 'GREEN_PATHWAY'
  | 'CRITICAL_VALUE'
  | 'RESUSCITATION'
  | 'DISPOSITION';

export type EmergencyCoordinationWorkspace = {
  componentKey: string;
  path: string;
  resource: EmergencyCoordinationResource;
  kind: EmergencyCoordinationKind;
  title: string;
  permissionModule: string;
};

export const emergencyCoordinationWorkspaces: EmergencyCoordinationWorkspace[] = [
  {
    componentKey: 'emergency-patient-flow',
    path: '/emergency/flows',
    resource: 'patient-flows',
    kind: 'PATIENT_FLOW',
    title: '患者流转中心',
    permissionModule: 'EMERGENCY_FLOW'
  },
  {
    componentKey: 'emergency-triage-queue',
    path: '/emergency/triage-queue',
    resource: 'triage-queue',
    kind: 'TRIAGE_QUEUE',
    title: '候诊叫号与二次分诊',
    permissionModule: 'EMERGENCY_TRIAGE_QUEUE'
  },
  {
    componentKey: 'emergency-green-pathway',
    path: '/emergency/green-pathways',
    resource: 'green-pathways',
    kind: 'GREEN_PATHWAY',
    title: '绿色通道路径',
    permissionModule: 'EMERGENCY_PATHWAY'
  },
  {
    componentKey: 'emergency-critical-value',
    path: '/emergency/critical-values',
    resource: 'critical-values',
    kind: 'CRITICAL_VALUE',
    title: '危急值闭环',
    permissionModule: 'EMERGENCY_CRITICAL_VALUE'
  },
  {
    componentKey: 'emergency-resuscitation',
    path: '/emergency/resuscitations',
    resource: 'resuscitations',
    kind: 'RESUSCITATION',
    title: '抢救事件与复苏记录',
    permissionModule: 'EMERGENCY_RESUSCITATION'
  },
  {
    componentKey: 'emergency-disposition',
    path: '/emergency/dispositions',
    resource: 'dispositions',
    kind: 'DISPOSITION',
    title: '转归与床位协同',
    permissionModule: 'EMERGENCY_DISPOSITION'
  }
];

export function emergencyWorkspaceByPath(path: string) {
  return emergencyCoordinationWorkspaces.find(item => item.path === path);
}

export function emergencyWorkspaceByKey(componentKey: string) {
  return emergencyCoordinationWorkspaces.find(item => item.componentKey === componentKey);
}

const statusLabels: Record<string, string> = {
  WAITING: '候诊',
  CONSULTING: '接诊',
  RESUSCITATION: '抢救',
  OBSERVATION: '留观',
  ADMIT_PENDING: '待入院',
  TRANSFER_PENDING: '待转院',
  ADMITTED: '已入院',
  TRANSFERRED: '已转院',
  DISCHARGED: '已离院',
  CLOSED: '已关闭',
  CANCELLED: '已取消',
  CALLED: '已叫号',
  IN_SERVICE: '接诊中',
  PASSED: '过号',
  REASSESS_REQUIRED: '需复评',
  COMPLETED: '已完成',
  ACTIVE: '进行中',
  PAUSED: '已暂停',
  NEW: '新建',
  NOTIFIED: '已通知',
  ACKNOWLEDGED: '已确认',
  PROCESSING: '处理中',
  ESCALATED: '已升级',
  RESOLVED: '已解决',
  STABILIZED: '病情稳定',
  TERMINATED: '已终止',
  PENDING: '待处理',
  ACCEPTED: '已接收',
  IN_TRANSIT: '转运中',
  REJECTED: '已拒绝'
};

const transitions: Record<EmergencyCoordinationKind, Record<string, string[]>> = {
  PATIENT_FLOW: {
    WAITING: ['CONSULTING', 'RESUSCITATION', 'OBSERVATION', 'CANCELLED'],
    CONSULTING: ['RESUSCITATION', 'OBSERVATION', 'ADMIT_PENDING', 'TRANSFER_PENDING', 'DISCHARGED'],
    RESUSCITATION: ['CONSULTING', 'OBSERVATION', 'ADMIT_PENDING', 'TRANSFER_PENDING', 'CLOSED'],
    OBSERVATION: ['CONSULTING', 'ADMIT_PENDING', 'TRANSFER_PENDING', 'DISCHARGED'],
    ADMIT_PENDING: ['ADMITTED', 'OBSERVATION', 'CANCELLED'],
    TRANSFER_PENDING: ['TRANSFERRED', 'OBSERVATION', 'CANCELLED']
  },
  TRIAGE_QUEUE: {
    WAITING: ['CALLED', 'REASSESS_REQUIRED', 'CANCELLED'],
    CALLED: ['IN_SERVICE', 'PASSED', 'WAITING', 'REASSESS_REQUIRED'],
    PASSED: ['WAITING', 'CALLED', 'CANCELLED'],
    REASSESS_REQUIRED: ['WAITING', 'CALLED', 'CANCELLED'],
    IN_SERVICE: ['COMPLETED', 'REASSESS_REQUIRED']
  },
  GREEN_PATHWAY: {
    ACTIVE: ['PAUSED', 'COMPLETED', 'CANCELLED'],
    PAUSED: ['ACTIVE', 'COMPLETED', 'CANCELLED']
  },
  CRITICAL_VALUE: {
    NEW: ['NOTIFIED', 'ACKNOWLEDGED', 'ESCALATED', 'CANCELLED'],
    NOTIFIED: ['ACKNOWLEDGED', 'ESCALATED', 'CANCELLED'],
    ESCALATED: ['ACKNOWLEDGED', 'PROCESSING', 'CANCELLED'],
    ACKNOWLEDGED: ['PROCESSING', 'RESOLVED'],
    PROCESSING: ['RESOLVED', 'ESCALATED']
  },
  RESUSCITATION: {
    ACTIVE: ['STABILIZED', 'TRANSFERRED', 'TERMINATED'],
    STABILIZED: ['ACTIVE', 'TRANSFERRED', 'CLOSED'],
    TRANSFERRED: ['CLOSED'],
    TERMINATED: ['CLOSED']
  },
  DISPOSITION: {
    PENDING: ['ACCEPTED', 'REJECTED', 'CANCELLED'],
    ACCEPTED: ['IN_TRANSIT', 'COMPLETED', 'CANCELLED'],
    IN_TRANSIT: ['COMPLETED', 'CANCELLED'],
    REJECTED: ['PENDING', 'CANCELLED']
  }
};

const statusesByKind: Record<EmergencyCoordinationKind, string[]> = {
  PATIENT_FLOW: ['WAITING', 'CONSULTING', 'RESUSCITATION', 'OBSERVATION', 'ADMIT_PENDING', 'TRANSFER_PENDING', 'ADMITTED', 'TRANSFERRED', 'DISCHARGED', 'CLOSED', 'CANCELLED'],
  TRIAGE_QUEUE: ['WAITING', 'CALLED', 'IN_SERVICE', 'PASSED', 'REASSESS_REQUIRED', 'COMPLETED', 'CANCELLED'],
  GREEN_PATHWAY: ['ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED'],
  CRITICAL_VALUE: ['NEW', 'NOTIFIED', 'ACKNOWLEDGED', 'PROCESSING', 'ESCALATED', 'RESOLVED', 'CANCELLED'],
  RESUSCITATION: ['ACTIVE', 'STABILIZED', 'TRANSFERRED', 'TERMINATED', 'CLOSED'],
  DISPOSITION: ['PENDING', 'ACCEPTED', 'IN_TRANSIT', 'REJECTED', 'COMPLETED', 'CANCELLED']
};

export function emergencyStatusLabel(status: string) {
  return statusLabels[status] || status;
}

export function emergencyStatuses(kind: EmergencyCoordinationKind) {
  return statusesByKind[kind].map(status => ({label: emergencyStatusLabel(status), value: status}));
}

export function emergencyNextStatuses(kind: EmergencyCoordinationKind, status: string) {
  return (transitions[kind][status] || []).map(value => ({label: emergencyStatusLabel(value), value}));
}
