import type {
  AssessmentDefinition,
  AssessmentField,
  AssessmentOption,
  AssessmentRisk,
  AssessmentScore,
  AssessmentValues
} from './assessment-types';

const opt = (value: string, label: string, score?: number, detail?: string): AssessmentOption => ({
  value, label, score, detail
});
const radio = (key: string, label: string, options: AssessmentOption[], wide = false): AssessmentField => ({
  key, label, type: 'radio', options, wide
});
const multi = (key: string, label: string, options: AssessmentOption[], wide = true): AssessmentField => ({
  key, label, type: 'checkbox-group', options, wide
});
const text = (key: string, label: string, wide = false): AssessmentField => ({key, label, type: 'text', wide});
const area = (key: string, label: string): AssessmentField => ({key, label, type: 'textarea', wide: true});
const datetime = (key = 'hlDate'): AssessmentField => ({key, label: '评估时间', type: 'datetime', required: true});
const scoreScale = (key: string, label: string, min = 0, max = 10): AssessmentField => ({
  key, label, type: 'score-scale', min, max, required: true, wide: true
});
const totalField = (key: string): AssessmentField => ({key, label: '总分', type: 'number', readonly: true});

const yesNo = [opt('1', '是'), opt('0', '否')];
const numeric = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};
const sum = (values: AssessmentValues, keys: string[]) => keys.reduce((total, key) => total + numeric(values[key]), 0);
const selectedValues = (value: unknown) => Array.isArray(value)
  ? value.map(String)
  : String(value ?? '').split(',').map((item) => item.trim()).filter(Boolean);
const selectedScore = (values: AssessmentValues, fields: AssessmentField[]) => fields.reduce((total, field) => {
  const selected = selectedValues(values[field.key]);
  return total + selected.reduce((subtotal, item) => {
    return subtotal + (field.options?.find((option) => option.value === item)?.score ?? 0);
  }, 0);
}, 0);
const anyValue = (values: AssessmentValues, keys: string[]) => keys.some((key) => {
  const value = values[key];
  return Array.isArray(value) ? value.length > 0 : value !== undefined && value !== null && String(value).trim() !== '';
});
const requireFields = (keys: string[], message = '请至少完成一个评分项目') => (values: AssessmentValues) => {
  if (!String(values.crtDat ?? values.hlDate ?? values.pgDate ?? values.morsePfsj ?? '').trim()) return '请填写评估时间';
  return anyValue(values, keys) ? null : message;
};

function bradenRisk(score: AssessmentScore): AssessmentRisk | null {
  const value = numeric(score);
  if (!value) return null;
  if (value <= 9) return {level: '极高危', tone: 'danger', measures: '每班评估，落实减压、翻身、皮肤观察及营养支持。'};
  if (value <= 12) return {level: '高危', tone: 'danger', measures: '每日评估，落实减压和皮肤保护措施。'};
  if (value <= 14) return {level: '中危', tone: 'warning', measures: '至少每周评估，病情变化时立即复评。'};
  if (value <= 18) return {level: '低危', tone: 'warning', measures: '维持基础预防并定期复评。'};
  return {level: '无明显风险', tone: 'success'};
}

function fallRisk(score: AssessmentScore): AssessmentRisk | null {
  const value = numeric(score);
  if (value >= 14) return {level: '高风险', tone: 'danger', measures: '执行高风险跌倒干预，增加巡视和陪护。'};
  if (value >= 6) return {level: '中风险', tone: 'warning', measures: '执行中风险跌倒干预并交接风险。'};
  return {level: '低风险', tone: 'success', measures: '执行基础安全措施。'};
}

function morseRisk(score: AssessmentScore): AssessmentRisk | null {
  const value = numeric(score);
  if (value > 45) return {level: '高风险', tone: 'danger', measures: '执行高风险跌倒预防措施。'};
  if (value >= 25) return {level: '中风险', tone: 'warning', measures: '执行中风险跌倒预防措施。'};
  return {level: '低风险', tone: 'success', measures: '执行基础跌倒预防措施。'};
}

const adlFields: AssessmentField[] = [
  radio('adlJsSco', '进食', [opt('10', '独立 10分'), opt('5', '需帮助 5分'), opt('0', '依赖 0分')]),
  radio('adlXizSco', '洗澡', [opt('5', '独立 5分'), opt('0', '依赖 0分')]),
  radio('adlXsSco', '修饰', [opt('5', '独立 5分'), opt('0', '依赖 0分')]),
  radio('adlCySco', '穿衣', [opt('10', '独立 10分'), opt('5', '需帮助 5分'), opt('0', '依赖 0分')]),
  radio('adlKzdbSco', '控制大便', [opt('10', '可控制 10分'), opt('5', '偶有失禁 5分'), opt('0', '失禁 0分')]),
  radio('adlKzxbSco', '控制小便', [opt('10', '可控制 10分'), opt('5', '偶有失禁 5分'), opt('0', '失禁 0分')]),
  radio('adlScsSco', '如厕', [opt('10', '独立 10分'), opt('5', '需帮助 5分'), opt('0', '依赖 0分')]),
  radio('adlCyzySco', '床椅转移', [opt('15', '独立 15分'), opt('10', '轻度协助 10分'), opt('5', '较大协助 5分'), opt('0', '完全依赖 0分')]),
  radio('adlXingzSco', '行走', [opt('15', '独立 15分'), opt('10', '辅助 10分'), opt('5', '轮椅 5分'), opt('0', '不能 0分')]),
  radio('adlSxltSco', '上下楼梯', [opt('10', '独立 10分'), opt('5', '需帮助 5分'), opt('0', '不能 0分')])
];
const adlScoreKeys = adlFields.map((field) => field.key);

const bradenFields: AssessmentField[] = [
  radio('bradenGjCod', '感知', [opt('1', '完全受限'), opt('2', '非常受限'), opt('3', '轻度受限'), opt('4', '没有改变')]),
  radio('bradenCsCod', '潮湿', [opt('1', '持续潮湿'), opt('2', '非常潮湿'), opt('3', '偶尔潮湿'), opt('4', '极少潮湿')]),
  radio('bradenHdnlCod', '活动能力', [opt('1', '卧床不起'), opt('2', '局限于椅'), opt('3', '偶尔行走'), opt('4', '经常行走')]),
  radio('bradenYdnlCod', '移动能力', [opt('1', '完全受限'), opt('2', '严重受限'), opt('3', '轻度受限'), opt('4', '不受限')]),
  radio('bradenMchjqlCod', '摩擦和剪切力', [opt('1', '已成为问题'), opt('2', '有潜在问题'), opt('3', '无明显问题')]),
  radio('bradenYyCod', '营养', [opt('1', '重度摄入不足'), opt('2', '可能摄入不足'), opt('3', '摄入适当'), opt('4', '营养良好')])
];
const bradenScoreKeys = bradenFields.map((field) => field.key);
const bradenMeasures = [
  opt('1', '卧气垫床'), opt('2', '翻身Q2H，避免拖、拉、拽'), opt('3', '预防压伤护理'),
  opt('4', '保持床单位整洁平整'), opt('5', '保持皮肤清洁干燥'), opt('6', '营养支持'),
  opt('7', '防压伤标识'), opt('8', '其他')
];

