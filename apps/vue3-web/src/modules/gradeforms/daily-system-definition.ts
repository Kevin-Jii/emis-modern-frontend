import type {
  AssessmentDefinition,
  AssessmentField,
  AssessmentOption,
  AssessmentValues
} from './assessment-types';

const opt = (value: string, label: string, score?: number): AssessmentOption => ({value, label, score});
const yesNo = [opt('1', '是'), opt('0', '否')];
const haveNone = [opt('1', '有'), opt('0', '无')];
const normalWeakAbsent = [opt('1', '正常'), opt('2', '减弱'), opt('3', '消失')];
const limbStrength = [
  opt('0', '自主活动'), opt('1', '0级'), opt('2', 'I级'), opt('3', 'II级'),
  opt('4', 'III级'), opt('5', 'IV级'), opt('6', 'V级')
];
const catheterRoute = [
  opt('1', '左颈外静脉'), opt('2', '右颈外静脉'), opt('3', '左颈内静脉'),
  opt('4', '右颈内静脉'), opt('5', '左锁骨下静脉'), opt('6', '右锁骨下静脉'),
  opt('7', '左股静脉'), opt('8', '右股静脉'), opt('9', '其他')
];
const catheterLumens = [opt('1', '单腔'), opt('2', '双腔'), opt('3', '三腔')];

const radio = (key: string, label: string, options: AssessmentOption[], wide = false): AssessmentField => ({
  key, label, type: 'radio', options, wide
});
const select = (key: string, label: string, options: AssessmentOption[]): AssessmentField => ({
  key, label, type: 'select', options
});
const text = (key: string, label: string, wide = false): AssessmentField => ({key, label, type: 'text', wide});
const area = (key: string, label: string): AssessmentField => ({key, label, type: 'textarea', wide: true});
const multi = (key: string, label: string, options: AssessmentOption[], wide = true): AssessmentField => ({
  key, label, type: 'checkbox-group', options, wide
});
const number = (key: string, label: string, suffix = ''): AssessmentField => ({
  key, label, type: 'number', suffix
});

const bradenKeys = [
  'bradenGjCod', 'bradenCsCod', 'bradenHdnlCod', 'bradenYdnlCod', 'bradenMchjqlCod', 'bradenYyCod'
];
const adlKeys = [
  'adlJsSco', 'adlXizSco', 'adlXsSco', 'adlCySco', 'adlKzdbSco', 'adlKzxbSco',
  'adlScsSco', 'adlCyzySco', 'adlXingzSco', 'adlSxltSco'
];
const zcddKeys = [
  'zcddexpfYnbmdd', 'zcddexpfYsza', 'zcddexpfSlza', 'zcddexpfHdza', 'zcddexpfNl',
  'zcddexpfTnxr', 'zcddexpfTyxy', 'zcddexpfZyywjr', 'zcddexpfJrpb'
];

function numberOf(values: AssessmentValues, key: string) {
  const value = Number(values[key]);
  return Number.isFinite(value) ? value : 0;
}

function dailySummary(values: AssessmentValues) {
  const parts: string[] = [];
  const braden = bradenKeys.reduce((sum, key) => sum + numberOf(values, key), 0);
  const adl = adlKeys.reduce((sum, key) => sum + numberOf(values, key), 0);
  const fall = zcddKeys.reduce((sum, key) => sum + numberOf(values, key), 0);
  if (bradenKeys.some((key) => values[key] !== undefined && values[key] !== '')) parts.push(`Braden ${braden}`);
  if (adlKeys.some((key) => values[key] !== undefined && values[key] !== '')) parts.push(`ADL ${adl}`);
  if (zcddKeys.some((key) => values[key] !== undefined && values[key] !== '')) parts.push(`跌倒 ${fall}`);
  if (values.nrsSco !== undefined && values.nrsSco !== '') parts.push(`NRS ${numberOf(values, 'nrsSco')}`);
  return parts.length ? parts.join(' / ') : null;
}

const bradenMeasures = [
  opt('1', '卧气垫床'), opt('2', '建立翻身卡，翻身Q2H，避免拖、拉、拽'), opt('3', '预防压伤护理 BID'),
  opt('4', '红外线照射 BID'), opt('5', '保持床单位整洁，无皱折、无碎屑'),
  opt('6', '保持皮肤清洁、干燥，定时观察受压皮肤情况'), opt('7', '营养支持'),
  opt('8', '防压伤标识'), opt('9', '其他')
];

