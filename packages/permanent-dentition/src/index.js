/**
 * @emis/permanent-dentition — 恒牙牙位图（原生 JS/HTML，零框架依赖）
 *
 * 版式沿用老项目 ExpressionControl.vue 的 exp-teeth 矩阵：
 * 上颚/下颚、牙名竖排、每牙牙面 P/L/B/D/O/M 竖排勾选格、
 * 中间牙号右 8..1 | 1..8 左、中线分隔。
 *
 * 样式隔离：组件挂载到 Shadow DOM，内部样式不外泄、宿主样式不进来，
 * 任何项目（Vue/React/原生/iframe 外）都能直接调用，不会样式冲突。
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

const TOOTH_NAMES = {
  1: '中切牙', 2: '侧切牙', 3: '尖牙', 4: '第一前磨牙',
  5: '第二前磨牙', 6: '第一磨牙', 7: '第二磨牙', 8: '第三磨牙',
};
const SURFACE_CODES = PERMANENT_SURFACES.map((s) => s.code);

const STYLES = `
:host { display: block; font-family: inherit; color: #303133; }
* { box-sizing: border-box; margin: 0; padding: 0; }
.emis-pd-scroll { overflow-x: auto; }
.emis-pd-matrix { min-width: 760px; padding: 4px; font-size: 12px; }
.emis-pd-jaw { display: flex; align-items: center; gap: 12px; margin: 10px 0; color: #606266; }
.emis-pd-jaw::before, .emis-pd-jaw::after { content: ''; flex: 1; border-top: 1px solid #dcdfe6; }
.emis-pd-row { display: grid; grid-template-columns: 36px repeat(16, minmax(34px, 1fr)) 36px; align-items: start; gap: 2px; }
.emis-pd-label { display: flex; align-items: center; justify-content: center; min-height: 24px; color: #909399; }
.emis-pd-side { font-weight: 650; color: #303133; }
.emis-pd-name { writing-mode: vertical-rl; justify-self: center; min-height: 58px; letter-spacing: 2px; color: #606266; }
.emis-pd-midline { margin-left: 10px; }
.emis-pd-group { display: grid; }
.emis-pd-cell {
  appearance: none; -webkit-appearance: none; background: #fff; color: #606266;
  border: 1px solid #dcdfe6; width: 100%; height: 24px; padding: 0;
  display: flex; align-items: center; justify-content: center;
  font: inherit; cursor: pointer; border-radius: 0; margin-top: -1px;
}
.emis-pd-group .emis-pd-cell:first-child { border-radius: 2px 2px 0 0; margin-top: 0; }
.emis-pd-group .emis-pd-cell:last-child { border-radius: 0 0 2px 2px; }
.emis-pd-num { border-radius: 2px; font-weight: 650; margin-top: 0; }
.emis-pd-cell:hover:not(:disabled) { border-color: #409eff; color: #409eff; position: relative; z-index: 1; }
.emis-pd-cell[aria-pressed="true"] { background: #409eff; border-color: #409eff; color: #fff; position: relative; z-index: 1; }
.emis-pd-cell:disabled { cursor: not-allowed; opacity: .55; }
.emis-pd-cell:focus-visible { outline: 2px solid #a0cfff; outline-offset: 1px; position: relative; z-index: 2; }
`;

function normalizeValue(value) {
  const selections = {};
  const selected = new Set();
  for (const tooth of PERMANENT_TEETH) selections[tooth] = [];
  if (!value || typeof value !== 'object') return { selections, selectedTeeth: [] };
  // 兼容 payload 形态 { teeth: [{ tooth|code, selected, surfaces }] }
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
  const buttons = new Map(); // key: `${tooth}:${surface|'num'}` -> button

  const style = document.createElement('style');
  style.textContent = STYLES;
  root.appendChild(style);

  const scroll = document.createElement('div');
  scroll.className = 'emis-pd-scroll';
  const matrix = document.createElement('div');
  matrix.className = 'emis-pd-matrix';
  scroll.appendChild(matrix);
  root.appendChild(scroll);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function cellButton(tooth, surface) {
    const isNum = surface === 'num';
    const btn = el('button', `emis-pd-cell${isNum ? ' emis-pd-num' : ''}`,
      isNum ? tooth[1] : surface);
    btn.type = 'button';
    btn.disabled = readonly;
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', isNum ? `标记牙位 ${tooth}` : `牙位 ${tooth} 牙面 ${surface}`);
    btn.dataset.tooth = tooth;
    btn.dataset.surface = surface;
    buttons.set(`${tooth}:${surface}`, btn);
    return btn;
  }

  function jawDivider(text) {
    return el('div', 'emis-pd-jaw', text);
  }

  function nameRow(teeth, midlineTooth) {
    const row = el('div', 'emis-pd-row');
    row.appendChild(el('span', 'emis-pd-label'));
    for (const tooth of teeth) {
      const name = el('span', `emis-pd-name${tooth === midlineTooth ? ' emis-pd-midline' : ''}`,
        TOOTH_NAMES[tooth[1]]);
      row.appendChild(name);
    }
    row.appendChild(el('span', 'emis-pd-label'));
    return row;
  }

  function surfaceRow(teeth, midlineTooth) {
    const row = el('div', 'emis-pd-row');
    row.appendChild(el('span', 'emis-pd-label', '牙面'));
    for (const tooth of teeth) {
      const group = el('div', `emis-pd-group${tooth === midlineTooth ? ' emis-pd-midline' : ''}`);
      for (const surface of PERMANENT_SURFACES) group.appendChild(cellButton(tooth, surface.code));
      row.appendChild(group);
    }
    row.appendChild(el('span', 'emis-pd-label'));
    return row;
  }

  function numberRow(teeth, midlineTooth, leftLabel, rightLabel) {
    const row = el('div', 'emis-pd-row');
    row.appendChild(el('span', 'emis-pd-label emis-pd-side', leftLabel || ''));
    for (const tooth of teeth) {
      const btn = cellButton(tooth, 'num');
      if (tooth === midlineTooth) btn.classList.add('emis-pd-midline');
      row.appendChild(btn);
    }
    row.appendChild(el('span', 'emis-pd-label emis-pd-side', rightLabel || ''));
    return row;
  }

  matrix.append(
    jawDivider('上颚'),
    nameRow(PERMANENT_UPPER_TEETH, '21'),
    surfaceRow(PERMANENT_UPPER_TEETH, '21'),
    numberRow(PERMANENT_UPPER_TEETH, '21', '右', '左'),
    numberRow(PERMANENT_LOWER_TEETH, '31', '', ''),
    surfaceRow(PERMANENT_LOWER_TEETH, '31'),
    jawDivider('下颚'),
  );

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
      buttons.get(`${tooth}:num`)
        .setAttribute('aria-pressed', String(selected.has(tooth)));
      for (const code of SURFACE_CODES) {
        buttons.get(`${tooth}:${code}`)
          .setAttribute('aria-pressed', String(state.selections[tooth].includes(code)));
      }
    }
  }

  function emitChange() {
    render();
    if (typeof options.onChange === 'function') options.onChange(getValue());
  }

  function onClick(event) {
    const btn = event.target.closest('button[data-tooth]');
    if (!btn || btn.disabled) return;
    const { tooth, surface } = btn.dataset;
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

  root.addEventListener('click', onClick);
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
      host.remove();
    },
  };
}

export default createPermanentDentitionChart;