const bradenQFields = (withNutrition: boolean): AssessmentField[] => [
  radio('yidong', '移动力', [opt('1', '完全不能移动'), opt('2', '严重受限'), opt('3', '轻度受限'), opt('4', '不受限')]),
  radio('huodong', '活动力', [opt('1', '卧床不起'), opt('2', '局限于椅'), opt('3', '偶尔行走'), opt('4', '经常行走')]),
  radio('ganzhi', '感觉', [opt('1', '完全受限'), opt('2', '严重受限'), opt('3', '轻度受限'), opt('4', '没有受损')]),
  radio('chaoshi', '潮湿', [opt('1', '持续潮湿'), opt('2', '非常潮湿'), opt('3', '偶尔潮湿'), opt('4', '很少潮湿')]),
  radio('mocali', '摩擦力和剪切力', [opt('1', '存在严重问题'), opt('2', '存在问题'), opt('3', '有潜在问题'), opt('4', '无明显问题')]),
  radio('zuzhi', '组织灌注及氧合', [opt('1', '严重受损'), opt('2', '受损'), opt('3', '充足'), opt('4', '良好')]),
  ...(withNutrition ? [radio('yingyang', '营养', [opt('1', '很差'), opt('2', '不足'), opt('3', '充足'), opt('4', '良好')])] : [])
];
const bradenQMeasures: AssessmentField[] = [
  {key: 'cd', label: '床单清洁、平整和干燥', type: 'boolean'},
  {key: 'hd', label: '增加小幅度移位和活动', type: 'boolean'},
  {key: 'sjd', label: '使用三角垫、R形垫或软枕', type: 'boolean'},
  {key: 'bwz', label: '半卧位床头小于30度', type: 'boolean'},
  {key: 'yfyc', label: '指导家长参与预防压疮', type: 'boolean'},
  {key: 'fspl', label: '执行翻身频率', type: 'boolean'},
  {key: 'fsplss', label: '翻身每30分钟', type: 'boolean'},
  {key: 'fsplqone', label: '翻身Q1h', type: 'boolean'},
  {key: 'fsplqtwo', label: '翻身Q2h', type: 'boolean'},
  {key: 'csgl', label: '潮湿管理', type: 'boolean'},
  {key: 'ghnp', label: '更换尿片', type: 'boolean'},
  {key: 'ghnpone', label: '更换尿片Q1h', type: 'boolean'},
  {key: 'ghnptwo', label: '更换尿片Q2h', type: 'boolean'},
  {key: 'cygy', label: '擦浴更衣', type: 'boolean'},
  {key: 'cygyone', label: '擦浴更衣Q1h', type: 'boolean'},
  {key: 'cygytwo', label: '擦浴更衣Q2h', type: 'boolean'},
  {key: 'hyhl', label: '会阴护理', type: 'boolean'},
  multi('yygl', '营养管理', [opt('1', '高蛋白高维生素饮食'), opt('2', '订高蛋白饮食'), opt('3', '静脉高营养'), opt('4', '其他')]),
  multi('jygj', '减压工具', [opt('1', '气垫床'), opt('2', '水袋'), opt('3', '琼脂垫'), opt('4', '三角垫/R形垫/软枕'), opt('5', '其他')]),
  multi('gzfl', '敷料', [opt('1', '透明敷料'), opt('2', '溃疡贴'), opt('3', '泡沫敷料'), opt('4', '压疮会诊单'), opt('5', '其他')]),
  text('txycgdwx', '特殊压疮高风险'), area('qt', '其他措施')
];

const adlDefinition: AssessmentDefinition = {
  kind: 'adl', legacyFormKey: 'ADL', title: 'ADL 日常生活活动能力评定', shortTitle: 'ADL',
  category: '基础能力', timestampKey: 'hlDate', scoreField: 'adlSco',
  sections: [
    {key: 'score', title: '活动能力', fields: [datetime(), ...adlFields, totalField('adlSco')]},
    {key: 'care', title: '护理结论', fields: [
      radio('adlHlylcd', '护理依赖程度', [opt('0', 'A级'), opt('1', 'B级'), opt('2', 'C级')]), area('adlMemo', '备注')
    ]}
  ],
  calculateScore: (values) => sum(values, adlScoreKeys),
  calculateRisk: (score) => {
    const value = numeric(score);
    if (value <= 40) return {level: '重度依赖', tone: 'danger'};
    if (value <= 60) return {level: '中度依赖', tone: 'warning'};
    if (value < 100) return {level: '轻度依赖', tone: 'info'};
    return {level: '生活自理', tone: 'success'};
  },
  validate: requireFields(adlScoreKeys)
};

const analgesiaDefinition: AssessmentDefinition = {
  kind: 'analgesia', legacyFormKey: 'Analgesia', title: '镇静评分', shortTitle: 'RASS / LOS',
  category: '专科评分', timestampKey: 'hlDate', scoreField: 'assessmentScore',
  sections: [{key: 'score', title: '镇静状态', fields: [
    datetime(),
    radio('rassSco', 'RASS', [
      opt('+4', '+4 好斗'), opt('+3', '+3 非常躁动'), opt('+2', '+2 躁动'), opt('+1', '+1 不安'), opt('0', '0 清醒平静'),
      opt('-1', '-1 嗜睡'), opt('-2', '-2 轻度镇静'), opt('-3', '-3 中度镇静'), opt('-4', '-4 深度镇静'), opt('-5', '-5 不能唤醒')
    ], true),
    radio('losSco', 'LOS', [opt('1', '1 清醒'), opt('2', '2 嗜睡'), opt('3', '3 对声音有反应'), opt('4', '4 对刺激有反应'), opt('5', '5 无反应')], true)
  ]}],
  calculateScore: (values) => `RASS ${values.rassSco || '未评'} / LOS ${values.losSco || '未评'}`,
  calculateRisk: (_score, values) => {
    const rass = numeric(values.rassSco);
    if (rass >= 2) return {level: '明显躁动', tone: 'danger', measures: '复核疼痛、谵妄和安全风险。'};
    if (rass <= -4) return {level: '深度镇静', tone: 'danger', measures: '加强呼吸和意识监测。'};
    return {level: '持续观察', tone: 'info'};
  },
  validate: requireFields(['rassSco', 'losSco'], 'RASS 与 LOS 至少完成一项')
};

const bradenDefinition: AssessmentDefinition = {
  kind: 'braden', legacyFormKey: 'Braden', title: 'Braden 压疮风险评估', shortTitle: 'Braden',
  category: '风险评估', timestampKey: 'hlDate', scoreField: 'bradenSco',
  sections: [
    {key: 'score', title: '评分项目', note: '15-18分低危，13-14分中危，10-12分高危，9分及以下极高危。', fields: [datetime(), ...bradenFields, totalField('bradenSco')]},
    {key: 'measure', title: '护理措施', fields: [
      multi('bradenMeasure', '当前护理措施', bradenMeasures), text('bradenMeasureOther', '其他措施', true),
      radio('bradenSbnmIs', '是否上报难免', yesNo), text('bradenSbnmIsQt', '难免上报补充'),
      radio('bradenSbysIs', '是否上报压伤', yesNo), text('bradenSbysIsQt', '压伤上报补充')
    ]}
  ],
  calculateScore: (values) => sum(values, bradenScoreKeys), calculateRisk: bradenRisk,
  validate: requireFields(bradenScoreKeys)
};

