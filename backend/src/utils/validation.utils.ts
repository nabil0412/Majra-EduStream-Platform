export const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

export const validateOptionalText = (value: unknown, field: string, nonEmpty = false): void => {
  if (value !== undefined && (typeof value !== 'string' || (nonEmpty && !value.trim()))) {
    throw new Error(`${field} must be ${nonEmpty ? 'a non-empty' : 'a'} string`);
  }
};
