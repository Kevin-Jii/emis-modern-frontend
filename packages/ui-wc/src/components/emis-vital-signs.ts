import {LitElement, css, html, nothing} from 'lit';
import {customElement, property} from 'lit/decorators.js';

export type VitalSignField = 'tmpNbr' | 'hrtRte' | 'breNbr' | 'sbpupNbr' | 'sbpdownNbr' | 'oxyNbr' | 'xt' | 'xtFlag';

export type VitalSignsValue = {
  tmpNbr: number | null;
  hrtRte: number | null;
  breNbr: number | null;
  sbpupNbr: number | null;
  sbpdownNbr: number | null;
  oxyNbr: number | null;
  xt: number | null;
  xtFlag: string;
};

export type VitalSignsVisibility = Partial<Record<VitalSignField, boolean>>;

const iconUrls = {
  temperature: new URL('../assets/vital-signs/thermometer-half.svg', import.meta.url).href,
  heartRate: new URL('../assets/vital-signs/heart-fill.svg', import.meta.url).href,
  breathing: new URL('../assets/vital-signs/lungs-fill.svg', import.meta.url).href,
  bloodPressure: new URL('../assets/vital-signs/speedometer.svg', import.meta.url).href,
  oxygen: new URL('../assets/vital-signs/droplet-half.svg', import.meta.url).href,
  glucose: new URL('../assets/vital-signs/moisture.svg', import.meta.url).href
};

@customElement('emis-vital-signs')
export class EmisVitalSigns extends LitElement {
  static styles = css`
    :host {
      display: block;
      min-width: 0;
      container-type: inline-size;
      color: #435166;
      font: 12px/1.4 Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }

    * { box-sizing: border-box; }
    input, select { font: inherit; }

    .vitals-grid {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 8px;
    }

    .vital-card {
      min-width: 0;
      overflow: hidden;
      border: 1px solid #dbe2eb;
      border-radius: 5px;
      background: #fff;
      box-shadow: 0 1px 2px rgb(31 55 81 / 5%);
      transition: border-color .15s ease, box-shadow .15s ease;
    }

    .vital-card:focus-within {
      border-color: var(--emis-primary, #0c68d6);
      box-shadow: 0 0 0 2px color-mix(in srgb, var(--emis-primary, #0c68d6) 14%, transparent);
    }

    .vital-card.danger {
      border-color: #f09a96;
      background: #fffafa;
    }

    .vital-card.danger:focus-within { box-shadow: 0 0 0 2px rgb(211 59 48 / 12%); }

    .card-title {
      display: flex;
      min-height: 31px;
      align-items: center;
      gap: 7px;
      padding: 6px 9px;
      border-bottom: 1px solid #e4e9ef;
      color: #4d5b6e;
      font-weight: 650;
      white-space: nowrap;
    }

    .icon {
      width: 16px;
      height: 16px;
      flex: 0 0 16px;
      background: currentColor;
      mask: var(--vital-icon) center / contain no-repeat;
      -webkit-mask: var(--vital-icon) center / contain no-repeat;
    }

    .temperature { color: #2379e8; }
    .heart-rate { color: #ed454f; }
    .breathing { color: #20a86b; }
    .blood-pressure { color: #f06d3c; }
    .oxygen { color: #169bd5; }
    .glucose { color: #2f6ec9; }

    .input-row {
      display: flex;
      min-width: 0;
      min-height: 40px;
      align-items: center;
      background: #fff;
    }

    .danger .input-row { background: #fffafa; }

    input[type='number'] {
      width: 100%;
      min-width: 0;
      height: 40px;
      padding: 3px 7px;
      border: 0;
      outline: 0;
      background: transparent;
      color: var(--emis-primary, #0c68d6);
      font-size: 20px;
      font-weight: 650;
      line-height: 1;
      letter-spacing: 0;
    }

    input[type='number']:disabled,
    select:disabled {
      cursor: not-allowed;
      background: #f5f7fa;
      color: #98a2af;
    }

    .danger input[type='number'] { color: #d33b30; }

    .pressure-inputs {
      display: grid;
      width: 100%;
      min-width: 0;
      grid-template-columns: minmax(0, 1fr) 14px minmax(0, 1fr);
      align-items: center;
    }

    .pressure-inputs input { padding-right: 2px; }
    .pressure-inputs input:last-child { padding-left: 2px; }
    .separator { color: #6f7c8d; font-size: 18px; font-weight: 600; text-align: center; }

    .glucose-inputs {
      display: grid;
      width: 100%;
      min-width: 0;
      grid-template-columns: 49px minmax(0, 1fr);
      align-items: stretch;
    }

    .glucose-inputs select {
      width: 49px;
      min-width: 0;
      border: 0;
      border-right: 1px solid #e2e7ed;
      outline: 0;
      background: #fafbfd;
      color: #667386;
      font-size: 11px;
      text-align: center;
    }

    .glucose-inputs select:focus-visible { color: var(--emis-primary, #0c68d6); }

    @container (max-width: 1040px) {
      .vitals-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    }

    @container (max-width: 620px) {
      .vitals-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }

    @media (prefers-reduced-motion: reduce) {
      .vital-card { transition: none; }
    }
  `;

