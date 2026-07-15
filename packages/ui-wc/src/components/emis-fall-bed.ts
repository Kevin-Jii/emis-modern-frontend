import {LitElement, css, html} from 'lit';
import {customElement, property} from 'lit/decorators.js';

export type FallBedRisk = {id: string | number; content: string; text?: string};

export const DEFAULT_FALL_BED_RISKS: FallBedRisk[] = [
  {id: 1, content: '目测步态不稳、使用助行器、双盲/双眼包扎、低视力或接受镇静麻醉等特殊诊疗'},
  {id: 2, content: '意识障碍'},
  {id: 3, content: '主诉头晕'},
  {id: 4, content: '近一年内跌倒史'},
  {id: 5, content: '进抢救室'}
];

@customElement('emis-fall-bed')
export class EmisFallBed extends LitElement {
  static styles = css`
    :host { display: block; color: #172033; font: 13px/1.45 Inter, ui-sans-serif, system-ui, sans-serif; }
    .title { margin-bottom: 5px; color: #0f766e; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    th, td { min-height: 38px; border: 1px solid #cbd5e1; padding: 6px 10px; text-align: left; vertical-align: middle; }
    th:last-child, td:last-child { width: 96px; text-align: center; }
    input { accent-color: #0f766e; }
    .notice { color: #b42318; text-align: center; }
  `;

  @property({attribute: false}) score: Record<string, unknown> = {};
  @property({attribute: false}) risks: FallBedRisk[] = DEFAULT_FALL_BED_RISKS;
  @property({attribute: 'score-key'}) scoreKey = 'zcddexpfMy';
  @property({attribute: 'result-key'}) resultKey = 'zcddexpfSco';
  @property({attribute: 'high-risk-score', type: Number}) highRiskScore = 14;
  @property({attribute: 'disabled', type: Boolean}) disabled = false;

  private selected() {
    const value = this.score[this.scoreKey];
    return new Set(Array.isArray(value) ? value.map(String) : String(value ?? '').split(',').filter(Boolean));
  }

  private handleChange(event: Event) {
    const selected = this.selected();
    const input = event.target as HTMLInputElement;
    if (input.checked) selected.add(input.value);
    else selected.delete(input.value);
    const values = [...selected];
    const next = {...this.score, [this.scoreKey]: values.join(','), [this.resultKey]: values.length ? this.highRiskScore : ''};
    this.score = next;
    this.dispatchEvent(new CustomEvent('emis-fall-bed-change', {bubbles: true, composed: true, detail: {score: next, values}}));
  }

  render() {
    const selected = this.selected();
    return html`<div class="title">急诊预检分诊护士根据预检分诊系统的表格确认患者高危或非高危</div><table><thead><tr><th>评测项目</th><th>是否存在</th></tr></thead><tbody>
      ${this.risks.map(risk => html`<tr><td>${risk.content}</td><td><label><input type="checkbox" value=${String(risk.id)} .checked=${selected.has(String(risk.id))} ?disabled=${this.disabled} @change=${this.handleChange} />${risk.text ?? '是'}</label></td></tr>`)}
      <tr><td class="notice" colspan="2">评测上述一项即高危</td></tr>
    </tbody></table>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'emis-fall-bed': EmisFallBed;
  }
}
