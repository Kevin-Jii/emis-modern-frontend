import type {Component} from 'vue';

export type AppStatus = 'online' | 'maintenance';
export type AppTone = 'azure' | 'cyan' | 'teal' | 'indigo' | 'violet';

export type PortalApp = {
  id: string;
  name: string;
  shortName: string;
  description: string;
  version: string;
  category: '临床应用' | '医疗数据' | '平台服务';
  status: AppStatus;
  tone: AppTone;
  icon: Component;
  launchUrl?: string;
};

export type SearchKind = '应用' | '用户' | '组织' | '权限' | '角色' | '项目';

export type SearchEntry = {
  id: string;
  title: string;
  subtitle: string;
  kind: SearchKind;
  icon: Component;
  app?: PortalApp;
};

export type PortalNotification = {
  id: string;
  title: string;
  detail: string;
  time: string;
  unread?: boolean;
};
