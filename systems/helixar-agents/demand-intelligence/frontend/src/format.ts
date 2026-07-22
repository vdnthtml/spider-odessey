export function formatDate(value: string) { return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) }
export function percent(value: number, ratio = false) { return `${Math.round((ratio ? value * 100 : value))}%` }
export function freshnessLabel(value: number) { return value >= 70 ? 'Fresh' : value >= 40 ? 'Aging' : 'Stale' }
export function titleCase(value: string) { return value.replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase()) }
