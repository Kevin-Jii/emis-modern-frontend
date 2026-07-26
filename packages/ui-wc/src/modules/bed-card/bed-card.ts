import {LitElement, css, html, nothing} from 'lit';
import {customElement, property, state} from 'lit/decorators.js';
import '@shoelace-style/shoelace/dist/components/popup/popup.js';
import type {
  BedCardCopyDetail,
  BedCardDragDetail,
  BedCardPatientNumberMode,
  BedCardRecord,
  BedCardRoomType,
  BedCardSelectedDetail
} from './bed-card.types.js';

const MALE_IMAGE = new URL('../../assets/bed-card/img-card-man.png', import.meta.url).href;
const FEMALE_IMAGE = new URL('../../assets/bed-card/img-card-women.png', import.meta.url).href;
const FREE_BED_IMAGE = new URL('../../assets/bed-card/img-free-beds.png', import.meta.url).href;
const TIMEOUT_IMAGE = new URL('../../assets/bed-card/24.svg', import.meta.url).href;
const HEART_IMAGE = new URL('../../assets/vital-signs/heart-fill.svg', import.meta.url).href;
const OXYGEN_IMAGE = new URL('../../assets/vital-signs/droplet-half.svg', import.meta.url).href;
const BLOOD_PRESSURE_IMAGE = new URL('../../assets/vital-signs/speedometer.svg', import.meta.url).href;
const TEMPERATURE_IMAGE = new URL('../../assets/vital-signs/thermometer-half.svg', import.meta.url).href;

type CopyState = 'idle' | 'success' | 'error';