  @property({attribute: false}) value: VitalSignsValue = {
    tmpNbr: null,
    hrtRte: null,
    breNbr: null,
    sbpupNbr: null,
    sbpdownNbr: null,
    oxyNbr: null,
    xt: null,
    xtFlag: ''
  };
  @property({attribute: false}) visibility: VitalSignsVisibility = {};
  @property({attribute: false}) dangerFields: VitalSignField[] = [];
  @property({attribute: 'disabled', type: Boolean}) disabled = false;

  // 未传显隐配置时默认展示字段，兼容各框架直接使用组件的场景。
  private fieldVisible(field: VitalSignField) {
    return this.visibility[field] !== false;
  }

  // 将可空数值转换为输入框字符串，避免空数据被错误展示成 0。
  private inputValue(value: number | null) {
    return value === null || value === undefined ? '' : String(value);
  }

  // 将原生输入值安全转换为可空数字，非法内容不会写入业务模型。
  private nullableNumber(value: string) {
    if (value.trim() === '') return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  // 合并单个体征字段并派发跨框架事件，Vue 和 React 共用同一数据契约。
  private updateValue(field: VitalSignField, nextValue: number | string | null) {
    this.value = {...this.value, [field]: nextValue};
    this.dispatchEvent(new CustomEvent('emis-vital-signs-change', {
      bubbles: true,
      composed: true,
      detail: {value: this.value, field}
    }));
  }

  // 接收数值输入的实时事件并保留空值语义，确保评分和危险值联动不滞后。
  private handleNumberChange(field: Exclude<VitalSignField, 'xtFlag'>, event: Event) {
    this.updateValue(field, this.nullableNumber((event.target as HTMLInputElement).value));
  }

  // 接收血糖状态选择并交由宿主执行业务互斥联动。
  private handleGlucoseFlagChange(event: Event) {
    this.updateValue('xtFlag', (event.target as HTMLSelectElement).value);
  }

  // 判断单项卡片是否包含危险值，血压任一值危险时整块提示。
  private cardDanger(...fields: VitalSignField[]) {
    return fields.some(field => this.dangerFields.includes(field));
  }

  // 生成有单位、语义图标和紧凑数值输入的单项生命体征块。
  private renderNumberCard(options: {
    field: Exclude<VitalSignField, 'xtFlag' | 'sbpupNbr' | 'sbpdownNbr'>;
    label: string;
    icon: string;
    iconClass: string;
    min: number;
    max: number;
    step?: number;
  }) {
    if (!this.fieldVisible(options.field)) return nothing;
    const danger = this.cardDanger(options.field);
    return html`
      <label class=${`vital-card ${danger ? 'danger' : ''}`}>
        <span class="card-title">
          <span class=${`icon ${options.iconClass}`} style=${`--vital-icon: url("${options.icon}")`} aria-hidden="true"></span>
          <span>${options.label}</span>
        </span>
        <span class="input-row">
          <input
            type="number"
            .value=${this.inputValue(this.value[options.field])}
            min=${options.min}
            max=${options.max}
            step=${options.step ?? 1}
            ?disabled=${this.disabled || (options.field === 'xt' && Boolean(this.value.xtFlag))}
            aria-label=${options.label}
            @input=${(event: Event) => this.handleNumberChange(options.field, event)}
          />
        </span>
      </label>
    `;
  }

  // 将收缩压和舒张压组合在同一块内，保持旧字段分别保存。
  private renderBloodPressureCard() {
    if (!this.fieldVisible('sbpupNbr') && !this.fieldVisible('sbpdownNbr')) return nothing;
    const danger = this.cardDanger('sbpupNbr', 'sbpdownNbr');
    return html`
      <div class=${`vital-card ${danger ? 'danger' : ''}`} role="group" aria-label="血压(mmHg)">
        <div class="card-title">
          <span class="icon blood-pressure" style=${`--vital-icon: url("${iconUrls.bloodPressure}")`} aria-hidden="true"></span>
          <span>血压(mmHg)</span>
        </div>
        <div class="input-row pressure-inputs">
          <input
            type="number"
            .value=${this.inputValue(this.value.sbpupNbr)}
            min="0"
            max="300"
            ?disabled=${this.disabled || !this.fieldVisible('sbpupNbr')}
            aria-label="收缩压"
            @input=${(event: Event) => this.handleNumberChange('sbpupNbr', event)}
          />
          <span class="separator" aria-hidden="true">/</span>
          <input
            type="number"
            .value=${this.inputValue(this.value.sbpdownNbr)}
            min="0"
            max="300"
            ?disabled=${this.disabled || !this.fieldVisible('sbpdownNbr')}
            aria-label="舒张压"
            @input=${(event: Event) => this.handleNumberChange('sbpdownNbr', event)}
          />
        </div>
      </div>
    `;
  }

  // 渲染兼容 LO、HI、无和数值互斥规则的血糖体征块。
  private renderGlucoseCard() {
    if (!this.fieldVisible('xt')) return nothing;
    const danger = this.cardDanger('xt');
    return html`
      <div class=${`vital-card ${danger ? 'danger' : ''}`} role="group" aria-label="血糖(mmol/L)">
        <div class="card-title">
          <span class="icon glucose" style=${`--vital-icon: url("${iconUrls.glucose}")`} aria-hidden="true"></span>
          <span>血糖(mmol/L)</span>
        </div>
        <div class="input-row glucose-inputs">
          <select .value=${this.value.xtFlag} ?disabled=${this.disabled} aria-label="血糖状态" @change=${this.handleGlucoseFlagChange}>
            <option value="">数值</option>
            <option value="3">无</option>
            <option value="1">LO</option>
            <option value="2">HI</option>
          </select>
          <input
            type="number"
            .value=${this.inputValue(this.value.xt)}
            min="0"
            max="50"
            step="0.1"
            ?disabled=${this.disabled || Boolean(this.value.xtFlag)}
            aria-label="血糖数值"
            @input=${(event: Event) => this.handleNumberChange('xt', event)}
          />
        </div>
      </div>
    `;
  }

  // 按体温、心率、呼吸、血压、血氧、血糖的旧版顺序渲染体征块。
  render() {
    return html`
      <div class="vitals-grid">
        ${this.renderNumberCard({field: 'tmpNbr', label: '体温(℃)', icon: iconUrls.temperature, iconClass: 'temperature', min: 25, max: 45, step: .1})}
        ${this.renderNumberCard({field: 'hrtRte', label: '心率(次/分)', icon: iconUrls.heartRate, iconClass: 'heart-rate', min: 0, max: 300})}
        ${this.renderNumberCard({field: 'breNbr', label: '呼吸(次/分)', icon: iconUrls.breathing, iconClass: 'breathing', min: 0, max: 100})}
        ${this.renderBloodPressureCard()}
        ${this.renderNumberCard({field: 'oxyNbr', label: '血氧(%)', icon: iconUrls.oxygen, iconClass: 'oxygen', min: 0, max: 100, step: .1})}
        ${this.renderGlucoseCard()}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'emis-vital-signs': EmisVitalSigns;
  }
}
