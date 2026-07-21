import type {NrsOptionGroup} from '@emis/ui-vue';
import type {PreTriageDictionaryOption} from './pre-triage-api';

export const NRS_TYPE_OPTIONS = [
  {value: '0', label: '标尺'},
  {value: '1', label: '脸谱'},
  {value: '2', label: '主诉疼痛评分（VRS）'},
  {value: '3', label: '视觉模拟疼痛评分（VAS）'},
  {value: '4', label: '行为学评估量表'},
  {value: '5', label: '行为学评估量表（FLACC）'},
  {value: '6', label: '老年痴呆评估量表（PAINAD）'},
  {value: '7', label: '危重患者疼痛观察表'}
] as const;

const NRS_TABLE_GROUP_CODES: Record<string, Array<{label: string; code: string}>> = {
  '4': [
    {label: '脸部表情', code: 'ttpf_xwx_lb_cod'},
    {label: '下肢活动', code: 'ttpf_xwx_xx_cod'},
    {label: '肌张力', code: 'ttpf_xwx_jzl_cod'},
    {label: '发声', code: 'ttpf_xwx_fs_cod'},
    {label: '安抚', code: 'ttpf_xwx_af_cod'}
  ],
  '5': [
    {label: '脸部表情', code: 'ttpf_flacc_l_cod'},
    {label: '腿部活动', code: 'ttpf_flacc_t_cod'},
    {label: '活动度', code: 'ttpf_flacc_hdl_cod'},
    {label: '哭闹', code: 'ttpf_flacc_kn_cod'},
    {label: '可安慰性', code: 'ttpf_flacc_kawx_cod'}
  ],
  '6': [
    {label: '呼吸', code: 'ttpf_painad_hx_cod'},
    {label: '负面声音表达', code: 'ttpf_painad_fmsybd_cod'},
    {label: '面部表情', code: 'ttpf_painad_mbbq_cod'},
    {label: '身体语言', code: 'ttpf_painad_styy_cod'},
    {label: '可安抚度', code: 'ttpf_painad_kafcd_cod'}
  ],
  '7': [
    {label: '面部表情', code: 'ttpf_ttgcb_mbbq_cod'},
    {label: '肢体活动', code: 'ttpf_ttgcb_zthd_cod'},
    {label: '呼吸机顺应性', code: 'ttpf_ttgcb_hxjns_cod'},
    {label: '肌张力', code: 'ttpf_ttgcb_jzl_cod'}
  ]
};

const NRS_PAIN_LEVELS = [
  {label: '无痛', color: '#3f762c'},
  {label: '轻度疼痛', color: '#6b973d'},
  {label: '轻度疼痛', color: '#6b973d'},
  {label: '轻度疼痛', color: '#6b973d'},
  {label: '中度疼痛', color: '#9a6a00'},
  {label: '中度疼痛', color: '#9a6a00'},
  {label: '中度疼痛', color: '#9a6a00'},
  {label: '重度疼痛', color: '#c44b16'},
  {label: '重度疼痛', color: '#c44b16'},
  {label: '重度疼痛', color: '#c44b16'},
  {label: '剧痛', color: '#b42318'}
] as const;

// 按评分类型组装后端真实字典，供行为学、FLACC、PAINAD 和危重患者量表共用。
export function createNrsTableGroups(
  dictionaries: Record<string, PreTriageDictionaryOption[]>,
  nrsType: string
): NrsOptionGroup[] {
  return (NRS_TABLE_GROUP_CODES[nrsType] || []).map(group => ({
    label: group.label,
    options: dictionaries[group.code] || []
  }));
}

// 将旧版逗号分隔字段转换为表单复选数组，空值不会产生一个空选项。
export function splitNrsCodes(value: string) {
  return value.split(',').map(item => item.trim()).filter(Boolean);
}

// 根据 0 至 10 分返回旧版疼痛程度和对应语义色，未评分时给出明确状态。
export function getNrsPainLevel(score: number | null) {
  if (score === null || !Number.isFinite(score)) return {label: '未评分', color: '#687386'};
  const normalized = Math.min(10, Math.max(0, Math.round(score)));
  return NRS_PAIN_LEVELS[normalized];
}
