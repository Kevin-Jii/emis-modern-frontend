import {
  Bot,
  ChartNoAxesCombined,
  FlaskConical,
  FolderKanban,
  Hospital,
  KeyRound,
  PackageSearch,
  ScanLine,
  Stethoscope,
  UserRound,
  UsersRound,
  ShieldCheck,
  BriefcaseMedical
} from 'lucide-vue-next';
import type {PortalApp, PortalNotification, SearchEntry} from '../types';

const localEmergencyUrl = typeof window === 'undefined' ? '' : `${window.location.protocol}//${window.location.hostname}:8706/`;

// Local catalog fixtures are replaced by the application catalog API after IAM backend integration.
export const portalApps: PortalApp[] = [
  {
    id: 'emergency',
    name: '急诊综合系统',
    shortName: '急诊',
    description: '急诊临床诊疗与协作工作空间',
    version: '6.8.2',
    category: '临床应用',
    status: 'online',
    tone: 'azure',
    icon: Stethoscope,
    launchUrl: import.meta.env.VITE_EMIS_EMERGENCY_URL || localEmergencyUrl
  },
  {
    id: 'his',
    name: '医院信息系统',
    shortName: 'HIS',
    description: '医院核心诊疗与运营信息系统',
    version: '12.4.0',
    category: '临床应用',
    status: 'online',
    tone: 'cyan',
    icon: Hospital,
    launchUrl: import.meta.env.VITE_EMIS_HIS_URL
  },
  {
    id: 'lis',
    name: '检验信息系统',
    shortName: 'LIS',
    description: '检验申请、执行与报告协同',
    version: '8.3.1',
    category: '临床应用',
    status: 'online',
    tone: 'teal',
    icon: FlaskConical,
    launchUrl: import.meta.env.VITE_EMIS_LIS_URL
  },
  {
    id: 'pacs',
    name: '医学影像系统',
    shortName: 'PACS',
    description: '影像检查、阅片与报告工作空间',
    version: '10.7.6',
    category: '临床应用',
    status: 'online',
    tone: 'indigo',
    icon: ScanLine,
    launchUrl: import.meta.env.VITE_EMIS_PACS_URL
  },
  {
    id: 'data-center',
    name: '医疗数据中心',
    shortName: '数据',
    description: '统一医疗数据资产与指标门户',
    version: '4.6.3',
    category: '医疗数据',
    status: 'online',
    tone: 'violet',
    icon: ChartNoAxesCombined,
    launchUrl: import.meta.env.VITE_EMIS_DATA_URL
  },
  {
    id: 'projects',
    name: '项目空间',
    shortName: '项目',
    description: '组织项目与应用接入工作空间',
    version: '3.2.8',
    category: '平台服务',
    status: 'online',
    tone: 'azure',
    icon: FolderKanban,
    launchUrl: import.meta.env.VITE_EMIS_PROJECT_URL
  },
  {
    id: 'permissions',
    name: '权限中心',
    shortName: '权限',
    description: '角色、策略与访问授权中心',
    version: '5.1.2',
    category: '平台服务',
    status: 'online',
    tone: 'indigo',
    icon: KeyRound,
    launchUrl: import.meta.env.VITE_EMIS_PERMISSION_URL
  },
  {
    id: 'ai-platform',
    name: '医疗 AI 平台',
    shortName: 'AI',
    description: '医疗模型、智能体与能力服务',
    version: '2.9.0',
    category: '平台服务',
    status: 'maintenance',
    tone: 'violet',
    icon: Bot,
    launchUrl: import.meta.env.VITE_EMIS_AI_URL
  },
  {
    id: 'assets',
    name: '医疗资产中心',
    shortName: '资产',
    description: '设备、终端与数字资产入口',
    version: '4.0.7',
    category: '平台服务',
    status: 'online',
    tone: 'teal',
    icon: PackageSearch,
    launchUrl: import.meta.env.VITE_EMIS_ASSET_URL
  }
];

export const directorySearchEntries: SearchEntry[] = [
  {id: 'user-lin', title: '林知远', subtitle: '急诊医学科 主治医师', kind: '用户', icon: UserRound},
  {id: 'user-zhou', title: '周予安', subtitle: '护理部 主管护师', kind: '用户', icon: UserRound},
  {id: 'org-main', title: '海州市中心医院', subtitle: '当前组织', kind: '组织', icon: Hospital},
  {id: 'org-east', title: '海州市中心医院东院', subtitle: '协作组织', kind: '组织', icon: Hospital},
  {id: 'permission-emergency', title: '急诊患者接诊', subtitle: 'emergency.patient.receive', kind: '权限', icon: ShieldCheck},
  {id: 'role-clinician', title: '急诊临床医师', subtitle: '临床角色', kind: '角色', icon: UsersRound},
  {id: 'project-emis', title: 'EMIS 医疗一体化平台', subtitle: '核心平台项目', kind: '项目', icon: BriefcaseMedical}
];

export const notifications: PortalNotification[] = [
  {id: 'security', title: '新设备登录已确认', detail: 'MacBook Pro · 医院内网', time: '10 分钟前', unread: true},
  {id: 'permission', title: '角色权限已更新', detail: '急诊临床医师', time: '今天 09:18', unread: true},
  {id: 'system', title: 'LIS 服务升级完成', detail: '服务已恢复正常', time: '昨天 23:40'}
];
