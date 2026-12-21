/**
 * @emis/permanent-dentition — 恒牙牙位图（原生 JS/HTML/SVG，零框架依赖）
 *
 * FDI 32 颗恒牙四象限（医生视角，患者左右相反）：
 *   右上 18~11 | 左上 21~28
 *   右下 48~41 | 左下 31~38
 * 每颗牙为矢量 SVG：牙齿轮廓（按切牙/尖牙/前磨牙/磨牙分型）+
 * 牙面分区精准点击（B 颊侧 / P 腭侧·L 舌侧 / M 近中 / D 远中 / O 咬合），
 * viewBox 矢量绘制，高清缩放不糊。点击牙号标记整牙。
 *
 * 样式隔离：Shadow DOM，内部样式不外泄、宿主样式不进来，任何项目可直接调用。
 *
 * 用法：
 *   import { createPermanentDentitionChart } from '@emis/permanent-dentition';
 *   const chart = createPermanentDentitionChart(document.querySelector('#teeth'), {
 *     value: { selections: { '18': ['P', 'O'] }, selectedTeeth: ['18'] },
 *     onChange: (value) => console.log(value),
 *   });
 *   chart.getValue(); chart.setValue(v); chart.clear(); chart.destroy();
 */

export const PERMANENT_UPPER_TEETH = [
  '18', '17', '16', '15', '14', '13', '12', '11',
  '21', '22', '23', '24', '25', '26', '27', '28',
];
export const PERMANENT_LOWER_TEETH = [
  '48', '47', '46', '45', '44', '43', '42', '41',
  '31', '32', '33', '34', '35', '36', '37', '38',
];
export const PERMANENT_TEETH = [...PERMANENT_UPPER_TEETH, ...PERMANENT_LOWER_TEETH];
export const PERMANENT_SURFACES = [
  { code: 'P', label: '腭侧' },
  { code: 'L', label: '舌侧' },
  { code: 'B', label: '颊侧' },
  { code: 'D', label: '远中' },
  { code: 'O', label: '咬合' },
  { code: 'M', label: '近中' },
];
// FDI 四象限：医生视角，患者右侧在左
export const PERMANENT_QUADRANTS = [
  { id: 1, label: '右上', teeth: ['18', '17', '16', '15', '14', '13', '12', '11'], upper: true, patientRight: true },
  { id: 2, label: '左上', teeth: ['21', '22', '23', '24', '25', '26', '27', '28'], upper: true, patientRight: false },
  { id: 4, label: '右下', teeth: ['48', '47', '46', '45', '44', '43', '42', '41'], upper: false, patientRight: true },
  { id: 3, label: '左下', teeth: ['31', '32', '33', '34', '35', '36', '37', '38'], upper: false, patientRight: false },
];

const TOOTH_NAMES = {
  1: '中切牙', 2: '侧切牙', 3: '尖牙', 4: '第一前磨牙',
  5: '第二前磨牙', 6: '第一磨牙', 7: '第二磨牙', 8: '第三磨牙',
};
const SURFACE_CODES = PERMANENT_SURFACES.map((s) => s.code);
const SURFACE_LABELS = Object.fromEntries(PERMANENT_SURFACES.map((s) => [s.code, s.label]));

