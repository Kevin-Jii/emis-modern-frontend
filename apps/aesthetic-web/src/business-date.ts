const SHANGHAI_TIME_ZONE = 'Asia/Shanghai';

const shanghaiDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: SHANGHAI_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

const shanghaiDateTimeFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: SHANGHAI_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23'
});

export function shanghaiBusinessDate(value = new Date()) {
  const parts = Object.fromEntries(
    shanghaiDateFormatter.formatToParts(value).map(part => [part.type, part.value])
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function shanghaiMonthRange(value = new Date()) {
  const current = shanghaiBusinessDate(value);
  const [year, month] = current.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    startDate: `${year}-${String(month).padStart(2, '0')}-01`,
    endDate: `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
  };
}

export function shanghaiDateTime(value: string) {
  const normalized = value.trim().replace(' ', 'T');
  if (!normalized || /(?:Z|[+-]\d{2}:\d{2})$/i.test(normalized)) return normalized;
  return `${normalized}+08:00`;
}

export function shanghaiLocalDateTime(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const parts = Object.fromEntries(
    shanghaiDateTimeFormatter.formatToParts(date).map(part => [part.type, part.value])
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`;
}
