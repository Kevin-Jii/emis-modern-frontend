import {LitElement, css, html} from 'lit';
import {customElement, property} from 'lit/decorators.js';
import type {LegacyOption, NrsOptionGroup} from './legacy-control.types.js';
import {optionLabel, valueKey} from './legacy-control.types.js';

export type NrsScoreMode = 'scale' | 'facial' | 'vrs' | 'vas' | 'ruler' | 'table';

const faceSpriteUrl = new URL('../assets/nrs/img-NRS-bg.png', import.meta.url).href;
const faceOffsets = [0, 58, 114, 170, 226, 284, 340, 398, 456, 512, 568];
const painLabels = [
  '无痛', '轻度疼痛', '轻度疼痛', '轻度疼痛', '中度疼痛', '中度疼痛',
  '中度疼痛', '重度疼痛', '重度疼痛', '重度疼痛', '剧痛'
];

@customElement('emis-nrs-score')
export class EmisNrsScore extends LitElement {
  static styles = css`
    :host {
      display: block;
      color: #303133;
      font: 12px/1.45 Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }

    button, input { font: inherit; }

    .scale {
      display: grid;
      max-width: 700px;
      grid-template-columns: minmax(360px, 626px) 54px;
      align-items: start;
      gap: 12px;
    }

    .scale-control { min-width: 0; padding: 0 9px; }
    .range { width: 100%; height: 20px; margin: 0; appearance: none; background: transparent; cursor: pointer; }
    .range:disabled { cursor: not-allowed; opacity: .55; }
    .range::-webkit-slider-runnable-track {
      height: 6px;
      border: 1px solid #c7ced8;
      border-radius: 3px;
      background: linear-gradient(90deg, #80b84b 0 30%, #e8b33c 30% 60%, #dc6630 60% 100%);
    }
    .range::-moz-range-track {
      height: 6px;
      border: 1px solid #c7ced8;
      border-radius: 3px;
      background: linear-gradient(90deg, #80b84b 0 30%, #e8b33c 30% 60%, #dc6630 60% 100%);
    }
    .range::-webkit-slider-thumb {
      width: 16px;
      height: 16px;
      margin-top: -6px;
      appearance: none;
      border: 2px solid var(--emis-primary, #0c68d6);
      border-radius: 50%;
      background: #fff;
      box-shadow: 0 1px 3px rgb(25 48 80 / 24%);
    }
    .range::-moz-range-thumb {
      width: 13px;
      height: 13px;
      border: 2px solid var(--emis-primary, #0c68d6);
      border-radius: 50%;
      background: #fff;
      box-shadow: 0 1px 3px rgb(25 48 80 / 24%);
    }
    .range:focus-visible { outline: 2px solid color-mix(in srgb, var(--emis-primary, #0c68d6) 38%, transparent); outline-offset: 2px; }

    .marks { display: grid; grid-template-columns: repeat(11, minmax(0, 1fr)); margin-top: -2px; }
    .mark { position: relative; padding-top: 10px; color: #536273; font-weight: 650; text-align: center; }
    .mark::before { position: absolute; top: 0; left: 50%; width: 1px; height: 7px; background: #aab4c0; content: ""; }
    .mark.mild { color: #3f762c; }
    .mark.moderate { color: #8a5900; }
    .mark.severe { color: #b53a0f; }
    .score { min-width: 48px; padding-top: 1px; color: var(--emis-primary, #0c68d6); font-size: 14px; font-weight: 700; text-align: right; white-space: nowrap; }

    .faces { display: flex; width: max-content; max-width: 100%; align-items: start; overflow-x: auto; padding: 2px 1px 4px; }
    .face {
      flex: 0 0 58px;
      width: 58px;
      height: 60px;
      padding: 0;
      border: 0;
      border-radius: 3px;
      background-color: transparent;
      background-repeat: no-repeat;
      background-size: 626px 120px;
      cursor: pointer;
    }
    .face:hover { background-color: #fff7e8; }
    .face:focus-visible { position: relative; z-index: 1; outline: 2px solid var(--emis-primary, #0c68d6); outline-offset: -2px; }
    .face:disabled { cursor: not-allowed; filter: grayscale(.35); opacity: .55; }

    .options { display: flex; min-height: 26px; align-items: center; flex-wrap: wrap; gap: 5px 16px; }
    label { display: inline-flex; align-items: flex-start; gap: 5px; cursor: pointer; }
    input[type='radio'] { margin: 2px 0 0; accent-color: var(--emis-primary, #0c68d6); }
    input:disabled { cursor: not-allowed; }
    label:has(input:disabled) { color: #7c8795; cursor: not-allowed; }

    .table-wrap { max-width: 100%; overflow-x: auto; }
    table { width: 100%; min-width: 660px; table-layout: fixed; border-spacing: 0; border-collapse: collapse; }
    th, td { padding: 6px 8px; border: 1px solid #cfd6df; text-align: left; vertical-align: middle; }
    th { background: #f3f6f9; color: #445269; font-weight: 650; text-align: center; }
    th:first-child, td:first-child { width: 118px; text-align: center; }
    th:last-child, td:last-child { width: 52px; text-align: center; }
    td .options { min-height: 32px; }
    .current-score { color: var(--emis-primary, #0c68d6); font-weight: 700; }
    .total { margin-top: 7px; color: #405167; font-weight: 650; text-align: right; }
    .total strong { color: var(--emis-primary, #0c68d6); font-size: 14px; }

    .ruler-legend { display: grid; max-width: 626px; grid-template-columns: repeat(4, 1fr); margin-top: 10px; border: 1px solid #d8dee7; border-radius: 3px; }
    .ruler-level { min-height: 52px; padding: 6px 8px; border-right: 1px solid #e1e6ed; background: #fafbfd; color: #566476; }
    .ruler-level:last-child { border-right: 0; }
    .ruler-level strong { display: block; margin-bottom: 2px; color: #344258; }
    .hint { max-width: 626px; margin-top: 9px; color: #4e5d70; line-height: 1.65; }
    .empty { padding: 9px 12px; border: 1px dashed #cbd3dd; border-radius: 3px; background: #fafbfd; color: #59687a; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; }

    @media (max-width: 720px) {
      .scale { grid-template-columns: minmax(300px, 1fr) 48px; }
      .ruler-legend { grid-template-columns: repeat(2, 1fr); }
      .ruler-level:nth-child(2) { border-right: 0; }
      .ruler-level:nth-child(-n + 2) { border-bottom: 1px solid #e1e6ed; }
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { scroll-behavior: auto !important; transition-duration: .01ms !important; }
    }
  `;