const STYLES = `
:host { display: block; font-family: inherit; color: #303133; }
* { box-sizing: border-box; margin: 0; padding: 0; }
.emis-pd-scroll { overflow-x: auto; }
.emis-pd-board {
  position: relative; min-width: 780px; padding: 8px; font-size: 12px;
  display: grid; grid-template-columns: 1fr 1fr; gap: 28px 36px;
}
.emis-pd-board::before, .emis-pd-board::after {
  content: ''; position: absolute; background: #c0c4cc; pointer-events: none;
}
.emis-pd-board::before { left: 50%; top: 4px; bottom: 4px; width: 2px; transform: translateX(-1px); }
.emis-pd-board::after { top: 50%; left: 4px; right: 4px; height: 2px; transform: translateY(-1px); }
.emis-pd-quadrant { position: relative; }
.emis-pd-qtitle {
  display: flex; align-items: center; gap: 6px; margin-bottom: 6px;
  font-weight: 650; color: #606266;
}
.emis-pd-qtitle .emis-pd-qid {
  display: inline-flex; align-items: center; justify-content: center;
  width: 18px; height: 18px; border-radius: 50%;
  background: #ecf5ff; color: #409eff; font-size: 11px;
}
.emis-pd-teeth { display: grid; grid-template-columns: repeat(8, 1fr); gap: 2px; }
.emis-pd-tooth { display: flex; flex-direction: column; align-items: center; gap: 2px; }
.emis-pd-name { writing-mode: vertical-rl; letter-spacing: 2px; color: #909399; height: 58px; }
.emis-pd-svg { width: 100%; max-width: 56px; height: auto; display: block; }
.emis-pd-outline { fill: #fdfdfd; stroke: #a8abb2; stroke-width: 1.4; }
.emis-pd-root { fill: #f4f6f9; stroke: #c0c4cc; stroke-width: 1.2; }
.emis-pd-zone { fill: rgba(255,255,255,.72); stroke: #c0c4cc; stroke-width: 1; cursor: pointer; transition: fill .12s; }
.emis-pd-zone:hover { fill: #d9ecff; }
.emis-pd-zone[aria-pressed="true"] { fill: #409eff; }
.emis-pd-zone:focus-visible { outline: none; stroke: #409eff; stroke-width: 2; }
.emis-pd-zlabel { font-size: 9.5px; fill: #909399; text-anchor: middle; dominant-baseline: central; pointer-events: none; }
.emis-pd-zone[aria-pressed="true"] + .emis-pd-zlabel { fill: #fff; font-weight: 700; }
.emis-pd-tooth.is-selected .emis-pd-outline { stroke: #409eff; stroke-width: 2.2; }
.emis-pd-num {
  appearance: none; -webkit-appearance: none; background: #fff; color: #606266;
  border: 1px solid #dcdfe6; border-radius: 2px; min-width: 26px; height: 22px;
  font: inherit; font-weight: 650; cursor: pointer; padding: 0 4px;
}
.emis-pd-num:hover:not(:disabled) { border-color: #409eff; color: #409eff; }
.emis-pd-num[aria-pressed="true"] { background: #409eff; border-color: #409eff; color: #fff; }
.emis-pd-num:disabled { cursor: not-allowed; opacity: .55; }
.emis-pd-num:focus-visible { outline: 2px solid #a0cfff; outline-offset: 1px; }
.emis-pd-readonly .emis-pd-zone { cursor: default; }
.emis-pd-readonly .emis-pd-zone:hover { fill: rgba(255,255,255,.72); }
.emis-pd-readonly .emis-pd-zone[aria-pressed="true"]:hover { fill: #409eff; }
`;

// 牙齿轮廓（viewBox 0 0 48 76）：牙根在上、牙冠在下（上颌），下颌整体翻转
function toothOutlinePath(position) {
  const n = Number(position);
  if (n >= 6) { // 磨牙：多根
    return 'M14 6 C13 18 13 26 12 34 L10 58 C10 68 16 72 20 66 C22 63 26 63 28 66 C32 72 38 68 38 58 L36 34 C35 26 35 18 34 6 C30 12 28 20 24 24 C20 20 18 12 14 6 Z';
  }
  if (n >= 4) { // 前磨牙
    return 'M19 4 C18 18 17 28 14 38 L12 56 C12 67 19 71 24 65 C29 71 36 67 36 56 L34 38 C31 28 30 18 29 4 C26 10 22 10 19 4 Z';
  }
  if (n === 3) { // 尖牙：长根尖冠
    return 'M21 2 C20 18 18 30 14 42 L13 54 C15 66 21 74 24 74 C27 74 33 66 35 54 L34 42 C30 30 28 18 27 2 C25 7 23 7 21 2 Z';
  }
  // 切牙：扁冠单根
  return 'M20 4 C19 20 16 32 12 44 L11 64 C11 70 37 70 37 64 L36 44 C32 32 29 20 28 4 C25 9 23 9 20 4 Z';
}