@customElement('emis-bed-card')
export class EmisBedCard extends LitElement {
  static styles = css`
    :host {
      display: block;
      min-width: 0;
      width: 100%;
      container-type: inline-size;
      color: #243247;
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }

    * { box-sizing: border-box; }

    article {
      --priority-color: #1677e8;
      --priority-soft: #edf5ff;
      display: flex;
      min-height: 220px;
      width: 100%;
      flex-direction: column;
      overflow: hidden;
      border: 1px solid #dbe3ed;
      border-radius: 7px;
      background: #fff;
      box-shadow: 0 2px 7px rgb(26 56 92 / 8%);
      cursor: pointer;
      user-select: none;
      transition: border-color 160ms ease, box-shadow 160ms ease, transform 160ms ease;
    }

    article:hover {
      border-color: #9dbfe8;
      box-shadow: 0 4px 8px rgb(26 68 116 / 12%);
      transform: translateY(-1px);
    }
    article:focus-visible,
    article:focus-within { outline: 2px solid rgb(22 119 232 / 28%); outline-offset: 2px; }

    article.active {
      border-color: #1677e8;
      box-shadow: 0 0 0 2px rgb(22 119 232 / 14%), 0 4px 8px rgb(24 78 137 / 10%);
    }

    article.priority-one { --priority-color: #dc3434; --priority-soft: #fff0f0; }
    article.priority-two { --priority-color: #d97706; --priority-soft: #fff5e8; }
    article.priority-three { --priority-color: #0b8f67; --priority-soft: #eaf8f3; }
    article.priority-four { --priority-color: #168a65; --priority-soft: #ebf8f3; }
    article.free { --priority-color: #8795a9; --priority-soft: #f1f4f8; }

    .card-header {
      display: flex;
      min-height: 40px;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 12px 6px;
      background: #fff;
      font-size: 12px;
    }

    .bed-number {
      display: inline-flex;
      min-width: 52px;
      min-height: 26px;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      border: 0;
      border-radius: 5px;
      padding: 3px 8px;
      color: #fff;
      background: var(--priority-color);
      cursor: copy;
      font: inherit;
      font-size: 13px;
      font-weight: 750;
      line-height: 1;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .bed-number:hover { filter: brightness(.96); }
    .bed-number:focus-visible { outline: 2px solid color-mix(in srgb, var(--priority-color) 34%, transparent); outline-offset: 2px; }

    .header-context { display: flex; min-width: 0; flex: 0 1 auto; align-items: center; justify-content: flex-end; gap: 7px; }

    .grade-label,
    .availability {
      display: inline-flex;
      min-height: 22px;
      align-items: center;
      justify-content: center;
      border-radius: 4px;
      padding: 2px 6px;
      color: var(--priority-color);
      background: var(--priority-soft);
      font-size: 11px;
      font-weight: 700;
      line-height: 1;
      white-space: nowrap;
    }

    .elapsed { color: var(--priority-color); font-size: 11px; font-weight: 650; white-space: nowrap; }
    .elapsed.exceeded { color: #c62828; font-weight: 750; }

    .timeout {
      display: inline-flex;
      width: 22px;
      height: 22px;
      align-items: center;
      justify-content: center;
      border-radius: 4px;
      color: #fff;
      background: #dc3434;
    }

    .timeout img { width: 14px; height: 14px; filter: brightness(0) invert(1); }

    .card-body {
      display: flex;
      min-height: 0;
      flex: 1 1 auto;
      flex-direction: column;
      padding: 2px 12px 0;
      background: #fff;
      font-size: 12px;
      line-height: 1.45;
    }

    .free-bed {
      display: flex;
      min-height: 172px;
      flex: 1 1 auto;
      align-items: center;
      justify-content: center;
      flex-direction: column;
      gap: 5px;
      color: #718197;
      text-align: center;
    }

    .free-bed-visual {
      display: grid;
      width: 58px;
      height: 58px;
      place-items: center;
      border-radius: 50%;
      background: #f0f4f9;
    }
    .free-bed img { width: 36px; height: 36px; object-fit: contain; opacity: .62; }
    .free-bed strong { color: #34445b; font-size: 15px; }
    .free-bed span:last-child { font-size: 11px; }

    .patient-summary {
      display: grid;
      min-height: 60px;
      grid-template-columns: 50px minmax(0, 1fr);
      align-items: center;
      gap: 10px;
      border-radius: 5px;
      outline: none;
    }
    .patient-summary:focus-visible { box-shadow: 0 0 0 2px rgb(22 119 232 / 18%); }

    .patient-summary img {
      width: 50px;
      height: 50px;
      border-radius: 50%;
      padding: 5px;
      background: #f1f5f9;
      object-fit: contain;
    }

    .patient-copy { min-width: 0; }
    .patient-heading { display: flex; min-width: 0; align-items: center; gap: 8px; }
    .patient-name { min-width: 0; color: #1e2d42; font-size: 15px; font-weight: 750; }
    .patient-status {
      display: inline-flex;
      max-width: 92px;
      min-height: 20px;
      flex: 0 1 auto;
      align-items: center;
      overflow: hidden;
      border-radius: 10px;
      padding: 2px 7px;
      color: #8b6117;
      background: #fff5cf;
      font-size: 10px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .patient-demographics { display: flex; align-items: center; gap: 8px; margin-top: 3px; color: #5f6f84; font-size: 11px; }
    .patient-demographics span + span::before { margin-right: 8px; color: #c2cad4; content: "·"; }
    .patient-identifiers { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2px; margin-top: 5px; color: #617087; }

    .patient-name,
    .single-line {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .clinical-details {
      display: grid;
      gap: 2px;
      margin: 6px 0 7px 60px;
      color: #526177;
    }
    .clinical-details b { color: #7a8798; font-weight: 500; }

    .vital-signs {
      display: grid;
      min-height: 50px;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      margin: auto -12px 0;
      border-top: 1px solid #e8edf3;
      background: #fbfcfe;
    }
    .vital-item {
      display: grid;
      min-width: 0;
      place-content: center;
      grid-template-columns: 14px minmax(0, auto);
      column-gap: 4px;
      padding: 6px 3px 5px;
      text-align: center;
    }
    .vital-item + .vital-item { border-left: 1px solid #edf1f5; }
    .vital-icon {
      width: 13px;
      height: 13px;
      align-self: center;
      background: currentColor;
      mask: var(--vital-icon) center / contain no-repeat;
      -webkit-mask: var(--vital-icon) center / contain no-repeat;
    }
    .vital-heart { color: #e84b45; }
    .vital-oxygen { color: #168bd2; }
    .vital-pressure { color: #6f78e8; }
    .vital-temperature { color: #7869df; }
    .vital-value { min-width: 0; overflow: hidden; color: #26354a; font-size: 11px; font-weight: 750; text-overflow: ellipsis; white-space: nowrap; }
    .vital-label { grid-column: 1 / -1; margin-top: 1px; color: #8390a1; font-size: 8px; white-space: nowrap; }

    .triage-popover {
      width: min(260px, calc(100vw - 16px));
      padding: 12px 14px;
      border: 1px solid #d8e1eb;
      border-radius: 6px;
      color: #536277;
      background: #fff;
      box-shadow: 0 5px 8px rgb(25 55 91 / 14%);
      font-size: 12px;
      line-height: 1.75;
      pointer-events: none;
    }

    sl-popup::part(popup) {
      z-index: 1000;
      pointer-events: none;
    }

    sl-popup::part(arrow) {
      border: 1px solid #dcdfe6;
      background: #fff;
    }

    .triage-title { margin-bottom: 5px; color: #25344a; font-weight: 750; }

    .copy-status {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }

    @media (prefers-reduced-motion: reduce) {
      article { transition: none; }
    }

    @container (max-width: 285px) {
      .card-header { padding-right: 10px; padding-left: 10px; }
      .card-body { padding-right: 10px; padding-left: 10px; }
      .clinical-details { margin-left: 0; }
      .vital-signs { margin-right: -10px; margin-left: -10px; }
      .header-context { gap: 5px; }
    }
  `;