  @property({attribute: false}) formData: Record<string, unknown> = {};
  @property({attribute: 'mode'}) mode: NrsScoreMode = 'scale';
  @property({attribute: false}) options: LegacyOption[] = [];
  @property({attribute: false}) groups: NrsOptionGroup[] = [];
  @property({attribute: 'max', type: Number}) max = 10;
  @property({attribute: 'disabled', type: Boolean}) disabled = false;

  // 判断当前表单是否已有有效评分，区分“未评分”和真实的 0 分。
  private hasScore() {
    const value = this.formData.nrsSco;
    return value !== '' && value !== null && value !== undefined && Number.isFinite(Number(value));
  }

  // 将外部评分限制在当前量表允许的 0 至最大值范围内。
  private score() {
    const value = Number(this.formData.nrsSco ?? 0);
    return Number.isFinite(value) ? Math.min(this.max, Math.max(0, value)) : 0;
  }

  // 兼容旧字典的 remark、score 和 value 字段并提取数字分值。
  private scoreValue(option: LegacyOption) {
    const value = option.remark ?? option.score ?? option.value;
    const score = Number(value);
    return Number.isFinite(score) ? score : 0;
  }

  // 合并评分字段并派发跨框架事件，Vue 和其他宿主使用同一事件契约。
  private updateFormData(patch: Record<string, unknown>) {
    this.formData = {...this.formData, ...patch};
    this.dispatchEvent(new CustomEvent('emis-nrs-change', {
      bubbles: true,
      composed: true,
      detail: {formData: this.formData, score: this.formData.nrsSco}
    }));
  }

  // 接收标尺输入并实时更新 NRS 分值。
  private handleScore(event: Event) {
    this.updateFormData({nrsSco: Number((event.target as HTMLInputElement).value)});
  }

  // 接收 VRS 单项选择并写入该选项对应分值。
  private handleOption(option: LegacyOption) {
    this.updateFormData({nrsSco: this.scoreValue(option)});
  }

  // 将旧版量表分项串解析为按评估项目排列的分值数组。
  private selectedTableValues() {
    const value = String(this.formData.nrsXmbg ?? '').trim();
    return value ? value.split(',') : [];
  }

  // 更新表格量表的单个项目，并联动计算总分和分项串。
  private handleTableOption(groupIndex: number, option: LegacyOption) {
    const selected = this.selectedTableValues();
    selected[groupIndex] = String(this.scoreValue(option));
    const scores = selected
      .filter(value => value.trim() !== '')
      .map(Number)
      .filter(Number.isFinite);
    this.updateFormData({
      nrsSco: scores.reduce((total, value) => total + value, 0),
      nrsXmbg: selected.join(',')
    });
  }

  // 回显后端保存的量表分项；空值用于清除上一种表格量表的数据。
  assignmentScore(serialized = '') {
    if (!serialized) {
      this.updateFormData({nrsSco: null, nrsXmbg: ''});
      return;
    }
    const values = serialized.split(',').filter(value => value.trim() !== '');
    const total = values.map(Number).filter(Number.isFinite).reduce((sum, value) => sum + value, 0);
    this.updateFormData({nrsSco: total, nrsXmbg: serialized});
  }

  // 按轻度、中度和重度疼痛区间返回标尺刻度样式。
  private markClass(value: number) {
    if (value <= 3) return 'mark mild';
    if (value <= 6) return 'mark moderate';
    return 'mark severe';
  }

