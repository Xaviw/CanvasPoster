export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export function toFiniteNumber(value: unknown): number | undefined {
  const number = typeof value === 'number' ? value : typeof value === 'string' ? Number.parseFloat(value) : Number.NaN
  return Number.isFinite(number) ? number : undefined
}

export function positiveNumber(value: unknown): number | undefined {
  const number = toFiniteNumber(value)
  return number !== undefined && number > 0 ? number : undefined
}

export function isRecord(value: unknown): value is Record<string, any> {
  return value !== null && typeof value === 'object'
}