  @property({attribute: false})
  bed: BedCardRecord = {};

  @property({type: Boolean, reflect: true})
  active = false;

  @property({type: String, attribute: 'patient-number-id'})
  patientNumberId: BedCardPatientNumberMode = '0';

  @property({type: String, reflect: true})
  roomType: BedCardRoomType = 'rescue';

  @property({type: Boolean, attribute: 'enable-drag'})
  enableDrag = true;

  @property({type: Number})
  index = 0;

  @state()
  private copyState: CopyState = 'idle';

  @state()
  private triagePopoverOpen = false;

  public getBedKey(): string {
    return this.getValue('bedid') || this.getValue('emgSeq') || String(this.index);
  }

  public isOccupied(): boolean {
    const sequence = this.bed.emgSeq;
    return sequence !== null && sequence !== undefined && String(sequence).trim() !== '';
  }

  public getPriorityClass(): string {
    switch (String(this.bed.emgDepCod ?? '')) {
      case '0': return 'priority-one';
      case '1': return 'priority-two';
      case '2': return 'priority-three';
      case '3':
      case '4': return 'priority-four';
      default: return '';
    }
  }

  public getTimeUnit(): string {
    return this.roomType === 'observation' ? '小时' : '分钟';
  }

  public hasOvertimeAlert(): boolean {
    const flag = this.roomType === 'resuscitation' ? this.bed.outTime : this.bed.max24hzlflag;
    return String(flag ?? '') === '1';
  }

  public getVisiblePatientNumbers(): Array<{label: string; value: string}> {
    const mode = String(this.patientNumberId);
    const numbers: Array<{label: string; value: string}> = [];
    if (mode === '2' || mode === '3') numbers.push({label: '病案号', value: this.formatValue('binganhao')});
    if (mode === '1' || mode === '3') numbers.push({label: '住院号', value: this.formatValue('sqlInpatientNum')});
    return numbers;
  }

