export type EmergencyResource =
  | 'patient-flows'
  | 'triage-queue'
  | 'green-pathways'
  | 'critical-values'
  | 'resuscitations'
  | 'dispositions';

export type EmergencyKind =
  | 'PATIENT_FLOW'
  | 'TRIAGE_QUEUE'
  | 'GREEN_PATHWAY'
  | 'CRITICAL_VALUE'
  | 'RESUSCITATION'
  | 'DISPOSITION';

export type EmergencyDetailField = {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'select' | 'textarea';
  placeholder?: string;
  options?: string[];
  min?: number;
  wide?: boolean;
};

export type EmergencyModuleDefinition = {
  resource: EmergencyResource;
  kind: EmergencyKind;
  route: string;
  title: string;
  shortTitle: string;
  description: string;
  initialStatus: string;
  statuses: string[];
  transitions: Record<string, string[]>;
  details: EmergencyDetailField[];
  eventTypes: Array<{value: string; label: string}>;
};

export const emergencyStatusLabels: Record<string, string> = {
  WAITING: '等待中',
  CONSULTING: '接诊中',
  RESUSCITATION: '抢救中',
  OBSERVATION: '留观中',
  ADMIT_PENDING: '待入院',
  TRANSFER_PENDING: '待转院',
  ADMITTED: '已入院',
  TRANSFERRED: '已转运',
  DISCHARGED: '已离院',
  CLOSED: '已关闭',
  CANCELLED: '已取消',
  CALLED: '已叫号',
  PASSED: '已过号',
  REASSESS_REQUIRED: '待二次分诊',
  IN_SERVICE: '接诊中',
  COMPLETED: '已完成',
  ACTIVE: '进行中',
  PAUSED: '已暂停',
  NEW: '新报告',
  NOTIFIED: '已通知',
  ACKNOWLEDGED: '已确认',
  PROCESSING: '处理中',
  ESCALATED: '已升级',
  RESOLVED: '已解决',
  STABILIZED: '病情稳定',
  TERMINATED: '抢救终止',
  PENDING: '待协调',
  ACCEPTED: '已接受',
  REJECTED: '已拒绝',
  IN_TRANSIT: '转运中'
};