function bradenQDefinition(withNutrition: boolean): AssessmentDefinition {
  const fields = bradenQFields(withNutrition);
  const scoreField = withNutrition ? 'memo' : 'zongfen';
  return {
    kind: withNutrition ? 'braden-qs-yw' : 'braden-qs',
    legacyFormKey: withNutrition ? 'BradenQS-yw' : 'BradenQS',
    title: withNutrition ? 'Braden Q Scale 评估量表（义乌版）' : 'Braden Q Scale 评估量表',
    shortTitle: withNutrition ? 'Braden Q（义乌）' : 'Braden Q', category: '风险评估', timestampKey: 'hlDate', scoreField,
    sections: [
      {key: 'score', title: '评分项目', fields: [datetime(), ...fields, totalField(scoreField)]},
      {key: 'measure', title: '预防措施', fields: bradenQMeasures}
    ],
    calculateScore: (values) => sum(values, fields.map((field) => field.key)),
    calculateRisk: (score) => {
      const value = numeric(score);
      if (value <= 16) return {level: '高风险', tone: 'danger', measures: '执行儿童压疮高风险预防措施并增加复评频率。'};
      return {level: '持续观察', tone: 'info'};
    },
    validate: requireFields(fields.map((field) => field.key)),
    blockedActions: [
      {key: 'print', label: '打印', message: '该量表的打印模板与 Go PDF 渲染契约尚未配置，当前不能生成正式文书。'},
      {key: 'signature', label: '电子签名', message: '该量表的 CA 电子签名契约尚未接入，当前记录仅保存登录人员标识。'}
    ]
  };
}

const bradenQCopyFields = bradenQFields(true);
const bradenQCopyDefinition: AssessmentDefinition = {
  kind: 'braden-qs-copy', legacyFormKey: 'BradenQS-copy', title: 'Braden Q Scale 评估量表（儿童版）',
  shortTitle: 'Braden Q（儿童）', category: '风险评估', timestampKey: 'hlDate', scoreField: 'memo',
  sections: [
    {
      key: 'score',
      title: '评分项目',
      note: '适用于出生29天至13岁；17-20分每日评估，16分及以下每班评估，20分以上病情变化时复评。',
      fields: [datetime(), ...bradenQCopyFields, totalField('memo')]
    },
    {key: 'measure', title: '预防措施', fields: bradenQMeasures}
  ],
  calculateScore: (values) => sum(values, bradenQCopyFields.map((field) => field.key)),
  calculateRisk: (score) => {
    const value = numeric(score);
    if (value <= 16) return {level: '高风险', tone: 'danger', measures: '每班评估并执行儿童压疮高风险预防措施。'};
    if (value <= 20) return {level: '中风险', tone: 'warning', measures: '每日评估并执行儿童压疮预防措施。'};
    return {level: '持续观察', tone: 'info', measures: '病情变化时重新评估。'};
  },
  validate: requireFields(bradenQCopyFields.map((field) => field.key)),
  blockedActions: [
    {key: 'print', label: '打印', message: '儿童版 Braden Q 的医院打印模板与 Go PDF 渲染契约尚未配置，当前不能生成正式文书。'},
    {key: 'signature', label: '电子签名', message: '儿童版 Braden Q 的 CA 电子签名和签名图片契约尚未接入。'}
  ]
};

const capriniGroups: AssessmentField[] = [
  multi('cap1fen', '1分危险因素', [
    opt('age41_60', '年龄41-60岁', 1), opt('minor_surgery', '小手术', 1), opt('bmi25', 'BMI>25', 1),
    opt('leg_swelling', '下肢肿胀', 1), opt('varicose', '静脉曲张', 1), opt('pregnancy', '妊娠或产后', 1),
    opt('contraceptive', '口服避孕药或激素替代', 1), opt('sepsis', '脓毒症（1个月内）', 1),
    opt('lung_disease', '严重肺部疾病（1个月内）', 1), opt('mi', '急性心肌梗死（1个月内）', 1),
    opt('bed_rest', '内科患者卧床', 1)
  ]),
  multi('cap2fen', '2分危险因素', [
    opt('age60_74', '年龄60-74岁', 2), opt('major_surgery', '大手术>45分钟', 2),
    opt('laparoscopy', '腹腔镜手术>45分钟', 2), opt('malignancy', '恶性肿瘤', 2),
    opt('bed72', '卧床>72小时', 2), opt('central_access', '中心静脉通路', 2)
  ]),
  multi('cap3fen', '3分危险因素', [
    opt('age75', '年龄≥75岁', 3), opt('vte_history', 'VTE病史', 3), opt('vte_family', 'VTE家族史', 3),
    opt('factor_v', '凝血因子V Leiden阳性', 3), opt('prothrombin', '凝血酶原20210A阳性', 3),
    opt('homocysteine', '高同型半胱氨酸血症', 3), opt('lupus', '狼疮抗凝物阳性', 3),
    opt('anticardiolipin', '抗心磷脂抗体阳性', 3), opt('hit', '肝素诱导血小板减少', 3)
  ]),
  multi('cap5fen', '5分危险因素', [
    opt('stroke', '脑卒中（1个月内）', 5), opt('arthroplasty', '选择性下肢关节置换', 5),
    opt('fracture', '髋、骨盆或下肢骨折', 5), opt('spinal', '急性脊髓损伤（1个月内）', 5)
  ])
];

const capriniDefinition: AssessmentDefinition = {
  kind: 'caprini', legacyFormKey: 'Caprini', title: 'Caprini 静脉血栓风险评估', shortTitle: 'Caprini',
  category: '风险评估', timestampKey: 'hlDate', scoreField: 'capSco',
  sections: [{key: 'score', title: '危险因素', fields: [datetime(), ...capriniGroups, totalField('capSco')]}],
  calculateScore: (values) => selectedScore(values, capriniGroups),
  calculateRisk: (score) => {
    const value = numeric(score);
    if (value >= 5) return {level: '极高危', tone: 'danger', measures: '执行药物和机械预防评估。'};
    if (value >= 3) return {level: '高危', tone: 'danger', measures: '评估机械或药物预防。'};
    if (value === 2) return {level: '中危', tone: 'warning', measures: '落实机械预防和早期活动。'};
    return {level: '低危', tone: 'success', measures: '落实基本预防。'};
  },
  validate: requireFields(capriniGroups.map((field) => field.key))
};

