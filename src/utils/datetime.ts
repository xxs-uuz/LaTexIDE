function parseProjectTimestamp(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const hasTimezone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(trimmed);
  const normalized = hasTimezone ? trimmed : `${trimmed}Z`;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatProjectDateTime(value: string | null | undefined) {
  if (!value) {
    return "";
  }
  const parsed = parseProjectTimestamp(value);
  if (!parsed) {
    return value;
  }
  return parsed.toLocaleString("zh-CN");
}