// 牙面分区（牙冠区 x 10..38, y 38..68）：中心 O，四边 B/P·L/M/D，近中朝中线
function surfaceZones(tooth, quadrant) {
  const inner = quadrant.upper ? 'P' : 'L'; // 上颌腭侧 / 下颌舌侧
  const mesialRight = quadrant.patientRight; // 患者右侧近中朝右（中线）
  const left = mesialRight ? 'D' : 'M';
  const right = mesialRight ? 'M' : 'D';
  return [
    { code: 'B', points: '10,40 38,40 31,47 17,47', lx: 24, ly: 43.5 },
    { code: inner, points: '10,66 38,66 31,59 17,59', lx: 24, ly: 62.5 },
    { code: left, points: '10,40 17,47 17,59 10,66', lx: 13, ly: 53 },
    { code: right, points: '38,40 31,47 31,59 38,66', lx: 35, ly: 53 },
    { code: 'O', points: '17,47 31,47 31,59 17,59', lx: 24, ly: 53 },
  ];
}

function toothSvg(tooth, quadrant) {
  const flip = quadrant.upper ? '' : ' transform="translate(0 76) scale(1 -1)"';
  const zones = surfaceZones(tooth, quadrant).map((z) =>
    `<path class="emis-pd-zone" data-tooth="${tooth}" data-surface="${z.code}" ` +
    `points="${z.points}" d="M${z.points.replaceAll(' ', ' L')} Z" tabindex="0" role="button" ` +
    `aria-pressed="false" aria-label="牙位 ${tooth} ${SURFACE_LABELS[z.code]}面 ${z.code}"/>` +
    `<text class="emis-pd-zlabel" x="${z.lx}" y="${z.ly}"${quadrant.upper ? '' : ` transform="translate(0 ${2 * z.ly}) scale(1 -1)"`}>${z.code}</text>`,
  ).join('');
  return `<svg class="emis-pd-svg" viewBox="0 0 48 76" role="group" aria-label="牙位 ${tooth} ${TOOTH_NAMES[tooth[1]]}">` +
    `<g${flip}><path class="emis-pd-root emis-pd-outline" d="${toothOutlinePath(tooth[1])}"/>${zones}</g></svg>`;
}

function normalizeValue(value) {
  const selections = {};
  const selected = new Set();
  for (const tooth of PERMANENT_TEETH) selections[tooth] = [];
  if (!value || typeof value !== 'object') return { selections, selectedTeeth: [] };
  if (Array.isArray(value.teeth)) {
    for (const entry of value.teeth) {
      const tooth = String(entry?.tooth ?? entry?.code ?? '');
      if (!PERMANENT_TEETH.includes(tooth)) continue;
      selections[tooth] = (entry.surfaces || []).filter((c) => SURFACE_CODES.includes(c));
      if (entry.selected || selections[tooth].length) selected.add(tooth);
    }
  } else {
    for (const [tooth, surfaces] of Object.entries(value.selections || {})) {
      if (!PERMANENT_TEETH.includes(tooth)) continue;
      selections[tooth] = (surfaces || []).filter((c) => SURFACE_CODES.includes(c));
      if (selections[tooth].length) selected.add(tooth);
    }
    for (const tooth of value.selectedTeeth || []) {
      if (PERMANENT_TEETH.includes(String(tooth))) selected.add(String(tooth));
    }
  }
  return { selections, selectedTeeth: PERMANENT_TEETH.filter((t) => selected.has(t)) };
}

/**
 * @param {HTMLElement} container 挂载容器（组件在其内创建 Shadow DOM）
 * @param {{value?: object, readonly?: boolean, onChange?: (value: object) => void}} [options]
 * @returns {{getValue: () => object, setValue: (v: object) => void, clear: () => void, destroy: () => void}}
 */