const paduaField = multi('paduaWxys', '危险因素', [
  opt('active_cancer', '活动性恶性肿瘤', 3), opt('vte_history', '既往VTE', 3),
  opt('reduced_mobility', '活动受限', 3), opt('thrombophilia', '易栓症', 3),
  opt('trauma_surgery', '近期创伤或手术', 2), opt('age70', '年龄≥70岁', 1),
  opt('heart_respiratory', '心脏或呼吸衰竭', 1), opt('mi_stroke', '急性心梗或缺血性卒中', 1),
  opt('infection_rheumatic', '急性感染或风湿性疾病', 1), opt('obesity', '肥胖 BMI≥30', 1),
  opt('hormonal', '正在接受激素治疗', 1)
]);
const paduaDefinition: AssessmentDefinition = {
  kind: 'padua', legacyFormKey: 'Padua', title: 'Padua 静脉血栓风险评估', shortTitle: 'Padua',
  category: '风险评估', timestampKey: 'hlDate', scoreField: 'paduaSco',
  sections: [{key: 'score', title: '危险因素', note: '0-3分低危，4分及以上高危。', fields: [datetime(), paduaField, totalField('paduaSco')]}],
  calculateScore: (values) => selectedScore(values, [paduaField]),
  calculateRisk: (score) => numeric(score) >= 4
    ? {level: '高危', tone: 'danger', measures: '评估药物预防和/或机械预防。'}
    : {level: '低危', tone: 'success', measures: '执行基本预防。'},
  validate: requireFields(['paduaWxys'])
};

const standardFallFields: AssessmentField[] = [
  radio('zcddexpfMy', '直接判定', [
    opt('1', '完全瘫痪或完全行动障碍', 0), opt('2', '住院前6个月内2次以上跌倒', 14),
    opt('3', '本次住院期间发生跌倒', 14), opt('4', '监护室或急诊抢救室患者', 14), opt('5', '双盲患者', 14)
  ], true),
  radio('zcddexpfNl', '年龄', [opt('1', '60-69岁 1分', 1), opt('2', '70-79岁 2分', 2), opt('3', '≥80岁 3分', 3)]),
  radio('zcddexpfYnbmdd', '近6个月不明原因跌倒', [opt('1', '是 5分', 5), opt('0', '否 0分', 0)]),
  radio('zcddexpfTnxr', '排泄', [opt('1', '失禁 1分', 1), opt('2', '紧迫或频繁 2分', 2), opt('3', '失禁且紧迫频繁 4分', 4)]),
  radio('zcddexpfZyywjr', '高跌倒风险药物', [opt('1', '使用1种 3分', 3), opt('2', '使用2种及以上 5分', 5), opt('3', '24小时内手术镇静 7分', 7)]),
  radio('zcddexpfJrpb', '护理装置', [opt('1', '1种 1分', 1), opt('2', '2种 2分', 2), opt('3', '3种及以上 3分', 3)]),
  radio('zcddexpfHdza', '活动能力', [opt('1', '移动需辅助或监管 1分', 1), opt('2', '步态不稳定 2分', 2), opt('3', '视听障碍影响移动 2分', 2)]),
  radio('zcddexpfYsza', '认知', [opt('1', '定向力障碍 1分', 1), opt('2', '烦躁 2分', 2), opt('3', '认知限制或障碍 2分', 2)])
];
const standardFallScoreKeys = standardFallFields.slice(1).map((field) => field.key);
const fallMeasures = multi('zcddexpfMemo', '其他安全干预措施', [
  opt('1', '视觉/听觉障碍辅助'), opt('2', '正确使用助行器'), opt('3', '体位性低血压药物后卧位或坐位'),
  opt('4', '移开攀爬物体'), opt('5', '潮湿地面抱婴安全告知'), opt('6', '烦躁患者加强看护')
]);

const standardFallDefinition: AssessmentDefinition = {
  kind: 'fall-bed-zcdd', legacyFormKey: 'FallBed-Zcdd', title: '跌倒 / 坠床风险评估', shortTitle: '跌倒坠床（标准）',
  category: '风险评估', timestampKey: 'hlDate', scoreField: 'zcddexpfSco',
  sections: [
    {key: 'score', title: '风险评分', note: '低危0-5分，中危6-13分，高危14分及以上。', fields: [datetime(), ...standardFallFields, totalField('zcddexpfSco')]},
    {key: 'measure', title: '干预措施', fields: [fallMeasures]}
  ],
  calculateScore(values) {
    const direct = standardFallFields[0]?.options?.find((item) => item.value === String(values.zcddexpfMy ?? ''));
    if (direct && values.zcddexpfMy) return direct.score ?? 0;
    return standardFallFields.slice(1).reduce((total, field) => {
      return total + (field.options?.find((item) => item.value === String(values[field.key] ?? ''))?.score ?? 0);
    }, 0);
  },
  calculateRisk: fallRisk,
  validate: requireFields(['zcddexpfMy', ...standardFallScoreKeys])
};

const morseFields: AssessmentField[] = [
  radio('diedaols', '跌倒史', [opt('0', '无 0分'), opt('25', '有 25分')]),
  radio('caoguoygzd', '超过一个医学诊断', [opt('0', '否 0分'), opt('15', '是 15分')]),
  radio('zhuxingqj', '助行器具', [opt('0', '无需/卧床 0分'), opt('15', '拐杖/手杖/助行器 15分'), opt('30', '扶家具行走 30分')]),
  radio('jingmaisr', '静脉输入', [opt('0', '无 0分'), opt('20', '有 20分')]),
  radio('butai', '步态', [opt('0', '正常/卧床 0分'), opt('10', '虚弱 10分'), opt('20', '受损 20分')]),
  radio('jingshenzt', '精神状态', [opt('0', '了解自身能力 0分'), opt('15', '高估或忘记限制 15分')])
];
const morseKeys = morseFields.map((field) => field.key);
const commonFallPrevention = multi('yufangcs', '预防措施', [
  opt('1', '环境及通道保持畅通'), opt('2', '呼叫器和常用物品可及'), opt('3', '病床保持最低位置并制动'),
  opt('4', '穿防滑鞋'), opt('5', '活动时协助或监管'), opt('6', '跌倒风险标识'), opt('7', '家属陪护')
]);

const fallXhDefinition: AssessmentDefinition = {
  kind: 'fall-bed-xh', legacyFormKey: 'FallBed-Xh', title: 'Morse 跌倒风险评估（新华）', shortTitle: 'Morse（新华）',
  category: '风险评估', timestampKey: 'pgDate', scoreField: 'zongfen',
  sections: [
    {key: 'score', title: 'Morse 评分', fields: [datetime('pgDate'), ...morseFields, totalField('zongfen')]},
    {key: 'measure', title: '危险因子与措施', fields: [
      multi('weixianyz', '危险因子', [opt('1', '高龄'), opt('2', '感觉或认知障碍'), opt('3', '行动不稳'), opt('4', '高风险药物')]),
      commonFallPrevention
    ]}
  ],
  calculateScore: (values) => sum(values, morseKeys), calculateRisk: morseRisk,
  validate: requireFields(morseKeys)
};

