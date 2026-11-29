// Dates and numbers in the language the interface is shown in.
import i18n from '@/i18n'

const locale = () => i18n.resolvedLanguage ?? i18n.language ?? 'en'

/** "29 Nov 2026" */
export const formatDate = (iso: string | number | Date) =>
  new Date(iso).toLocaleDateString(locale(), { dateStyle: 'medium' })

/** "29 Nov 2026, 14:05" (or "29/11/2026, 14:05" with `short`) */
export const formatDateTime = (iso: string | number | Date, dateStyle: 'medium' | 'short' = 'medium') =>
  new Date(iso).toLocaleString(locale(), { dateStyle, timeStyle: 'short' })

/** "14:05" */
export const formatTime = (iso: string | number | Date) =>
  new Date(iso).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })

/** "12,345" or "12.345" */
export const formatNumber = (value: number) => value.toLocaleString(locale())