export const emergencyModules: EmergencyModuleDefinition[] = [
  {
    resource: 'patient-flows',
    kind: 'PATIENT_FLOW',
    route: '/first-aid/emergency/flows',
    title: '患者流转中心',
    shortTitle: '患者流转',
    description: '跟踪患者从候诊、接诊、抢救、留观到入院、转院或离院的全过程。',
    initialStatus: 'WAITING',
    statuses: ['WAITING', 'CONSULTING', 'RESUSCITATION', 'OBSERVATION', 'ADMIT_PENDING', 'TRANSFER_PENDING', 'ADMITTED', 'TRANSFERRED', 'DISCHARGED', 'CLOSED', 'CANCELLED'],
    transitions: {
      WAITING: ['CONSULTING', 'RESUSCITATION', 'OBSERVATION', 'CANCELLED'],
      CONSULTING: ['RESUSCITATION', 'OBSERVATION', 'ADMIT_PENDING', 'TRANSFER_PENDING', 'DISCHARGED'],
      RESUSCITATION: ['CONSULTING', 'OBSERVATION', 'ADMIT_PENDING', 'TRANSFER_PENDING', 'CLOSED'],
      OBSERVATION: ['CONSULTING', 'ADMIT_PENDING', 'TRANSFER_PENDING', 'DISCHARGED'],
      ADMIT_PENDING: ['ADMITTED', 'OBSERVATION', 'CANCELLED'],
      TRANSFER_PENDING: ['TRANSFERRED', 'OBSERVATION', 'CANCELLED']
    },
    details: [
      {key: 'targetArea', label: '目标区域', placeholder: '例如：留观区、抢救室'},
      {key: 'transportMode', label: '转运方式', type: 'select', options: ['步行', '轮椅', '平车', '救护车']},
      {key: 'handoffNote', label: '交接重点', type: 'textarea', wide: true}
    ],
    eventTypes: [
      {value: 'PATIENT_MOVED', label: '患者移动'},
      {value: 'HANDOFF', label: '完成交接'},
      {value: 'ASSESSMENT', label: '病情评估'},
      {value: 'NOTE', label: '协同说明'}
    ]
  },
  {
    resource: 'triage-queue',
    kind: 'TRIAGE_QUEUE',
    route: '/first-aid/emergency/triage-queue',
    title: '候诊叫号与二次分诊',
    shortTitle: '候诊分诊',
    description: '统一管理候诊顺序、叫号结果、过号回队和需要二次评估的患者。',
    initialStatus: 'WAITING',
    statuses: ['WAITING', 'CALLED', 'PASSED', 'REASSESS_REQUIRED', 'IN_SERVICE', 'COMPLETED', 'CANCELLED'],
    transitions: {
      WAITING: ['CALLED', 'REASSESS_REQUIRED', 'CANCELLED'],
      CALLED: ['IN_SERVICE', 'PASSED', 'WAITING', 'REASSESS_REQUIRED'],
      PASSED: ['WAITING', 'CALLED', 'CANCELLED'],
      REASSESS_REQUIRED: ['WAITING', 'CALLED', 'CANCELLED'],
      IN_SERVICE: ['COMPLETED', 'REASSESS_REQUIRED']
    },
    details: [
      {key: 'triageLevel', label: '分诊级别', type: 'select', options: ['I级', 'II级', 'III级', 'IV级']},
      {key: 'queueNumber', label: '候诊号码'},
      {key: 'reassessmentReason', label: '复评关注点', type: 'textarea', wide: true}
    ],
    eventTypes: [
      {value: 'CALLED', label: '叫号'},
      {value: 'REASSESSMENT', label: '二次分诊'},
      {value: 'QUEUE_ADJUSTED', label: '队列调整'},
      {value: 'NOTE', label: '候诊说明'}
    ]
  },
  {
    resource: 'green-pathways',
    kind: 'GREEN_PATHWAY',
    route: '/first-aid/emergency/green-pathways',
    title: '绿色通道路径',
    shortTitle: '绿色通道',
    description: '记录胸痛、卒中、创伤等绿色通道的节点、时限和跨科协作进展。',
    initialStatus: 'ACTIVE',
    statuses: ['ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED'],
    transitions: {
      ACTIVE: ['PAUSED', 'COMPLETED', 'CANCELLED'],
      PAUSED: ['ACTIVE', 'COMPLETED', 'CANCELLED']
    },
    details: [
      {key: 'pathwayType', label: '通道类型', type: 'select', options: ['胸痛', '卒中', '严重创伤', '危重孕产妇', '危重新生儿', '其他']},
      {key: 'targetMinutes', label: '目标时限（分钟）', type: 'number', min: 1},
      {key: 'milestone', label: '当前里程碑'},
      {key: 'coordinationNote', label: '跨科协同说明', type: 'textarea', wide: true}
    ],
    eventTypes: [
      {value: 'MILESTONE_REACHED', label: '完成路径节点'},
      {value: 'EXAM_COMPLETED', label: '检查完成'},
      {value: 'CONSULTATION', label: '专科会诊'},
      {value: 'DELAY_RECORDED', label: '记录延迟'}
    ]
  },
  {
    resource: 'critical-values',
    kind: 'CRITICAL_VALUE',
    route: '/first-aid/emergency/critical-values',
    title: '危急值闭环',
    shortTitle: '危急值',
    description: '集中处理危急值通知、确认、升级、处置和解决，保留完整责任链。',
    initialStatus: 'NEW',
    statuses: ['NEW', 'NOTIFIED', 'ACKNOWLEDGED', 'PROCESSING', 'ESCALATED', 'RESOLVED', 'CANCELLED'],
    transitions: {
      NEW: ['NOTIFIED', 'ACKNOWLEDGED', 'ESCALATED', 'CANCELLED'],
      NOTIFIED: ['ACKNOWLEDGED', 'ESCALATED', 'CANCELLED'],
      ESCALATED: ['ACKNOWLEDGED', 'PROCESSING', 'CANCELLED'],
      ACKNOWLEDGED: ['PROCESSING', 'RESOLVED'],
      PROCESSING: ['RESOLVED', 'ESCALATED']
    },
    details: [
      {key: 'source', label: '报告来源', type: 'select', options: ['检验', '影像', '心电', '床旁监测', '其他']},
      {key: 'item', label: '危急项目'},
      {key: 'value', label: '结果值'},
      {key: 'unit', label: '单位'},
      {key: 'threshold', label: '危急阈值'},
      {key: 'reporter', label: '报告人员'}
    ],
    eventTypes: [
      {value: 'NOTIFICATION_ATTEMPT', label: '通知尝试'},
      {value: 'CLINICIAN_ACK', label: '医护确认'},
      {value: 'ACTION_TAKEN', label: '采取处置'},
      {value: 'RECHECK_RESULT', label: '复查结果'}
    ]
  },
  {
    resource: 'resuscitations',
    kind: 'RESUSCITATION',
    route: '/first-aid/emergency/resuscitations',
    title: '抢救事件与复苏记录',
    shortTitle: '抢救记录',
    description: '按时间轴记录抢救节点、关键操作、团队协同、病情稳定和转运结果。',
    initialStatus: 'ACTIVE',
    statuses: ['ACTIVE', 'STABILIZED', 'TRANSFERRED', 'TERMINATED', 'CLOSED'],
    transitions: {
      ACTIVE: ['STABILIZED', 'TRANSFERRED', 'TERMINATED'],
      STABILIZED: ['ACTIVE', 'TRANSFERRED', 'CLOSED'],
      TRANSFERRED: ['CLOSED'],
      TERMINATED: ['CLOSED']
    },
    details: [
      {key: 'eventCategory', label: '抢救类型', type: 'select', options: ['心肺复苏', '休克', '呼吸衰竭', '严重创伤', '中毒', '其他']},
      {key: 'teamLead', label: '抢救负责人'},
      {key: 'chiefIssue', label: '主要病情', type: 'textarea', wide: true},
      {key: 'interventions', label: '关键操作', type: 'textarea', wide: true}
    ],
    eventTypes: [
      {value: 'INTERVENTION', label: '抢救操作'},
      {value: 'MEDICATION', label: '用药'},
      {value: 'VITAL_SIGN', label: '生命体征'},
      {value: 'TEAM_CHANGE', label: '团队交接'}
    ]
  },
  {
    resource: 'dispositions',
    kind: 'DISPOSITION',
    route: '/first-aid/emergency/dispositions',
    title: '转归与床位协同',
    shortTitle: '转归床位',
    description: '协调收治、床位、转运和交接，跟踪接受、拒绝、在途和完成状态。',
    initialStatus: 'PENDING',
    statuses: ['PENDING', 'ACCEPTED', 'REJECTED', 'IN_TRANSIT', 'COMPLETED', 'CANCELLED'],
    transitions: {
      PENDING: ['ACCEPTED', 'REJECTED', 'CANCELLED'],
      ACCEPTED: ['IN_TRANSIT', 'COMPLETED', 'CANCELLED'],
      IN_TRANSIT: ['COMPLETED', 'CANCELLED'],
      REJECTED: ['PENDING', 'CANCELLED']
    },
    details: [
      {key: 'dispositionType', label: '转归类型', type: 'select', options: ['住院收治', '院内转科', '院际转运', '留观', '离院']},
      {key: 'targetDepartment', label: '目标科室'},
      {key: 'bedRequestNo', label: '床位申请号'},
      {key: 'acceptanceContact', label: '接收联系人'},
      {key: 'handoffRequirements', label: '交接要求', type: 'textarea', wide: true}
    ],
    eventTypes: [
      {value: 'BED_REQUESTED', label: '申请床位'},
      {value: 'ACCEPTANCE_CONTACT', label: '联系接收方'},
      {value: 'TRANSPORT_STARTED', label: '开始转运'},
      {value: 'HANDOFF_COMPLETED', label: '完成交接'}
    ]
  }
];

export const emergencyModulesByResource = Object.fromEntries(
  emergencyModules.map(module => [module.resource, module])
) as Record<EmergencyResource, EmergencyModuleDefinition>;

export function emergencyStatusLabel(status: string) {
  return emergencyStatusLabels[status] || status || '未设置';
}

export function emergencyStatusType(status: string): 'danger' | 'warning' | 'success' | 'info' | 'primary' {
  if (['CANCELLED', 'REJECTED', 'TERMINATED'].includes(status)) return 'danger';
  if (['COMPLETED', 'RESOLVED', 'ADMITTED', 'TRANSFERRED', 'DISCHARGED', 'CLOSED', 'STABILIZED'].includes(status)) return 'success';
  if (['ESCALATED', 'REASSESS_REQUIRED', 'ADMIT_PENDING', 'TRANSFER_PENDING', 'PENDING', 'PAUSED'].includes(status)) return 'warning';
  if (['WAITING', 'NEW'].includes(status)) return 'info';
  return 'primary';
}