const fallYhFields: AssessmentField[] = [
  multi('lcPdf', '临床判定法', [opt('high_risk', '存在明确临床高风险', 25), opt('recent_fall', '近期跌倒', 25)]),
  radio('ywDds', '有无跌倒史', [opt('0', '无 0分', 0), opt('25', '有 25分', 25)]),
  radio('cgygJbzd', '超过一个疾病诊断', [opt('0', '否 0分', 0), opt('15', '是 15分', 15)]),
  radio('xzfzGj', '行走辅助工具', [opt('0', '无需/卧床 0分', 0), opt('15', '拐杖/手杖 15分', 15), opt('30', '扶家具 30分', 30)]),
  radio('zmSy', '静脉输液', [opt('0', '无 0分', 0), opt('20', '有 20分', 20)]),
  radio('bt', '步态', [opt('0', '正常 0分', 0), opt('10', '虚弱 10分', 10), opt('20', '受损 20分', 20)]),
  radio('jsZt', '精神状态', [opt('0', '了解自身能力 0分', 0), opt('15', '高估或忘记限制 15分', 15)])
];
const fallYhDefinition: AssessmentDefinition = {
  kind: 'fall-bed-yh', legacyFormKey: 'FallBed-Yh', title: 'Morse 跌倒风险评估（余杭）', shortTitle: 'Morse（余杭）',
  category: '风险评估', timestampKey: 'pgDate', scoreField: 'fxzPf',
  sections: [{key: 'score', title: '风险评分', note: '低风险<25分，中风险25-45分，高风险>45分。', fields: [datetime('pgDate'), ...fallYhFields, totalField('fxzPf')]}],
  calculateScore: (values) => selectedScore(values, fallYhFields), calculateRisk: morseRisk,
  validate: requireFields(fallYhFields.map((field) => field.key))
};

const fallYwFields: AssessmentField[] = [
  radio('morseJsydds', '跌倒史', [opt('0', '无 0分'), opt('25', '有 25分')]),
  radio('morseJbzd', '疾病诊断', [opt('0', '单一诊断 0分'), opt('15', '多个诊断 15分')]),
  radio('morseBzxybz', '步行辅助', [opt('0', '无需/卧床 0分'), opt('15', '拐杖/手杖 15分'), opt('30', '扶家具 30分')]),
  radio('morseJmsy', '静脉输液', [opt('0', '无 0分'), opt('20', '有 20分')]),
  radio('morseYd', '移动步态', [opt('0', '正常 0分'), opt('10', '虚弱 10分'), opt('20', '受损 20分')]),
  radio('morseRzzt', '认知状态', [opt('0', '了解自身能力 0分'), opt('15', '高估或忘记限制 15分')])
];
const fallYwKeys = fallYwFields.map((field) => field.key);
const fallYwDefinition: AssessmentDefinition = {
  kind: 'fall-bed-yw', legacyFormKey: 'FallBed-Yw', title: 'Morse 跌倒风险评估（义乌）', shortTitle: 'Morse（义乌）',
  category: '风险评估', timestampKey: 'morsePfsj', scoreField: 'morseScore',
  sections: [
    {key: 'score', title: 'Morse 评分', fields: [datetime('morsePfsj'), ...fallYwFields, totalField('morseScore')]},
    {key: 'measure', title: '风险分级', fields: [
      text('lowRisk', '低风险措施', true), text('mediumRisk', '中风险措施', true), text('highRisk', '高风险措施', true),
      text('morseFxdj', '风险等级')
    ]}
  ],
  calculateScore: (values) => sum(values, fallYwKeys), calculateRisk: morseRisk,
  validate: requireFields(fallYwKeys)
};

const pediatricFallFields: AssessmentField[] = [
  radio('nl', '年龄', [opt('4', '<3岁 4分'), opt('3', '3-7岁 3分'), opt('2', '7-13岁 2分'), opt('1', '≥13岁 1分')]),
  radio('xb', '性别', [opt('2', '男 2分'), opt('1', '女 1分')]),
  radio('zd', '诊断', [opt('4', '神经系统诊断 4分'), opt('3', '氧合改变 3分'), opt('2', '心理/行为诊断 2分'), opt('1', '其他诊断 1分')]),
  radio('rzza', '认知障碍', [opt('3', '不了解能力限制 3分'), opt('2', '忘记限制 2分'), opt('1', '定向正常 1分')]),
  radio('hjys', '环境因素', [opt('4', '有跌倒史 4分'), opt('3', '使用辅助装置 3分'), opt('2', '卧床 2分'), opt('1', '门诊活动 1分')]),
  radio('zjmz', '手术/麻醉/镇静反应', [opt('3', '24小时内 3分'), opt('2', '48小时内 2分'), opt('1', '超过48小时 1分')]),
  radio('ywsy', '药物使用', [opt('3', '多种高风险药物 3分'), opt('2', '一种高风险药物 2分'), opt('1', '其他药物或无 1分')])
];
const pediatricFallKeys = pediatricFallFields.map((field) => field.key);
const pediatricFallDefinition: AssessmentDefinition = {
  kind: 'fall-bed-children-jy', legacyFormKey: 'FallBed-children-jy', title: 'HDFS 儿童跌倒风险评估', shortTitle: '儿童 HDFS',
  category: '风险评估', timestampKey: 'hlDate', scoreField: 'totalValue',
  sections: [
    {key: 'score', title: 'HDFS 评分', note: '总分7-23分；7-11分低风险，12分及以上高风险。', fields: [
      datetime(), ...pediatricFallFields,
      {key: 'zeroGrossScore', label: '无以上风险项', type: 'boolean'},
      totalField('totalValue')
    ]},
    {key: 'sign', title: '评估信息', fields: [text('pgzqm', '评估者签名标识')]}
  ],
  calculateScore: (values) => sum(values, pediatricFallKeys),
  calculateRisk: (score) => numeric(score) >= 12
    ? {level: '高风险', tone: 'danger', measures: '每日评估并执行儿童高风险安全措施。'}
    : {level: '低风险', tone: 'success', measures: '每周评估并执行基础安全措施。'},
  validate: requireFields([...pediatricFallKeys, 'zeroGrossScore'])
};

const gcsFields: AssessmentField[] = [
  radio('eyeRctCod', '睁眼反应（E）', [opt('4', '自发睁眼 4分'), opt('3', '呼唤睁眼 3分'), opt('2', '疼痛睁眼 2分'), opt('1', '无反应 1分')]),
  radio('lanRctCod', '语言反应（V）', [opt('5', '回答切题 5分'), opt('4', '回答不切题 4分'), opt('3', '答非所问 3分'), opt('2', '只能发声 2分'), opt('1', '无反应 1分')]),
  radio('actRctCod', '运动反应（M）', [opt('6', '遵嘱动作 6分'), opt('5', '定位疼痛 5分'), opt('4', '躲避疼痛 4分'), opt('3', '屈曲反应 3分'), opt('2', '伸展反应 2分'), opt('1', '无反应 1分')])
];
const gcsKeys = gcsFields.map((field) => field.key);
const gcsRisk = (score: AssessmentScore): AssessmentRisk | null => {
  const value = numeric(score);
  if (!value) return null;
  if (value <= 8) return {level: '重度意识障碍', tone: 'danger', measures: '加强意识、气道和生命体征监测。'};
  if (value <= 11) return {level: '中度意识障碍', tone: 'warning'};
  if (value <= 14) return {level: '轻度意识障碍', tone: 'info'};
  return {level: '意识清楚', tone: 'success'};
};
const gcsDefinition: AssessmentDefinition = {
  kind: 'gcs', legacyFormKey: 'GCS', title: 'GCS 格拉斯哥昏迷评分', shortTitle: 'GCS',
  category: '专科评分', timestampKey: 'hlDate', scoreField: 'gcsSco',
  sections: [{key: 'score', title: '反应评分', fields: [datetime(), ...gcsFields, totalField('gcsSco')]}],
  calculateScore: (values) => sum(values, gcsKeys), calculateRisk: gcsRisk,
  validate: requireFields(gcsKeys),
  blockedActions: [{key: 'signature', label: '电子签名', message: 'GCS 的 CA 电子签名契约尚未接入，当前记录仅保存登录人员标识。'}]
};

