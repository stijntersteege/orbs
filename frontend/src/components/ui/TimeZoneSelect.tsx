import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { SelectField } from '.'

/** The browser's IANA time zone, such as Europe/Amsterdam. */
export const localTimeZone = () => new Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

/** Every IANA time zone the browser knows, or a short list on old browsers. */
function allTimeZones(): string[] {
  const supported = (Intl as { supportedValuesOf?: (key: 'timeZone') => string[] }).supportedValuesOf
  const zones = supported ? supported('timeZone') : ['Europe/London', 'Europe/Amsterdam', 'America/New_York']
  return zones.includes('UTC') ? zones : ['UTC', ...zones]
}

/** "GMT+01:00" for a zone right now. */
function offsetOf(zone: string): string {
  try {
    const part = new Intl.DateTimeFormat('en', { timeZone: zone, timeZoneName: 'longOffset' })
      .formatToParts(new Date())
      .find((p) => p.type === 'timeZoneName')?.value
    return part === 'GMT' ? 'GMT+00:00' : (part ?? '')
  } catch {
    return ''
  }
}

const cityOf = (zone: string) => (zone.split('/').slice(1).join(' / ') || zone).replaceAll('_', ' ')

/**
 * A time zone picker: your device's zone first, then every zone grouped by region (Europe, America, ...),
 * each with its current offset from UTC. Values are IANA names, as the server expects.
 */
export function TimeZoneSelect({
  label,
  value,
  onChange,
  hint,
}: {
  label: string
  value: string
  onChange: (zone: string) => void
  hint?: string
}) {
  const { t } = useTranslation()
  const device = localTimeZone()

  const groups = useMemo(() => {
    const zones = allTimeZones()
    if (value && !zones.includes(value)) zones.push(value)
    const byRegion = new Map<string, { zone: string; label: string }[]>()
    for (const zone of zones) {
      const region = zone.includes('/') ? zone.split('/')[0]! : 'UTC'
      const list = byRegion.get(region) ?? []
      list.push({ zone, label: zone.includes('/') ? `${cityOf(zone)} (${offsetOf(zone)})` : zone })
      byRegion.set(region, list)
    }
    return [...byRegion.entries()].sort(([a], [b]) =>
      a === 'UTC' ? -1 : b === 'UTC' ? 1 : a.localeCompare(b),
    )
  }, [value])

  return (
    <SelectField label={label} hint={hint} value={value} onChange={(e) => onChange(e.target.value)}>
      <optgroup label={t('timeZone.yourDevice')}>
        <option value={device}>{`${device.replaceAll('_', ' ')} (${offsetOf(device)})`}</option>
      </optgroup>
      {groups.map(([region, zones]) => (
        <optgroup key={region} label={region}>
          {zones
            .filter((z) => z.zone !== device)
            .map((z) => (
              <option key={z.zone} value={z.zone}>
                {z.label}
              </option>
            ))}
        </optgroup>
      ))}
    </SelectField>
  )
}