export function createPermanentDentitionChart(container, options = {}) {
  if (!container || typeof container.appendChild !== 'function') {
    throw new TypeError('createPermanentDentitionChart: container 必须是 DOM 元素');
  }
  const host = document.createElement('div');
  host.className = 'emis-permanent-dentition';
  container.appendChild(host);
  const root = host.attachShadow({ mode: 'open' });

  let state = normalizeValue(options.value);
  const readonly = Boolean(options.readonly);

  const style = document.createElement('style');
  style.textContent = STYLES;
  root.appendChild(style);

  const scroll = document.createElement('div');
  scroll.className = 'emis-pd-scroll';
  const board = document.createElement('div');
  board.className = `emis-pd-board${readonly ? ' emis-pd-readonly' : ''}`;
  scroll.appendChild(board);
  root.appendChild(scroll);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  for (const quadrant of PERMANENT_QUADRANTS) {
    const section = el('section', 'emis-pd-quadrant');
    section.setAttribute('aria-label', `${quadrant.label}象限`);
    const title = el('div', 'emis-pd-qtitle');
    title.append(el('span', 'emis-pd-qid', String(quadrant.id)),
      el('span', '', `${quadrant.label} · ${quadrant.teeth[0]}~${quadrant.teeth[7]}`));
    const teeth = el('div', 'emis-pd-teeth');
    for (const tooth of quadrant.teeth) {
      const cell = el('div', 'emis-pd-tooth');
      cell.dataset.toothCell = tooth;
      const name = el('span', 'emis-pd-name', TOOTH_NAMES[tooth[1]]);
      const svgWrap = el('div');
      svgWrap.innerHTML = toothSvg(tooth, quadrant);
      const num = el('button', 'emis-pd-num', tooth[1]);
      num.type = 'button';
      num.disabled = readonly;
      num.dataset.tooth = tooth;
      num.dataset.surface = 'num';
      num.setAttribute('aria-pressed', 'false');
      num.setAttribute('aria-label', `标记牙位 ${tooth}`);
      // 上颌牙号朝中线（下），下颌牙号朝中线（上）
      if (quadrant.upper) cell.append(name, svgWrap, num);
      else cell.append(num, svgWrap, name);
      teeth.appendChild(cell);
    }
    section.append(title, teeth);
    board.appendChild(section);
  }

  function getValue() {
    return {
      selections: Object.fromEntries(
        PERMANENT_TEETH.map((t) => [t, [...state.selections[t]]]),
      ),
      selectedTeeth: [...state.selectedTeeth],
    };
  }

  function render() {
    const selected = new Set(state.selectedTeeth);
    for (const tooth of PERMANENT_TEETH) {
      root.querySelector(`[data-tooth-cell="${tooth}"]`)
        ?.classList.toggle('is-selected', selected.has(tooth));
      root.querySelector(`button[data-tooth="${tooth}"][data-surface="num"]`)
        ?.setAttribute('aria-pressed', String(selected.has(tooth)));
      for (const zone of root.querySelectorAll(`.emis-pd-zone[data-tooth="${tooth}"]`)) {
        zone.setAttribute('aria-pressed',
          String(state.selections[tooth].includes(zone.dataset.surface)));
      }
    }
  }

  function emitChange() {
    render();
    if (typeof options.onChange === 'function') options.onChange(getValue());
  }

  function toggle(tooth, surface) {
    const selected = new Set(state.selectedTeeth);
    if (surface === 'num') {
      if (selected.has(tooth)) {
        selected.delete(tooth);
        state.selections[tooth] = [];
      } else {
        selected.add(tooth);
      }
    } else {
      const surfaces = state.selections[tooth];
      const index = surfaces.indexOf(surface);
      if (index >= 0) surfaces.splice(index, 1);
      else surfaces.push(surface);
      if (surfaces.length) selected.add(tooth);
    }
    state.selectedTeeth = PERMANENT_TEETH.filter((t) => selected.has(t));
    emitChange();
  }

  function onClick(event) {
    if (readonly) return;
    const target = event.target.closest('[data-tooth][data-surface]');
    if (!target || target.disabled) return;
    toggle(target.dataset.tooth, target.dataset.surface);
  }

  function onKeydown(event) {
    if (readonly || (event.key !== 'Enter' && event.key !== ' ')) return;
    const zone = event.target.closest?.('.emis-pd-zone');
    if (!zone) return;
    event.preventDefault();
    toggle(zone.dataset.tooth, zone.dataset.surface);
  }

  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKeydown);
  render();

  return {
    getValue,
    setValue(value) {
      state = normalizeValue(value);
      render();
    },
    clear() {
      state = normalizeValue(null);
      emitChange();
    },
    destroy() {
      root.removeEventListener('click', onClick);
      root.removeEventListener('keydown', onKeydown);
      host.remove();
    },
  };
}

export default createPermanentDentitionChart;