const gcsYwFields: AssessmentField[] = [
  radio('eyeRctCod', '睁眼反应（E）', [
    opt('5', '自发睁眼 4分', 4), opt('4', '呼唤睁眼 3分', 3), opt('3', '疼痛睁眼 2分', 2),
    opt('2', '无反应 1分', 1), opt('1', 'C：因眼肿或骨折不能睁眼', 1)
  ]),
  radio('lanRctCod', '语言反应（V）', [
    opt('7', '正确会话 5分', 5), opt('6', '定向障碍 4分', 4), opt('5', '无意义语言 3分', 3),
    opt('4', '不能理解的声音 2分', 2), opt('3', '不发声 1分', 1), opt('2', 'T：气管插管/切开', 1), opt('1', 'D：既往言语障碍', 1)
  ]),
  radio('actRctCod', '运动反应（M）', [
    opt('6', '执行命令 6分', 6), opt('5', '定位疼痛 5分', 5), opt('4', '回缩 4分', 4),
    opt('3', '屈曲 3分', 3), opt('2', '伸展 2分', 2), opt('1', '无反应 1分', 1)
  ])
];
const gcsYwDefinition: AssessmentDefinition = {
  kind: 'gcs-yw', legacyFormKey: 'GCS-YW', title: '改良 GCS 评分（义乌）', shortTitle: '改良 GCS',
  category: '专科评分', timestampKey: 'hlDate', scoreField: 'gcsSco',
  sections: [{key: 'score', title: '最好反应评分', fields: [datetime(), ...gcsYwFields, totalField('gcsSco')]}],
  calculateScore: (values) => gcsYwFields.reduce((total, field) => {
    return total + (field.options?.find((item) => item.value === String(values[field.key] ?? ''))?.score ?? 0);
  }, 0),
  calculateRisk: gcsRisk,
  validate: requireFields(gcsYwFields.map((field) => field.key)),
  blockedActions: [{key: 'signature', label: '电子签名', message: '改良 GCS 的 CA 电子签名契约尚未接入，当前记录仅保存登录人员标识。'}]
};

export type NrsDictionaryItem = {
  infocode?: string | number;
  info?: string;
  remark?: string | number;
};

const nrsDictionaryGroups = [
  {mode: '2', groups: [{typeCode: 'XTPG_TTPF_VRS_COD', label: '主诉疼痛等级'}]},
  {mode: '4', groups: [
    {typeCode: 'TTPF_XWX_LB_COD', label: '脸部表情'}, {typeCode: 'TTPF_XWX_XX_COD', label: '下肢活动'},
    {typeCode: 'TTPF_XWX_JZL_COD', label: '身体活动'}, {typeCode: 'TTPF_XWX_FS_COD', label: '哭泣'},
    {typeCode: 'TTPF_XWX_AF_COD', label: '安抚反应'}
  ]},
  {mode: '5', groups: [
    {typeCode: 'TTPF_FLACC_L_COD', label: '脸部表情'}, {typeCode: 'TTPF_FLACC_T_COD', label: '腿部活动'},
    {typeCode: 'TTPF_FLACC_HDL_COD', label: '活动度'}, {typeCode: 'TTPF_FLACC_KN_COD', label: '哭闹'},
    {typeCode: 'TTPF_FLACC_KAWX_COD', label: '可安慰性'}
  ]},
  {mode: '6', groups: [
    {typeCode: 'TTPF_PAINAD_HX_COD', label: '呼吸'}, {typeCode: 'TTPF_PAINAD_FMSYBD_COD', label: '负面声音表达'},
    {typeCode: 'TTPF_PAINAD_MBBQ_COD', label: '面部表情'}, {typeCode: 'TTPF_PAINAD_STYY_COD', label: '身体语言'},
    {typeCode: 'TTPF_PAINAD_KAFCD_COD', label: '可安抚程度'}
  ]},
  {mode: '7', groups: [
    {typeCode: 'TTPF_TTGCB_MBBQ_COD', label: '面部表情'}, {typeCode: 'TTPF_TTGCB_ZTHD_COD', label: '肢体活动'},
    {typeCode: 'TTPF_TTGCB_HXJNS_COD', label: '呼吸机顺应性'}, {typeCode: 'TTPF_TTGCB_JZL_COD', label: '肌张力'}
  ]},
  {mode: '9', groups: [
    {typeCode: 'TTPF_NIPS_MB_COD', label: '面部表情'}, {typeCode: 'TTPF_NIPS_KN_COD', label: '哭闹'},
    {typeCode: 'TTPF_NIPS_HX_COD', label: '呼吸型态'}, {typeCode: 'TTPF_NIPS_SB_COD', label: '上臂动作'},
    {typeCode: 'TTPF_NIPS_T_COD', label: '腿部动作'}, {typeCode: 'TTPF_NIPS_JX_COD', label: '觉醒状态'}
  ]}
] as const;

export const nrsDictionaryTypeCodes = nrsDictionaryGroups.flatMap(({groups}) => groups.map(({typeCode}) => typeCode));
const nrsDynamicFieldPrefix = 'nrsCriterion_';
const nrsBlockedFieldPrefix = 'nrsDictionaryBlocked';
let configuredNrsModes = new Set<string>();
let nrsDictionaryLoadError = '';

function nrsFieldKey(mode: string, index: number) {
  return `${nrsDynamicFieldPrefix}${mode}_${index}`;
}

function nrsDictionaryOptions(items: NrsDictionaryItem[] | undefined): AssessmentOption[] {
  return (items || []).flatMap((item) => {
    const score = Number(item.remark);
    const label = String(item.info ?? '').trim();
    if (!Number.isFinite(score) || !label) return [];
    return [opt(String(score), label, score)];
  });
}

function prepareNrsValues(values: AssessmentValues): AssessmentValues {
  const next = {...values};
  const mode = String(next.nrsType ?? '');
  const selectedGroup = nrsDictionaryGroups.find((group) => group.mode === mode);
  for (const group of nrsDictionaryGroups) {
    group.groups.forEach((_item, index) => {
      if (group.mode !== mode) delete next[nrsFieldKey(group.mode, index)];
    });
  }
  if (!selectedGroup) {
    next.nrsXmbg = '';
    if (['0', '1', '3', '8'].includes(mode) && (next.nrsSco === undefined || next.nrsSco === '')) next.nrsSco = 0;
    return next;
  }
  let selected = selectedGroup.groups.map((_group, index) => String(next[nrsFieldKey(mode, index)] ?? ''));
  if (mode === '2' && selected[0] === '' && next.nrsSco !== undefined && next.nrsSco !== '') {
    selected = [String(next.nrsSco)];
    next[nrsFieldKey(mode, 0)] = selected[0];
  } else if (mode !== '2' && selected.every((value) => value === '')) {
    const legacyScores = String(next.nrsXmbg ?? '').split(',').map((value) => value.trim());
    if (legacyScores.length === selectedGroup.groups.length && legacyScores.every((value) => value !== '')) {
      selected = legacyScores;
      selected.forEach((value, index) => { next[nrsFieldKey(mode, index)] = value; });
    }
  }
  if (mode === '2') {
    next.nrsSco = selected[0] === '' ? '' : numeric(selected[0]);
    next.nrsXmbg = '';
    return next;
  }
  next.nrsXmbg = selected.join(',');
  next.nrsSco = selected.some((value) => value === '') ? '' : selected.reduce((total, value) => total + numeric(value), 0);
  return next;
}

