export type MewsSource = {
  tmpNbr: number | null;
  hrtRte: number | null;
  breNbr: number | null;
  sbpupNbr: number | null;
  senRctCod: string;
};

export type GcsSource = {eyeRctCod: string; lanRctCod: string; actRctCod: string};
export type CramsSource = {cirLvlCod: string; breLvlCod: string; bdyLvlCod: string; sptLvlCod: string; lanLvlCod: string};
export type TriageRecommendationSource = MewsSource & {
  oxyNbr: number | null;
  nrsSco: number | null;
  cstAge: string;
  cstAgeCod: string;
  cspgFlg: string;
  hxknFlg: string;
  xtFlg: string;
  czFlag: string;
  quickTriage: string[];
};

// 将可空评分编码转换为可计算数值，空值保持为 0。
function scoreCode(value: string) {
  const score = Number(value);
  return Number.isFinite(score) ? score : 0;
}

// 按旧版 MEWS 表计算体温分值。
export function calculateTemperatureScore(value: number | null) {
  if (value === null) return 0;
  if (value >= 38.5 || value < 35) return 2;
  return 0;
}

// 按旧版 MEWS 表计算心率分值。
export function calculateHeartRateScore(value: number | null) {
  if (value === null) return 0;
  if (value >= 130) return 3;
  if (value >= 111 || value <= 40) return 2;
  if (value >= 101 || value <= 50) return 1;
  return 0;
}

// 按旧版 MEWS 表计算呼吸频率分值。
export function calculateBreathingScore(value: number | null) {
  if (value === null) return 0;
  if (value >= 30) return 3;
  if (value >= 21 || value < 9) return 2;
  if (value >= 15) return 1;
  return 0;
}

// 按旧版 MEWS 表计算收缩压分值。
export function calculateSystolicPressureScore(value: number | null) {
  if (value === null) return 0;
  if (value <= 70) return 3;
  if (value <= 80 || value >= 200) return 2;
  if (value <= 100) return 1;
  return 0;
}

// 汇总生命体征与清醒程度，保持旧页面的 MEWS 评分算法。
export function calculateMewsScore(source: MewsSource) {
  return calculateTemperatureScore(source.tmpNbr)
    + calculateHeartRateScore(source.hrtRte)
    + calculateBreathingScore(source.breNbr)
    + calculateSystolicPressureScore(source.sbpupNbr)
    + scoreCode(source.senRctCod);
}

// 汇总睁眼、语言和肢体反应，得到 GCS 总分。
export function calculateGcsScore(source: GcsSource) {
  return scoreCode(source.eyeRctCod) + scoreCode(source.lanRctCod) + scoreCode(source.actRctCod);
}

// 汇总循环、呼吸、胸腹、运动和语言，得到 CRAMS 总分。
export function calculateCramsScore(source: CramsSource) {
  return scoreCode(source.cirLvlCod) + scoreCode(source.breLvlCod) + scoreCode(source.bdyLvlCod)
    + scoreCode(source.sptLvlCod) + scoreCode(source.lanLvlCod);
}

// 将旧版 MEWS 分值映射为预检级别：0 一级、1 二级、2 三级、3 四级。
function triageLevelByMews(score: number) {
  if (score >= 6) return 0;
  if (score >= 4) return 1;
  if (score >= 2) return 2;
  return 3;
}

// 判断是否命中旧版直接一级规则，创伤患者沿用更严格的血氧阈值。
function requiresLevelOne(source: TriageRecommendationSource) {
  if (source.hxknFlg === '1' || source.xtFlg === '1' || source.czFlag === '1') return true;
  if (source.tmpNbr !== null && (source.tmpNbr < 32 || source.tmpNbr > 41)) return true;
  if (source.sbpupNbr !== null && (source.sbpupNbr < 70 || source.sbpupNbr >= 220)) return true;
  if (source.breNbr !== null && (source.breNbr <= 8 || source.breNbr >= 36)) return true;
  if (source.hrtRte !== null && (source.hrtRte <= 40 || source.hrtRte >= 180)) return true;
  if (source.oxyNbr === null) return false;
  return source.cspgFlg === '1' ? source.oxyNbr <= 90 : source.oxyNbr < 85;
}

// 判断是否命中旧版直接二级规则，由血压、心率、血氧或 NRS 重度疼痛触发。
function requiresLevelTwo(source: TriageRecommendationSource) {
  const pressure = source.sbpupNbr;
  const heartRate = source.hrtRte;
  const oxygen = source.oxyNbr;
  const nrs = source.nrsSco;
  return (pressure !== null && ((pressure >= 70 && pressure <= 80) || (pressure >= 200 && pressure <= 219)))
    || (heartRate !== null && ((heartRate >= 41 && heartRate <= 50) || (heartRate >= 141 && heartRate <= 179)))
    || (oxygen !== null && oxygen >= 85 && oxygen <= 89)
    || (nrs !== null && nrs >= 8 && nrs <= 10);
}

// 按高龄和创伤两个风险因素逐级提升优先级，最低保持一级。
function promoteForRiskFactors(level: number, source: TriageRecommendationSource) {
  const isElderly = source.cstAgeCod === '0' && Number(source.cstAge) > 75;
  const riskCount = Number(isElderly) + Number(source.cspgFlg === '1');
  return Math.max(0, level - riskCount);
}

// 旧页面用快速分诊区分四级 a/b：有快速分诊为四级 b，否则为四级 a。
function refineLevelFour(level: number, quickTriage: string[]) {
  if (level === 3 && quickTriage.length) return '4';
  if (level === 4 && !quickTriage.length) return '3';
  return String(level);
}

// 完整复刻旧版分级联动，并把重复条件拆成可测试的纯函数，不自动覆盖护士选择。
export function recommendedTriageLevel(source: TriageRecommendationSource) {
  if (requiresLevelOne(source)) return '0';
  const mewsLevel = triageLevelByMews(calculateMewsScore(source));
  if (mewsLevel === 0) return '0';
  const baseLevel = requiresLevelTwo(source) ? Math.min(1, mewsLevel) : mewsLevel;
  return refineLevelFour(promoteForRiskFactors(baseLevel, source), source.quickTriage);
}

// 按旧页面规则把预检级别联动到急诊分区。
export function triageAreaForLevel(level: string) {
  if (level === '0') return '0';
  if (level === '1') return '1';
  if (level === '2' || level === '3' || level === '4') return '2';
  return '';
}