  public async copyVisitCard(): Promise<boolean> {
    const visitCard = this.getValue('vstCad');
    if (!visitCard) return false;

    const copied = await this.copyText(visitCard);
    this.copyState = copied ? 'success' : 'error';
    const detail: BedCardCopyDetail = {bed: this.bed, visitCard};
    this.dispatchEvent(new CustomEvent(copied ? 'emis-bed-copy-success' : 'emis-bed-copy-error', {
      bubbles: true,
      composed: true,
      detail
    }));
    return copied;
  }

  private getValue(field: string): string {
    const value = this.bed[field];
    return value === null || value === undefined ? '' : String(value);
  }

  private getValueFrom(...fields: string[]): string {
    for (const field of fields) {
      const value = this.getValue(field).trim();
      if (value) return value;
    }
    return '';
  }

  private formatValue(field: string): string {
    return this.getValue(field) || '/';
  }

  private getPatientImage(): string {
    return this.getGenderLabel().includes('女') ? FEMALE_IMAGE : MALE_IMAGE;
  }

  private getGenderLabel(): string {
    const label = this.getValueFrom('cstSexCodName', 'sexName');
    if (label) return label;
    const value = this.getValueFrom('sexNam', 'cstSexCod').toLowerCase();
    if (value === '1' || value === 'f' || value === 'female') return '女';
    return value ? '男' : '未记录';
  }

  private getAgeLabel(): string {
    const age = this.getValueFrom('age', 'cstAge');
    if (!age) return '年龄未记录';
    if (/岁|月|天|小时/.test(age)) return age;
    return `${age}${this.getValueFrom('cstAgeCodeNam') || '岁'}`;
  }

  private getBedNumberLabel(): string {
    const value = this.formatValue('bedNum');
    return /床\s*$/.test(value) ? value : `${value} 床`;
  }

  private getPriorityLabel(): string {
    const label = this.getValueFrom('emgDepCodName');
    if (label) return label;
    switch (this.getValue('emgDepCod')) {
      case '0': return 'I 级';
      case '1': return 'II 级';
      case '2': return 'III 级';
      case '3':
      case '4': return 'IV 级';
      default: return '未分级';
    }
  }

  private getStayLabel(): string {
    const time = this.getValue('timeHour');
    return time ? `留观 ${time} ${this.getTimeUnit()}` : '留观时长未记录';
  }

  private getPatientStatus(): string {
    return this.getValueFrom('cstDspCodNameNew', 'cstDspCodName') || '在床患者';
  }

  private getVitalValue(fields: string[], fallback = '--'): string {
    return this.getValueFrom(...fields) || fallback;
  }

  private usesLatestVitalSign(): boolean {
    const value = String(this.bed.latestVitalLoaded ?? '').toLocaleLowerCase();
    return value === 'true' || value === '1';
  }

  private getDisplayedVitalValue(latestField: string, fallbackFields: string[]): string {
    return this.usesLatestVitalSign()
      ? this.getVitalValue([latestField])
      : this.getVitalValue(fallbackFields);
  }

  private getSelectedDetail(): BedCardSelectedDetail {
    return {bed: this.bed, index: this.index, key: this.getBedKey()};
  }

  private emitDragDetail(name: string, event: DragEvent): void {
    const detail: BedCardDragDetail = this.getSelectedDetail();
    this.dispatchEvent(new CustomEvent(name, {
      bubbles: true,
      composed: true,
      detail: {...detail, nativeEvent: event}
    }));
  }