const nrsDefinition: AssessmentDefinition = {
  kind: 'nrs', legacyFormKey: 'NRS', title: 'NRS 疼痛评分', shortTitle: 'NRS 疼痛',
  category: '专科评分', timestampKey: 'hlDate', scoreField: 'nrsSco',
  sections: [
    {key: 'score', title: '疼痛评分', fields: [
      datetime(),
      radio('nrsType', '评分方式', [
        opt('0', '数字评分'), opt('1', '脸谱评分'), opt('2', '主诉疼痛评分'), opt('3', '视觉模拟评分'),
        opt('4', '行为学量表'), opt('5', 'FLACC'), opt('6', 'PAINAD'), opt('7', '危重患者疼痛观察'),
        opt('8', '标尺评分'), opt('9', 'NIPS 新生儿评分')
      ], true),
      {
        ...scoreScale('nrsSco', '疼痛程度', 0, 10),
        showWhen: {key: 'nrsType', values: ['0', '1', '3', '8']}
      },
      {key: 'nrsDictionaryBlocked', label: '评分字典', type: 'blocked', wide: true,
        showWhen: {key: 'nrsType', values: ['2', '4', '5', '6', '7', '9']},
        message: '该评分方式依赖旧系统 TTPF_* 临床字典，字典加载完成前禁止录入。'}
    ]},
    {key: 'detail', title: '疼痛详情', fields: [
      text('nrsTtbw', '疼痛部位', true), text('nrsTtxz', '疼痛性质', true), text('nrsTtsj', '疼痛时间'),
      text('nrsTtkz', '疼痛控制', true), area('nrsMemo', '备注')
    ]}
  ],
  prepareValues: prepareNrsValues,
  calculateScore: (values) => values.nrsSco === '' || values.nrsSco === undefined ? null : numeric(values.nrsSco),
  calculateRisk: (score) => {
    const value = numeric(score);
    if (value >= 7) return {level: '重度疼痛', tone: 'danger', measures: '立即通知医师处理并密切复评。'};
    if (value >= 4) return {level: '中度疼痛', tone: 'warning', measures: '每8小时评估疼痛程度、性质、部位和频率。'};
    if (value >= 1) return {level: '轻度疼痛', tone: 'info', measures: '每日评估并落实非药物或医嘱止痛。'};
    return {level: '无痛', tone: 'success'};
  },
  validate(values) {
    const mode = String(values.nrsType ?? '');
    const group = nrsDictionaryGroups.find((item) => item.mode === mode);
    if (group && !configuredNrsModes.has(mode)) {
      return nrsDictionaryLoadError || '当前项目缺少该 NRS 模式的真实 TTPF_* 临床字典，不能保存评分。';
    }
    if (group && group.groups.some((_item, index) => String(values[nrsFieldKey(mode, index)] ?? '') === '')) {
      return '请完成当前疼痛评分方式的全部评分项目。';
    }
    return requireFields(['nrsType', 'nrsSco'], '请选择评分方式并完成疼痛评分')(values);
  }
};

export function configureNrsClinicalDictionaries(
  itemsByType: Record<string, NrsDictionaryItem[]>,
  loadError = ''
) {
  const section = nrsDefinition.sections[0]!;
  const staticFields = section.fields.filter((field) => {
    return !field.key.startsWith(nrsDynamicFieldPrefix) && !field.key.startsWith(nrsBlockedFieldPrefix);
  });
  const dynamicFields: AssessmentField[] = [];
  configuredNrsModes = new Set<string>();
  nrsDictionaryLoadError = loadError;

  for (const group of nrsDictionaryGroups) {
    const missing = group.groups.filter(({typeCode}) => nrsDictionaryOptions(itemsByType[typeCode]).length === 0).map(({typeCode}) => typeCode);
    if (missing.length) {
      dynamicFields.push({
        key: `${nrsBlockedFieldPrefix}_${group.mode}`, label: '评分字典', type: 'blocked', wide: true,
        showWhen: {key: 'nrsType', values: [group.mode]},
        message: loadError || `当前项目缺少真实临床字典：${missing.join('、')}。该评分方式已禁止录入。`
      });
      continue;
    }
    configuredNrsModes.add(group.mode);
    group.groups.forEach(({typeCode, label}, index) => {
      dynamicFields.push({
        ...radio(nrsFieldKey(group.mode, index), label, nrsDictionaryOptions(itemsByType[typeCode]), true),
        showWhen: {key: 'nrsType', values: [group.mode]}
      });
    });
  }

  section.fields = [...staticFields, ...dynamicFields];
}

const nsarsFields: AssessmentField[] = [
  radio('yiban', '一般情况', [opt('1', '胎龄>38周'), opt('2', '33周<胎龄<38周'), opt('3', '28周<胎龄<33周'), opt('4', '胎龄<28周')]),
  radio('yishi', '意识状态', [opt('1', '警觉活跃'), opt('2', '昏睡'), opt('3', '仅对疼痛有反应'), opt('4', '对疼痛反应迟钝')]),
  radio('yidong', '移动', [opt('1', '不受限'), opt('2', '轻度受限'), opt('3', '严重受限'), opt('4', '完全受限')]),
  radio('huodong', '活动', [opt('1', '婴儿床'), opt('2', '暖床'), opt('3', '辐射台无薄膜'), opt('4', '辐射台使用薄膜')]),
  radio('yingyang', '营养', [opt('1', '奶瓶/母乳满足需要'), opt('2', '管饲满足需要'), opt('3', '奶量不足'), opt('4', '静脉营养')]),
  radio('chaoshi', '潮湿', [opt('1', '通常干燥'), opt('2', '偶尔潮湿'), opt('3', '时常潮湿'), opt('4', '持续潮湿')])
];
const nsarsKeys = nsarsFields.map((field) => field.key);
const nsarsDefinition: AssessmentDefinition = {
  kind: 'nsars', legacyFormKey: 'NSARS', title: '新生儿皮肤风险评估量表（NSARS）', shortTitle: 'NSARS',
  category: '风险评估', timestampKey: 'hlDate', scoreField: 'nsarsSco',
  sections: [{key: 'score', title: '皮肤风险评分', note: '13-16分每日评估，17分及以上每班评估。', fields: [datetime(), ...nsarsFields, totalField('nsarsSco')]}],
  calculateScore: (values) => sum(values, nsarsKeys),
  calculateRisk: (score) => {
    const value = numeric(score);
    if (value >= 17) return {level: '高风险', tone: 'danger', measures: '每班评估并执行新生儿皮肤保护措施。'};
    if (value >= 13) return {level: '中风险', tone: 'warning', measures: '每日评估并记录。'};
    return {level: '低风险', tone: 'success'};
  },
  validate: requireFields(nsarsKeys),
  blockedActions: [{key: 'print', label: '打印', message: 'NSARS 打印模板与 Go PDF 渲染契约尚未配置，当前不能生成正式文书。'}]
};