  // 渲染带 0 至 10 分刻度、疼痛分区和当前分值的评分标尺。
  private renderScale() {
    return html`
      <div class="scale">
        <div class="scale-control">
          <input
            class="range"
            type="range"
            min="0"
            max=${this.max}
            step="1"
            .value=${String(this.score())}
            ?disabled=${this.disabled}
            aria-label="NRS 疼痛评分"
            @input=${this.handleScore}
          />
          <div class="marks" aria-hidden="true">
            ${Array.from({length: this.max + 1}, (_, value) => html`<span class=${this.markClass(value)}>${value}分</span>`)}
          </div>
        </div>
        <span class="score">${this.hasScore() ? this.score() : '--'}分</span>
      </div>
    `;
  }

  // 使用旧版真实脸谱精灵图渲染可键盘访问的疼痛评分选项。
  private renderFaces() {
    return html`
      <div class="faces" role="radiogroup" aria-label="疼痛脸谱评分">
        ${Array.from({length: this.max + 1}, (_, value) => {
          const active = this.hasScore() && value === this.score();
          const offset = faceOffsets[value] ?? value * 58;
          const label = painLabels[value] || `${value}分`;
          return html`
            <button
              class="face"
              type="button"
              role="radio"
              style=${`background-image:url(${faceSpriteUrl});background-position:-${offset}px ${active ? '-59px' : '0'}`}
              ?disabled=${this.disabled}
              aria-checked=${active ? 'true' : 'false'}
              aria-label=${`${value}分，${label}`}
              title=${`${value}分 ${label}`}
              @click=${() => this.updateFormData({nrsSco: value})}
            ><span class="sr-only">${value}分，${label}</span></button>
          `;
        })}
      </div>
    `;
  }

  // 渲染由后端字典提供的主诉疼痛 VRS 单选项。
  private renderRadioOptions() {
    if (!this.options.length) return html`<div class="empty">当前项目未配置该评分字典</div>`;
    const selected = valueKey(this.formData.nrsSco as string | number | boolean | null | undefined);
    return html`
      <div class="options" role="radiogroup" aria-label="疼痛评分选项">
        ${this.options.map(option => html`
          <label>
            <input
              type="radio"
              name="emis-nrs-option"
              .value=${String(this.scoreValue(option))}
              .checked=${selected === String(this.scoreValue(option))}
              ?disabled=${this.disabled}
              @change=${() => this.handleOption(option)}
            />
            <span>${optionLabel(option)}</span>
          </label>
        `)}
      </div>
    `;
  }

  // 渲染行为学、FLACC、PAINAD 和危重患者的分组量表并计算总分。
  private renderGroups() {
    if (!this.groups.length || this.groups.every(group => !group.options.length)) {
      return html`<div class="empty">当前项目未配置该量表字典</div>`;
    }
    const selected = this.selectedTableValues();
    return html`
      <div class="table-wrap">
        <table>
          <thead><tr><th>项目</th><th>评分选项</th><th>分值</th></tr></thead>
          <tbody>
            ${this.groups.map((group, groupIndex) => html`
              <tr>
                <td>${group.label}</td>
                <td>
                  ${group.options.length ? html`
                    <div class="options" role="radiogroup" aria-label=${group.label}>
                      ${group.options.map(option => {
                        const score = String(this.scoreValue(option));
                        return html`
                          <label>
                            <input
                              type="radio"
                              name=${`emis-nrs-group-${groupIndex}`}
                              .value=${score}
                              .checked=${selected[groupIndex] === score}
                              ?disabled=${this.disabled}
                              @change=${() => this.handleTableOption(groupIndex, option)}
                            />
                            <span>${optionLabel(option)}</span>
                          </label>
                        `;
                      })}
                    </div>
                  ` : html`<span class="empty">未配置</span>`}
                </td>
                <td class="current-score">${selected[groupIndex] || '-'}</td>
              </tr>
            `)}
          </tbody>
        </table>
      </div>
      <div class="total">总分：<strong>${this.hasScore() ? this.score() : '--'}分</strong></div>
    `;
  }

  // 渲染长海痛尺使用的疼痛等级说明。
  private renderRulerLegend() {
    return html`
      <div class="ruler-legend">
        <div class="ruler-level"><strong>0分 无痛</strong>无疼痛感受</div>
        <div class="ruler-level"><strong>1–3分 轻度</strong>可忍受，睡眠不受影响</div>
        <div class="ruler-level"><strong>4–6分 中度</strong>疼痛影响睡眠</div>
        <div class="ruler-level"><strong>7–10分 重度</strong>疼痛强烈或难以忍受</div>
      </div>
    `;
  }

  // 根据评分模式选择对应量表视图，所有模式共享同一数据与事件契约。
  render() {
    if (this.mode === 'facial') return this.renderFaces();
    if (this.mode === 'vrs') return this.renderRadioOptions();
    if (this.mode === 'table') return this.renderGroups();
    if (this.mode === 'ruler') return html`${this.renderScale()}${this.renderRulerLegend()}`;
    if (this.mode === 'vas') {
      return html`
        ${this.renderScale()}
        <div class="hint">0–3分：轻微疼痛，能够忍受；4–6分：疼痛影响睡眠；7–10分：疼痛强烈或难以忍受。</div>
      `;
    }
    return this.renderScale();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'emis-nrs-score': EmisNrsScore;
  }
}