  private async copyText(value: string): Promise<boolean> {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(value);
        return true;
      } catch {
        // Continue with the compatibility path for non-secure local hosts.
      }
    }

    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    textarea.remove();
    return copied;
  }

  private handleCardClick(): void {
    this.dispatchEvent(new CustomEvent('emis-bed-selected', {
      bubbles: true,
      composed: true,
      detail: this.getSelectedDetail()
    }));
  }

  private handleCardKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    this.handleCardClick();
  }

  private handleCopyClick(event: MouseEvent): void {
    event.stopPropagation();
    void this.copyVisitCard();
  }

  private showTriagePopover(): void {
    this.triagePopoverOpen = true;
  }

  private hideTriagePopover(): void {
    this.triagePopoverOpen = false;
  }

  private handleDragStart(event: DragEvent): void {
    if (!this.enableDrag || !this.isOccupied()) {
      event.preventDefault();
      return;
    }
    event.dataTransfer?.setData('text/plain', this.getBedKey());
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
    this.emitDragDetail('emis-bed-drag-start', event);
  }

  private handleDragOver(event: DragEvent): void {
    if (!this.enableDrag) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    this.emitDragDetail('emis-bed-drag-over', event);
  }

  private handleDrop(event: DragEvent): void {
    if (!this.enableDrag) return;
    event.preventDefault();
    this.dispatchEvent(new CustomEvent('emis-bed-drop', {
      bubbles: true,
      composed: true,
      detail: {...this.getSelectedDetail(), sourceKey: event.dataTransfer?.getData('text/plain') || ''}
    }));
  }

  private renderTriagePopover() {
    return html`
      <sl-popup
        anchor="bed-card-article"
        placement="right"
        strategy="fixed"
        distance="8"
        flip
        flip-fallback-placements="left top bottom"
        flip-padding="8"
        shift
        shift-padding="8"
        arrow
        arrow-padding="12"
        ?active=${this.triagePopoverOpen}
      >
        <div id="triage-popover" class="triage-popover" role="tooltip">
          <div class="triage-title">分诊信息</div>
          <div>预检时间：${this.formatValue('emgDat')}</div>
          <div>分诊护士：${this.formatValue('preUsrNam')}</div>
          <div>急诊科室：${this.formatValue('emgFkCodName')}</div>
          <div>初步印象：${this.formatValue('preDgnCod')}</div>
          <div>医生诊断：${this.formatValue('hisYsZd')}</div>
        </div>
      </sl-popup>
    `;
  }

  private renderVitalSigns() {
    const pressureUp = this.getDisplayedVitalValue(
      'latestSystolicPressure',
      ['sbpupNbr', 'systolicPressure', 'cstSsy']
    );
    const pressureDown = this.getDisplayedVitalValue(
      'latestDiastolicPressure',
      ['sbpdownNbr', 'diastolicPressure', 'cstSzy']
    );
    const vitals = [
      {
        className: 'vital-heart',
        icon: HEART_IMAGE,
        value: this.getDisplayedVitalValue('latestHeartRate', ['hrtRte', 'heartRate', 'pulse', 'cstMaibo']),
        label: '次/分'
      },
      {
        className: 'vital-oxygen',
        icon: OXYGEN_IMAGE,
        value: this.getDisplayedVitalValue('latestOxygenSaturation', ['oxyNbr', 'oxygenSaturation', 'spo2']),
        label: 'SpO₂ %'
      },
      {
        className: 'vital-pressure',
        icon: BLOOD_PRESSURE_IMAGE,
        value: `${pressureUp}/${pressureDown}`,
        label: 'mmHg'
      },
      {
        className: 'vital-temperature',
        icon: TEMPERATURE_IMAGE,
        value: this.getDisplayedVitalValue('latestTemperature', ['tmpNbr', 'temperature', 'cstTemp']),
        label: '℃'
      }
    ];
    const recordedAt = this.getValue('latestVitalRecordedAt');
    return html`
      <div
        class="vital-signs"
        aria-label=${recordedAt ? `最近生命体征，记录时间 ${recordedAt}` : '最近生命体征'}
        title=${recordedAt ? `最近记录：${recordedAt}` : ''}
      >
        ${vitals.map(vital => html`
          <div class="vital-item">
            <span
              class=${`vital-icon ${vital.className}`}
              style=${`--vital-icon: url("${vital.icon}")`}
              aria-hidden="true"
            ></span>
            <span class="vital-value">${vital.value}</span>
            <span class="vital-label">${vital.label}</span>
          </div>
        `)}
      </div>
    `;
  }

  private renderPatient() {
    const numbers = this.getVisiblePatientNumbers();
    return html`
      <div
        id="patient-summary"
        class="patient-summary"
        tabindex="0"
        aria-describedby="triage-popover"
        @mouseenter=${this.showTriagePopover}
        @mouseleave=${this.hideTriagePopover}
        @focus=${this.showTriagePopover}
        @blur=${this.hideTriagePopover}
      >
        <img src=${this.getPatientImage()} alt=${this.getGenderLabel()} draggable="false" />
        <div class="patient-copy">
          <div class="patient-heading">
            <div class="patient-name">${this.formatValue('cstNam')}</div>
            <span class="patient-status" title=${this.getPatientStatus()}>${this.getPatientStatus()}</span>
          </div>
          <div class="patient-demographics">
            <span>${this.getGenderLabel()}</span>
            <span>${this.getAgeLabel()}</span>
          </div>
          <div class="patient-identifiers">
            <div class="single-line">就诊卡：${this.formatValue('vstCad')}</div>
            ${numbers.map(number => html`<div class="single-line">${number.label}：${number.value}</div>`)}
          </div>
        </div>
      </div>
      <div class="clinical-details">
        <div class="single-line"><b>主诊医生：</b>${this.getValueFrom('doctorName', 'ysNam') || '/'}</div>
        <div class="single-line"><b>初步诊断：</b>${this.getValueFrom('preDgnCod', 'hisYsZd') || '/'}</div>
      </div>
      ${this.renderVitalSigns()}
    `;
  }

  private renderBody() {
    return this.isOccupied()
      ? this.renderPatient()
      : html`
          <div class="free-bed">
            <span class="free-bed-visual"><img src=${FREE_BED_IMAGE} alt="" draggable="false" /></span>
            <strong>空床</strong>
            <span>当前床位可用</span>
          </div>
        `;
  }

  protected render() {
    const time = this.getValue('timeHour');
    const timeExceeded = Number(time) >= 72;
    const occupied = this.isOccupied();
    const draggable = this.enableDrag && occupied;
    const articleClass = [
      this.getPriorityClass(),
      occupied ? 'occupied' : 'free',
      this.active ? 'active' : ''
    ].filter(Boolean).join(' ');
    return html`
      <article
        id="bed-card-article"
        class=${articleClass}
        ?draggable=${draggable}
        @click=${this.handleCardClick}
        @keydown=${this.handleCardKeydown}
        @dragstart=${this.handleDragStart}
        @dragover=${this.handleDragOver}
        @drop=${this.handleDrop}
        role="listitem"
        tabindex="0"
        aria-selected=${this.active ? 'true' : 'false'}
        aria-label=${`床位 ${this.formatValue('bedNum')}`}
      >
        <header class="card-header">
          ${occupied
            ? html`
                <button class="bed-number" type="button" title="复制就诊卡号" @click=${this.handleCopyClick}>
                  ${this.getBedNumberLabel()}
                </button>
              `
            : html`<span class="bed-number">${this.getBedNumberLabel()}</span>`}
          <div class="header-context">
            ${occupied
              ? html`
                  <span class="grade-label">${this.getPriorityLabel()}</span>
                  <span class=${`elapsed ${timeExceeded ? 'exceeded' : ''}`}>${this.getStayLabel()}</span>
                `
              : html`<span class="availability">可用</span>`}
            ${occupied && this.hasOvertimeAlert()
              ? html`<span class="timeout" title="超 24 小时留抢滞留"><img src=${TIMEOUT_IMAGE} alt="超时" /></span>`
              : nothing}
          </div>
        </header>
        <div class="card-body">
          ${this.renderBody()}
          <span class="copy-status" aria-live="polite">${this.copyState === 'success' ? '就诊卡号复制成功' : ''}</span>
        </div>
      </article>
      ${occupied ? this.renderTriagePopover() : nothing}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'emis-bed-card': EmisBedCard;
  }
}