const dermatitisFields: AssessmentField[] = [
  radio('sjxpyCiwlx', '刺激物类型', [opt('1', '成型粪便和/或尿液 1分'), opt('2', '软便混合或未混合尿液 2分'), opt('3', '水样便和/或尿液 3分')]),
  radio('sjxpyCjsj', '刺激时间', [opt('1', '床单尿布≤8小时更换 1分'), opt('2', '≤4小时更换 2分'), opt('3', '≤2小时更换 3分')]),
  radio('sjxpyHypfzk', '会阴皮肤状况', [opt('1', '干净完整 1分'), opt('2', '红斑/皮炎 2分'), opt('3', '剥落/糜烂 3分')]),
  radio('sjxpyYxys', '影响因素', [opt('1', '0-1个 1分'), opt('2', '2个 2分'), opt('3', '3个及以上 3分')])
];
const dermatitisKeys = dermatitisFields.map((field) => field.key);
const dermatitisDefinition: AssessmentDefinition = {
  kind: 'incontinence-dermatitis', legacyFormKey: 'incontinenceDermatitis', title: '失禁性皮炎风险评估', shortTitle: '失禁性皮炎',
  category: '风险评估', timestampKey: 'hlDate', scoreField: 'sjxpySco',
  sections: [
    {key: 'screen', title: '危险因素筛查', fields: [datetime(), radio('sjxpyFlag', '是否存在风险', yesNo), multi('sjxpyYspg', '危险因素', [opt('1', '失禁'), opt('2', '潮湿'), opt('3', '管饲营养'), opt('4', '低蛋白'), opt('5', '感染')])]},
    {key: 'score', title: '风险评分', fields: [...dermatitisFields, totalField('sjxpySco')]}
  ],
  calculateScore: (values) => `${sum(values, dermatitisKeys)}分`,
  calculateRisk: (score) => {
    const value = numeric(String(score ?? '').replace('分', ''));
    if (value >= 9) return {level: '高风险', tone: 'danger', measures: '加强清洁、隔离保护和失禁管理。'};
    if (value >= 5) return {level: '中风险', tone: 'warning', measures: '落实皮肤保护和潮湿管理。'};
    return {level: '低风险', tone: 'success'};
  },
  validate: requireFields(dermatitisKeys),
  blockedActions: [
    {key: 'print', label: '打印', message: '失禁性皮炎量表打印模板与 Go PDF 渲染契约尚未配置，当前不能生成正式文书。'},
    {key: 'signature', label: '电子签名', message: '失禁性皮炎量表的 CA 电子签名契约尚未接入。'}
  ]
};

const nutritionDefinition: AssessmentDefinition = {
  kind: 'nutrition', legacyFormKey: 'nutrition', title: '营养风险筛查', shortTitle: '营养风险',
  category: '风险评估', timestampKey: 'hlDate', scoreField: 'totalScore',
  sections: [{key: 'score', title: '营养风险评分', fields: [
    datetime(),
    radio('yysspfCode', '营养受损评分', [opt('0', '无受损 0分'), opt('1', '轻度受损 1分'), opt('2', '中度受损 2分'), opt('3', '重度受损 3分')], true),
    text('yysspfTitle', '营养受损类别编码'),
    radio('jbxgpfCode', '疾病相关评分', [opt('0', '需要正常 0分'), opt('1', '轻度增加 1分'), opt('2', '中度增加 2分'), opt('3', '重度增加 3分')], true),
    text('jbxgpfTitle', '疾病相关类别编码'),
    radio('nlpf', '年龄评分', [opt('0', '<70岁 0分'), opt('1', '≥70岁 1分')]),
    totalField('totalScore'), area('nutritionMemo', '备注')
  ]}],
  calculateScore: (values) => sum(values, ['yysspfCode', 'jbxgpfCode', 'nlpf']),
  calculateRisk: (score) => numeric(score) >= 3
    ? {level: '存在营养风险', tone: 'danger', measures: '启动营养干预评估并动态复评。'}
    : {level: '暂无营养风险', tone: 'success'},
  validate: requireFields(['yysspfCode', 'jbxgpfCode', 'nlpf']),
  blockedActions: [{key: 'signature', label: '电子签名', message: '营养风险筛查的 CA 电子签名契约尚未接入，当前记录仅保存登录人员标识。'}]
};

const tsFields: AssessmentField[] = [
  radio('tsHuxipinlv', '呼吸频率', [opt('4', '10-24次/分 4分'), opt('3', '25-35次/分 3分'), opt('2', '>35次/分 2分'), opt('1', '<10次/分 1分'), opt('0', '无呼吸 0分')]),
  radio('tsHuxifudu', '呼吸幅度', [opt('1', '正常 1分'), opt('0', '浅表/困难 0分')]),
  radio('tsShousuoya', '收缩压', [opt('4', '≥90mmHg 4分'), opt('3', '70-89mmHg 3分'), opt('2', '50-69mmHg 2分'), opt('1', '<50mmHg 1分'), opt('0', '未测得 0分')]),
  radio('tsXueguan', '毛细血管充盈', [opt('2', '正常≤2秒 2分'), opt('1', '延迟>2秒 1分'), opt('0', '无充盈 0分')]),
  radio('tsGcsTotal', 'GCS总分换算', [opt('5', 'GCS 14-15分：5分'), opt('4', 'GCS 11-13分：4分'), opt('3', 'GCS 8-10分：3分'), opt('2', 'GCS 5-7分：2分'), opt('1', 'GCS 3-4分：1分')])
];
const tsKeys = tsFields.map((field) => field.key);
const tsDefinition: AssessmentDefinition = {
  kind: 'ts', legacyFormKey: 'ts', title: 'TS 创伤评分', shortTitle: 'TS',
  category: '专科评分', timestampKey: 'hlDate', scoreField: 'tsTotal',
  sections: [{key: 'score', title: '创伤评分', fields: [datetime(), ...tsFields, totalField('tsTotal')]}],
  calculateScore: (values) => sum(values, tsKeys),
  calculateRisk: (score) => numeric(score) <= 10
    ? {level: '重度创伤风险', tone: 'danger', measures: '立即加强生命支持和创伤救治评估。'}
    : {level: '持续监测', tone: 'info'},
  validate: requireFields(tsKeys)
};

export const standaloneAssessmentDefinitions: AssessmentDefinition[] = [
  adlDefinition,
  bradenDefinition,
  bradenQDefinition(false),
  bradenQCopyDefinition,
  bradenQDefinition(true),
  standardFallDefinition,
  fallXhDefinition,
  fallYhDefinition,
  fallYwDefinition,
  pediatricFallDefinition,
  capriniDefinition,
  paduaDefinition,
  nrsDefinition,
  analgesiaDefinition,
  gcsDefinition,
  gcsYwDefinition,
  nsarsDefinition,
  dermatitisDefinition,
  nutritionDefinition,
  tsDefinition
];
