export const MENSTRUAL_HISTORY_TEXT_LIMIT = 64;

export type MenstrualHistoryValues = {
  top: string;
  right: string;
  bottom: string;
  left: string;
};

export type MenstrualHistoryPayload = MenstrualHistoryValues & {
  schemaVersion: 1;
  type: 'menstrual-history';
};

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const EMPTY_VALUES: MenstrualHistoryValues = {top: '', right: '', bottom: '', left: ''};

function recordValue(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function wellFormedText(value: string) {
  let result = '';
  for (let index = 0; index < value.length; index += 1) {
    const current = value.charCodeAt(index);
    if (current >= 0xD800 && current <= 0xDBFF) {
      const next = value.charCodeAt(index + 1);
      if (next >= 0xDC00 && next <= 0xDFFF) {
        result += value[index] + value[index + 1];
        index += 1;
      } else {
        result += '\uFFFD';
      }
      continue;
    }
    result += current >= 0xDC00 && current <= 0xDFFF ? '\uFFFD' : value[index];
  }
  return result;
}

function normalizedText(value: unknown) {
  const source = typeof value === 'string'
    ? value
    : typeof value === 'number' && Number.isFinite(value)
      ? String(value)
      : '';
  const normalized = wellFormedText(source)
    .normalize('NFC')
    .replace(/[\u0000-\u001F\u007F]+/g, ' ')
    .replace(/\s+/gu, ' ')
    .trim();
  return Array.from(normalized).slice(0, MENSTRUAL_HISTORY_TEXT_LIMIT).join('');
}

export function createMenstrualHistoryPayload(values: Partial<MenstrualHistoryValues> = {}): MenstrualHistoryPayload {
  return normalizeMenstrualHistoryPayload(values);
}

export function normalizeMenstrualHistoryPayload(value: unknown): MenstrualHistoryPayload {
  const record = recordValue(value);
  return {
    schemaVersion: 1,
    type: 'menstrual-history',
    top: normalizedText(record.top),
    right: normalizedText(record.right),
    bottom: normalizedText(record.bottom),
    left: normalizedText(record.left)
  };
}

export function isEmptyMenstrualHistoryPayload(value: unknown) {
  const payload = normalizeMenstrualHistoryPayload(value);
  return !payload.top && !payload.right && !payload.bottom && !payload.left;
}

function bytesToBase64(bytes: Uint8Array) {
  let encoded = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index]!;
    const second = bytes[index + 1];
    const third = bytes[index + 2];
    encoded += BASE64_ALPHABET[first >> 2];
    encoded += BASE64_ALPHABET[((first & 0x03) << 4) | ((second ?? 0) >> 4)];
    encoded += second === undefined
      ? '='
      : BASE64_ALPHABET[((second & 0x0F) << 2) | ((third ?? 0) >> 6)];
    encoded += third === undefined ? '=' : BASE64_ALPHABET[third & 0x3F];
  }
  return encoded;
}

function base64ToBytes(value: string) {
  const encoded = value.trim();
  if (!encoded || encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)) return undefined;
  const padding = encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0;
  const bytes = new Uint8Array((encoded.length / 4) * 3 - padding);
  let offset = 0;

  for (let index = 0; index < encoded.length; index += 4) {
    const first = BASE64_ALPHABET.indexOf(encoded[index]!);
    const second = BASE64_ALPHABET.indexOf(encoded[index + 1]!);
    const thirdCharacter = encoded[index + 2]!;
    const fourthCharacter = encoded[index + 3]!;
    const third = thirdCharacter === '=' ? 0 : BASE64_ALPHABET.indexOf(thirdCharacter);
    const fourth = fourthCharacter === '=' ? 0 : BASE64_ALPHABET.indexOf(fourthCharacter);
    if (first < 0 || second < 0 || third < 0 || fourth < 0) return undefined;
    if (thirdCharacter === '=' && (fourthCharacter !== '=' || index + 4 !== encoded.length || (second & 0x0F) !== 0)) return undefined;
    if (fourthCharacter === '=' && (index + 4 !== encoded.length || (third & 0x03) !== 0)) return undefined;

    const combined = (first << 18) | (second << 12) | (third << 6) | fourth;
    bytes[offset] = combined >> 16;
    offset += 1;
    if (thirdCharacter !== '=') {
      bytes[offset] = (combined >> 8) & 0xFF;
      offset += 1;
    }
    if (fourthCharacter !== '=') {
      bytes[offset] = combined & 0xFF;
      offset += 1;
    }
  }
  return bytes;
}