const nrsBodyParts = [
  '手术部位', '受伤部位', '头部', '颈部', '咽喉部', '胸部', '臀部', '背部', '剑突下',
  '左上腹', '右上腹', '左下腹', '右下腹', '下腹部', '脐周', '会阴部', '上腹部',
  '左上肢', '右上肢', '左下肢', '右下肢', '全身', '眼部', '腰部'
].map((label, index) => opt(String(index + 1), label));

export const dailySystemAssessmentDefinition: AssessmentDefinition = {
  kind: 'daily-system-assessment',
  legacyFormKey: 'editForm',
  title: '每日系统综合评估',
  shortTitle: '每日综合评估',
  category: '综合评估',
  timestampKey: 'crtDat',
  sections: [
    {
      key: 'record',
      title: '记录信息',
      fields: [
        {key: 'crtDat', label: '评估时间', type: 'datetime', required: true},
        text('xtpgHs', '护士'),
        text('xtpgSjhs', '上级护士'),
        multi('xtpgAqcsCod', '安全措施', [
          opt('1', '床栏使用'), opt('2', '床制动'), opt('3', '床边呼叫器能触及'), opt('4', '家属陪护')
        ])
      ]
    },
    {
      key: 'braden',
      title: 'Braden 压疮风险评分',
      note: '15-18分低危，13-14分中危，10-12分高危，9分及以下极高危。',
      fields: [
        radio('bradenGjCod', '感知', [opt('1', '完全受限'), opt('2', '非常受限'), opt('3', '轻度受限'), opt('4', '没有改变')]),
        radio('bradenCsCod', '潮湿', [opt('1', '持续潮湿'), opt('2', '非常潮湿'), opt('3', '偶尔潮湿'), opt('4', '极少潮湿')]),
        radio('bradenHdnlCod', '活动能力', [opt('1', '卧床不起'), opt('2', '局限于椅'), opt('3', '偶尔行走'), opt('4', '经常行走')]),
        radio('bradenYdnlCod', '移动能力', [opt('1', '完全受限'), opt('2', '严重受限'), opt('3', '轻度受限'), opt('4', '不受限')]),
        radio('bradenMchjqlCod', '摩擦和剪切力', [opt('1', '已成为问题'), opt('2', '有潜在问题'), opt('3', '无明显问题')]),
        radio('bradenYyCod', '营养', [opt('1', '重度摄入不足'), opt('2', '可能摄入不足'), opt('3', '摄入适当'), opt('4', '营养良好')]),
        {key: 'bradenSco', label: '总分', type: 'number', readonly: true},
        multi('bradenMeasure', '护理措施', bradenMeasures),
        text('bradenMeasureOther', '其他护理措施', true),
        radio('bradenSbnmIs', '是否上报难免', yesNo),
        radio('bradenSbysIs', '是否上报压伤', yesNo)
      ]
    },
    {
      key: 'adl',
      title: 'ADL 日常生活活动能力',
      fields: [
        radio('adlJsSco', '进食', [opt('10', '自理 10分'), opt('5', '稍依赖 5分'), opt('0', '依赖 0分')]),
        radio('adlXizSco', '洗澡', [opt('5', '自理 5分'), opt('0', '依赖 0分')]),
        radio('adlXsSco', '修饰', [opt('5', '自理 5分'), opt('0', '依赖 0分')]),
        radio('adlCySco', '穿衣', [opt('10', '自理 10分'), opt('5', '稍依赖 5分'), opt('0', '依赖 0分')]),
        radio('adlKzdbSco', '控制大便', [opt('10', '自理 10分'), opt('5', '偶有失禁 5分'), opt('0', '失禁 0分')]),
        radio('adlKzxbSco', '控制小便', [opt('10', '自理 10分'), opt('5', '偶有失禁 5分'), opt('0', '失禁 0分')]),
        radio('adlScsSco', '如厕', [opt('10', '自理 10分'), opt('5', '稍依赖 5分'), opt('0', '依赖 0分')]),
        radio('adlCyzySco', '床椅转移', [opt('15', '自理 15分'), opt('10', '轻度协助 10分'), opt('5', '较大协助 5分'), opt('0', '完全依赖 0分')]),
        radio('adlXingzSco', '行走', [opt('15', '自理 15分'), opt('10', '辅助 10分'), opt('5', '轮椅 5分'), opt('0', '不能行走 0分')]),
        radio('adlSxltSco', '上下楼梯', [opt('10', '自理 10分'), opt('5', '需协助 5分'), opt('0', '不能 0分')]),
        {key: 'adlSco', label: '总分', type: 'number', readonly: true},
        radio('adlHlylcd', '护理依赖程度', [opt('0', 'A级'), opt('1', 'B级'), opt('2', 'C级')]),
        area('adlMemo', '备注')
      ]
    },
    {
      key: 'fall',
      title: '跌倒 / 坠床风险',
      fields: [
        radio('zcddexpfYnbmdd', '近一年不明原因跌倒', [opt('1', '是 1分'), opt('0', '否 0分')]),
        radio('zcddexpfYsza', '意识障碍', [opt('1', '是 1分'), opt('0', '否 0分')]),
        radio('zcddexpfSlza', '视力障碍', [opt('1', '是 1分'), opt('0', '否 0分')]),
        radio('zcddexpfHdza', '活动障碍', [opt('3', '是 3分'), opt('0', '否 0分')]),
        radio('zcddexpfNl', '年龄风险', [opt('1', '是 1分'), opt('0', '否 0分')]),
        radio('zcddexpfTnxr', '排泄异常', [opt('3', '是 3分'), opt('0', '否 0分')]),
        radio('zcddexpfTyxy', '体位性低血压', [opt('2', '是 2分'), opt('0', '否 0分')]),
        radio('zcddexpfZyywjr', '使用高风险药物', [opt('1', '是 1分'), opt('0', '否 0分')]),
        multi('zcddexpfZyywjrInf', '高风险药物', [
          opt('1', '散瞳剂'), opt('2', '镇静安眠药'), opt('3', '降糖药'), opt('4', '降压利尿剂'),
          opt('5', '镇挛抗癫剂'), opt('6', '麻醉止痛药')
        ]),
        radio('zcddexpfJrpb', '接入管路或设备', [opt('1', '是 1分'), opt('0', '否 0分')]),
        radio('zcddexpfMy', '完全瘫痪或行动障碍', yesNo),
        {key: 'zcddexpfSco', label: '总分', type: 'number', readonly: true},
        multi('zcddexpfCs', '干预措施', [
          opt('1', '使用床栏'), opt('2', '使用约束带'), opt('3', '起床有人搀扶'),
          opt('4', '穿防滑鞋'), opt('5', '专人陪护'), opt('6', '防跌倒/坠床标识'), opt('7', '其他')
        ]),
        area('zcddexpfMemo', '其他措施')
      ]
    },
    {
      key: 'nrs',
      title: 'NRS 疼痛评估',
      fields: [
        {key: 'nrsSco', label: '疼痛评分', type: 'score-scale', min: 0, max: 10},
        multi('nrsTtbw', '疼痛部位', nrsBodyParts),
        text('nrsTtbwQt', '其他部位'),
        multi('nrsTtxz', '疼痛性质', [
          opt('1', '隐痛'), opt('2', '胀痛'), opt('3', '刺痛'), opt('4', '绞痛'),
          opt('5', '牵涉痛'), opt('6', '放射痛'), opt('7', '刀割样痛')
        ]),
        text('nrsTtxzQt', '其他性质'),
        radio('nrsTtsj', '疼痛时间', [opt('1', '偶有'), opt('2', '阵发'), opt('3', '持续'), opt('4', '其他')]),
        text('nrsTtsjQt', '其他时间'),
        multi('nrsTtkz', '疼痛控制', [
          opt('1', '口服'), opt('2', '皮下'), opt('3', '静脉'), opt('4', '肌肉注射'),
          opt('5', '贴剂'), opt('6', 'PCA'), opt('7', 'PCEA'), opt('8', '切口泵'),
          opt('9', '神经阻滞'), opt('10', '耳穴埋豆'), opt('11', '腕踝针')
        ]),
        area('nrsMemo', '备注')
      ]
    },
    {
      key: 'neurological',
      title: '神经系统',
      fields: [
        multi('sjxtpgYsCod', '意识状态', [
          opt('1', '清醒'), opt('2', '神昏'), opt('3', '头昏'), opt('4', '眩晕'), opt('5', '乏力'), opt('6', '抽搐')
        ]),
        text('sjxtpgYssubCod', '清醒补充'), text('sjxtpgYssubCodb', '神昏补充'),
        radio('sjxtpgYyCod', '语言反应', [
          opt('1', '回答正确'), opt('2', '回答错误'), opt('3', '语无伦次'), opt('4', '只能发声'),
          opt('5', '不能发声'), opt('6', '语言障碍'), opt('7', '人工气道')
        ]),
        radio('tkLefttkZtCod', '左瞳孔状态', [opt('0', '圆'), opt('1', '不规则'), opt('2', '白内障'), opt('3', '眼球缺失')]),
        number('tkLefttkZj', '左瞳孔直径', 'mm'),
        radio('leftTbDgfy', '左瞳孔对光反应', [opt('0', '灵敏'), opt('1', '迟钝'), opt('2', '消失')]),
        radio('tkRighttkZtCod', '右瞳孔状态', [opt('0', '圆'), opt('1', '不规则'), opt('2', '白内障'), opt('3', '眼球缺失')]),
        number('tkRighttkZj', '右瞳孔直径', 'mm'),
        radio('rightTbDgfy', '右瞳孔对光反应', [opt('0', '灵敏'), opt('1', '迟钝'), opt('2', '消失')]),
        radio('leftsJzSzCod', '左上肢肌力', limbStrength), radio('rightsJzSzCod', '右上肢肌力', limbStrength),
        radio('leftxJzSzCod', '左下肢肌力', limbStrength), radio('rightxJzSzCod', '右下肢肌力', limbStrength),
        radio('leftsSjJzl', '左上肢肌张力', [opt('0', '增高'), opt('1', '降低')]),
        radio('rightsSjJzl', '右上肢肌张力', [opt('0', '增高'), opt('1', '降低')]),
        radio('leftxSjJzl', '左下肢肌张力', [opt('0', '增高'), opt('1', '降低')]),
        radio('rightxSjJzl', '右下肢肌张力', [opt('0', '增高'), opt('1', '降低')]),
        area('sjxtpgMemo', '备注')
      ]
    },
    {
      key: 'respiratory',
      title: '呼吸系统',
      fields: [
        radio('hxxtpgKsCod', '咳嗽', [opt('1', '干咳'), opt('2', '咳痰'), opt('3', '咯血'), opt('4', '其他')]),
        text('hxxtpgKsQt', '咳嗽补充'),
        radio('hxxtpgTlCod', '痰量', [opt('1', '少量'), opt('2', '中量'), opt('3', '大量')]),
        radio('hxxtpgTxxzCod', '痰液性质', [opt('1', '白黏痰'), opt('2', '黄脓痰'), opt('3', '血性痰'), opt('4', '泡沫痰'), opt('5', '其他')]),
        text('hxxtpgTxxzQt', '痰液补充'), number('hxxtpgYnd', '痰液黏稠度'), number('hxxtpgYbhd', '咽部红肿度'),
        radio('leftHxxtpgHxyCod', '左肺呼吸音', [opt('1', '清'), opt('2', '粗'), opt('3', '减弱'), opt('4', '消失'), opt('5', '啰音')]),
        radio('rightHxxtpgHxyCod', '右肺呼吸音', [opt('1', '清'), opt('2', '粗'), opt('3', '减弱'), opt('4', '消失'), opt('5', '啰音')]),
        radio('hxxtpgGyfsCod', '给氧方式', [opt('1', '鼻导管'), opt('2', '面罩'), opt('3', '高流量'), opt('4', '无创通气'), opt('5', '机械通气')]),
        number('hxxtpgGyll', '给氧流量', 'L/min'), number('hxxtpgHxjc', '呼吸机参数'),
        radio('qgqkFlg', '气管切开', haveNone), radio('qgqkQgcgFlg', '气管插管', haveNone),
        text('qgqkQqtgxh', '气切套管型号'), number('qgqkXdgdsj', '吸痰管深度', 'cm'),
        number('qgqkQnyl', '气囊压力', 'cmH2O'), radio('qgqkQgqkchyFlg', '气切处换药', haveNone),
        text('qgqkQgqkbz', '气切备注'), radio('hxgnxlFlg', '呼吸功能训练', haveNone),
        radio('qgcgQgcgFlg', '气管插管评估', haveNone), text('qgcgQgdgxh', '气管导管型号'),
        number('qgcgJmc', '距门齿', 'cm'), radio('qgcgQgcg', '气囊', haveNone), radio('qgcgGdt', '固定妥', haveNone),
        area('hxxtpgMemo', '备注')
      ]
    },
    {
      key: 'cardiovascular',
      title: '心血管系统',
      fields: [
        radio('xxgxtpgXdjhFlg', '心动过缓', haveNone),
        radio('xxgxtpgXlZtCod', '心律', [opt('1', '齐'), opt('2', '不齐'), opt('3', '房颤'), opt('4', '室早')]),
        radio('xxgxtpgXmFlg', '胸闷', haveNone), radio('xxgxtpgXtFlg', '胸痛', haveNone), radio('xxgxtpgXjFlg', '心悸', haveNone),
        radio('zzXxgxtpgBdmbdCod', '左足背动脉', normalWeakAbsent), radio('yzXxgxtpgBdmbdCod', '右足背动脉', normalWeakAbsent),
        radio('zrXxgxtpgBdmbdCod', '左桡动脉', normalWeakAbsent), radio('yrXxgxtpgBdmbdCod', '右桡动脉', normalWeakAbsent),
        radio('xxgxtpgMxxgcy', '毛细血管充盈', [opt('0', '<5s'), opt('1', '>5s')]),
        area('xxgxtpgMemo', '备注')
      ]
    },
    {
      key: 'digestive',
      title: '消化系统',
      fields: [
        radio('xhxtpgYsCod', '饮食', [opt('1', '普食'), opt('2', '半流质'), opt('3', '流质'), opt('4', '禁食'), opt('5', '管饲'), opt('6', '治疗饮食')]),
        radio('xhxtpgSyCod', '食欲', [opt('1', '好'), opt('2', '一般'), opt('3', '较差')]),
        radio('xhxtpgExFlg', '恶心', haveNone), radio('xhxtpgOtFlg', '呕吐', haveNone),
        number('xhxtpgOtL', '呕吐量', 'ml'), text('xhxtpgOtYs', '呕吐物颜色'),
        radio('xhxtpgFbpz', '腹部膨胀', [opt('0', '全部'), opt('1', '局部')]), radio('xhxtpgFbcg', '腹部触感', [opt('0', '软'), opt('1', '硬')]),
        radio('xhxtpgFzCod', '腹胀部位', [opt('1', '全腹'), opt('2', '上腹部'), opt('3', '左上腹'), opt('4', '右上腹'), opt('5', '下腹部'), opt('6', '左下腹'), opt('7', '右下腹')]),
        radio('xhxtpgFbytCod', '腹部压痛', [opt('1', '上'), opt('2', '中'), opt('3', '下'), opt('4', '左上'), opt('5', '左下'), opt('6', '中上'), opt('7', '中下'), opt('8', '右上'), opt('9', '右下'), opt('10', '剑突下')]),
        radio('xhxtpgFbfttFlg', '腹部反跳痛', haveNone), radio('xhxtpgCmyCod', '肠鸣音', [opt('1', '正常'), opt('2', '亢进'), opt('3', '减弱'), opt('4', '消失')]),
        radio('xhxtpgPbCod', '排便', [opt('1', '腹泻'), opt('2', '造口'), opt('3', '便秘'), opt('4', '大便失禁'), opt('5', '辅助排便')]),
        text('xhxtpgPpnds', '排便频次'), text('xhxtpgTpnds', '特殊排便'), radio('xhxtpgFqcxFlg', '腹腔穿刺', haveNone),
        number('xhxtpgFw', '腹围', 'cm'), area('xhxtpgMemo', '备注')
      ]
    },
    {
      key: 'urinary',
      title: '泌尿生殖系统',
      fields: [
        radio('mnszxtpgPnCod', '排尿', [
          opt('1', '尿频'), opt('2', '尿急'), opt('3', '尿痛'), opt('4', '淋漓不尽'), opt('5', '夜尿'),
          opt('6', '尿失禁'), opt('7', '尿潴留'), opt('8', '留置导尿'), opt('9', '造瘘'), opt('10', '造口'),
          opt('11', '接尿装置'), opt('12', '少尿'), opt('13', '无尿'), opt('14', '泡沫尿'), opt('15', '白细胞尿'), opt('16', '尿检异常')
        ]),
        radio('mnszxtpgNyxzCod', '尿液性状', [opt('1', '清'), opt('2', '洗肉水样'), opt('3', '血性'), opt('4', '伴血凝块'), opt('5', '浓茶色'), opt('6', '酱油样'), opt('7', '浑浊'), opt('8', '泡沫尿')]),
        radio('mnszxtpgPgcxFlg', '膀胱冲洗', haveNone), radio('mnszxtpgTxCod', '透析', [opt('1', '血液透析'), opt('2', '腹膜透析')]),
        multi('mnszxtpgDjmwCod', '动静脉瘘', [opt('1', '左上肢'), opt('2', '左下肢'), opt('3', '右上肢'), opt('4', '右下肢'), opt('5', '人造血管'), opt('6', '自体血管'), opt('7', '有'), opt('8', '无')]),
        radio('mnszxtpgRsztCod', '妊娠状态', [opt('1', '是'), opt('2', '否'), opt('3', '不适用'), opt('4', '哺乳期')]),
        radio('mnszxtpgYjCod', '月经', [opt('1', '规则'), opt('2', '不规则'), opt('3', '痛经'), opt('4', '绝经'), opt('5', '量偏少'), opt('6', '量偏多')]),
        multi('mnszxtpgBdCod', '白带', [opt('1', '增多'), opt('2', '有异味'), opt('3', '其他')]),
        text('mnszxtpgBdQt', '白带补充'), area('mnszxtpgMeno', '备注')
      ]
    },
    {
      key: 'musculoskeletal',
      title: '骨骼肌与皮肤',
      fields: [
        multi('ggjpfxtPfysCod', '皮肤颜色', [opt('1', '苍白'), opt('2', '黄染'), opt('3', '紫绀'), opt('4', '潮红'), opt('5', '干燥'), opt('6', '青紫'), opt('7', '出血点'), opt('8', '皮疹'), opt('9', '晦暗')]),
        radio('ggjpfxtPfwdCod', '皮肤温度', [opt('1', '温暖'), opt('2', '偏高'), opt('3', '偏低'), opt('4', '湿冷')]),
        multi('ggjpfxtSzfwCod', '水肿范围', [opt('1', '头部'), opt('2', '颜面部'), opt('3', '颈部'), opt('4', '躯干'), opt('5', '会阴'), opt('6', '尾骶部'), opt('7', '左上肢'), opt('8', '右上肢'), opt('9', '左下肢'), opt('10', '右下肢'), opt('11', '全身')]),
        text('ggjpfxtSzfwQt', '水肿其他范围'), radio('ggjpfxtSzxzCod', '水肿性质', [opt('1', '凹陷性'), opt('2', '非凹陷性'), opt('3', '混合性')]),
        radio('ggjpfxtSzcdCod', '水肿程度', [opt('1', 'I度'), opt('2', 'II度'), opt('3', 'III度'), opt('4', 'IV度')]),
        radio('ggjpfxtBttCod', '扁桃体', [opt('1', 'I度'), opt('2', 'II度'), opt('3', 'III度')]),
        radio('ggjpfxtKqnmCod', '口腔黏膜', [opt('1', '干'), opt('2', '裂开'), opt('3', '湿润'), opt('4', '白斑')]),
        radio('ggjpfxtZknmCod', '造口黏膜', [opt('1', '红润'), opt('2', '水肿'), opt('3', '发黑')]), radio('ggjpfxtBhFlg', '破损', haveNone),
        multi('ggjpfxtSkbwCod', '伤口部位', [opt('1', '头部'), opt('2', '眼部'), opt('3', '颈部'), opt('4', '胸部'), opt('5', '左上肢'), opt('6', '右上肢'), opt('7', '左下肢'), opt('8', '右下肢'), opt('9', '腹部'), opt('10', '背部'), opt('11', '臀部'), opt('12', '会阴部')]),
        text('ggjpfxtSkbwQt', '伤口其他部位'), radio('ggjpfxtSkCod', '伤口', [opt('1', '干洁'), opt('2', '渗液'), opt('3', '渗血')]),
        text('ggjpfxtYc', '异常'), radio('ggjpfxtJzFlg', '夹支具', haveNone), radio('ggjpfxtGdCod', '固定方式', [opt('1', '石膏'), opt('2', '夹板'), opt('3', '支具')]),
        text('ggjpfxtGdQt', '固定补充'), radio('ggjpfxtHdfsCod', '活动方式', [opt('1', '卧床'), opt('2', '轮椅'), opt('3', '很少行走'), opt('4', '经常行走')]),
        text('ggjpfxtHdfsQt', '活动补充'), radio('ggjpfxtKqyCod', '康复活动', [opt('1', '0级'), opt('2', 'I级'), opt('3', 'II级'), opt('4', 'III级'), opt('5', 'IV级')]),
        area('ggjpfxtMemo', '备注')
      ]
    },
    {
      key: 'psychosocial',
      title: '心理社会',
      fields: [
        multi('xlshpgJsztCod', '精神状态', [opt('1', '配合治疗'), opt('2', '否认疾病'), opt('3', '平静'), opt('4', '自杀自残倾向')]),
        {key: 'xlshpgJsztQt', label: '其他状态', type: 'boolean'},
        area('zcddexpfMemo', '心理社会补充')
      ]
    },
    {
      key: 'catheter',
      title: '导管评估',
      fields: [
        radio('dgpgJmdgFlg', '静脉导管', haveNone), radio('wzjmTcFlg', '外周静脉通畅', yesNo),
        radio('wzjmGdt', '固定妥', yesNo), text('wzjmJwbyy', '外周静脉微泵用药'), text('wzjmSd', '外周静脉速度'),
        radio('wzjmGrjxFlg', '外周静脉感染迹象', haveNone), radio('wzjmSfbgFlg', '外周静脉拔管', yesNo), text('wzjmMemo', '外周静脉备注'),
        select('cvcDgpgCctjCod', 'CVC穿刺途径', catheterRoute), select('cvcDgxhCod', 'CVC导管型号', catheterLumens),
        number('cvcZgsd', 'CVC置管深度', 'cm'), text('cvcJwbyy', 'CVC微泵用药'), text('cvcJwbyySd', 'CVC速度'),
        radio('cvcGrjxFlg', 'CVC感染迹象', haveNone), radio('cvcHyFlg', 'CVC换药', haveNone), text('cvcMemo', 'CVC备注'),
        select('piccDgxh', 'PICC导管型号', catheterLumens), number('piccDgxhNz', 'PICC内置', 'cm'), number('piccDgxhWz', 'PICC外置', 'cm'),
        select('sygDgpgCctjCod', '输液港穿刺途径', catheterRoute), radio('sygCctjTcFlg', '输液港通畅', yesNo),
        text('sygJwbyy', '输液港微泵用药'), text('sygSd', '输液港速度'), radio('sygGrjxFlg', '输液港感染迹象', haveNone),
        radio('sygDxzccFlg', '蝶形针穿刺', haveNone), radio('sygBdxzFlg', '拔蝶形针', haveNone), text('sygQt', '输液港其他'),
        radio('dgpgYlgFlg', '引流管', haveNone), radio('ylgGrjxFlg', '引流管感染迹象', haveNone), radio('ylgBgFlg', '引流管拔管', haveNone)
      ]
    }
  ],
  calculateScore: dailySummary,
  validate(values) {
    if (!String(values.crtDat ?? '').trim()) return '请填写评估时间';
    const hasClinicalField = Object.entries(values).some(([key, value]) => {
      if (['crtDat', 'xtpgHs', 'xtpgSjhs', 'assessmentKind', 'legacyFormKey'].includes(key)) return false;
      return Array.isArray(value) ? value.length > 0 : value !== undefined && value !== null && String(value).trim() !== '';
    });
    return hasClinicalField ? null : '请至少完成一项系统评估';
  }
};

export function applyDailyScores(values: AssessmentValues) {
  const next = {...values};
  if (bradenKeys.some((key) => values[key] !== undefined && values[key] !== '')) {
    next.bradenSco = bradenKeys.reduce((sum, key) => sum + numberOf(values, key), 0);
  }
  if (adlKeys.some((key) => values[key] !== undefined && values[key] !== '')) {
    next.adlSco = adlKeys.reduce((sum, key) => sum + numberOf(values, key), 0);
  }
  if (zcddKeys.some((key) => values[key] !== undefined && values[key] !== '')) {
    next.zcddexpfSco = zcddKeys.reduce((sum, key) => sum + numberOf(values, key), 0);
  }
  return next;
}
