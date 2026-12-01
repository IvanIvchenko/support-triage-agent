const SQLITE_FORMAT = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;

export function fromStoredTimestamp(value: string | Date): Date {
  if (value instanceof Date) return value;
  return new Date(SQLITE_FORMAT.test(value) ? `${value.replace(' ', 'T')}Z` : value);
}