export function encodeMenstrualHistoryPayload(value: unknown) {
  const json = JSON.stringify(normalizeMenstrualHistoryPayload(value));
  return bytesToBase64(new TextEncoder().encode(json));
}

export function decodeMenstrualHistoryPayload(encoded: string): MenstrualHistoryPayload {
  try {
    const bytes = base64ToBytes(encoded);
    if (!bytes) return createMenstrualHistoryPayload(EMPTY_VALUES);
    const parsed = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes)) as unknown;
    const record = recordValue(parsed);
    if (record.schemaVersion !== 1 || record.type !== 'menstrual-history') {
      return createMenstrualHistoryPayload(EMPTY_VALUES);
    }
    return normalizeMenstrualHistoryPayload(record);
  } catch {
    return createMenstrualHistoryPayload(EMPTY_VALUES);
  }
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character] || character));
}

function svgCross() {
  return '<path d="M20 18 L220 110 M220 18 L20 110" fill="none" stroke="#52636e" stroke-width="2" stroke-linecap="round"/>';
}

export function renderMenstrualHistorySvg(value: unknown) {
  const payload = normalizeMenstrualHistoryPayload(value);
  const encoded = encodeMenstrualHistoryPayload(payload);
  return `<svg data-menstrual-history="${encoded}" data-schema-version="1" role="img" aria-label="月经史" viewBox="0 0 240 128" width="240" height="128" xmlns="http://www.w3.org/2000/svg"><rect width="240" height="128" fill="#ffffff"/>${svgCross()}<g fill="#172b36" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif" font-size="16" text-anchor="middle"><text x="120" y="31">${escapeHtml(payload.top)}</text><text x="184" y="69">${escapeHtml(payload.right)}</text><text x="120" y="113">${escapeHtml(payload.bottom)}</text><text x="56" y="69">${escapeHtml(payload.left)}</text></g></svg>`;
}

function printableValue(position: keyof MenstrualHistoryValues, value: string, column: number, row: number) {
  return `<span data-menstrual-position="${position}" style="min-width:0;max-width:72px;padding:1px 3px;grid-column:${column};grid-row:${row};align-self:center;justify-self:center;overflow-wrap:anywhere;color:#172b36;background-color:#ffffff;font-size:13px;line-height:18px;text-align:center">${escapeHtml(value) || '&nbsp;'}</span>`;
}

export function renderMenstrualHistoryHtml(value: unknown) {
  const payload = normalizeMenstrualHistoryPayload(value);
  const encoded = encodeMenstrualHistoryPayload(payload);
  return `<figure data-menstrual-history="${encoded}" data-schema-version="1" class="document-menstrual-history" contenteditable="false" style="display:inline-block;width:240px;max-width:100%;margin:8px 0;break-inside:avoid;color:#172b36;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif;vertical-align:middle"><div role="img" aria-label="月经史" style="display:grid;width:240px;max-width:100%;height:128px;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(3,minmax(0,1fr));align-items:center;justify-items:center;background-color:#ffffff"><svg aria-hidden="true" viewBox="0 0 240 128" width="240" height="128" style="display:block;width:100%;height:100%;grid-column:1 / -1;grid-row:1 / -1" preserveAspectRatio="none">${svgCross()}</svg>${printableValue('top', payload.top, 2, 1)}${printableValue('right', payload.right, 3, 2)}${printableValue('bottom', payload.bottom, 2, 3)}${printableValue('left', payload.left, 1, 2)}</div></figure>`;
}
