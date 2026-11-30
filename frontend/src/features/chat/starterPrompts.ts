import type { ContextSource, Orb } from '@/api/types'
import i18n from '@/i18n'

/**
 * Three or four things to ask an orb in a fresh chat, made from what it is for and what it can read,
 * so an empty chat always offers a first step.
 */
export function starterPrompts(
  orb: Pick<Orb, 'description'> | undefined,
  sources: ContextSource[],
): string[] {
  const t = i18n.t.bind(i18n)
  const readable = sources.filter((s) => s.status === 'ready')
  const prompts: string[] = []
  const [first, second] = readable
  if (first) prompts.push(t('chat.starters.summarize', { name: first.name }))
  if (second) prompts.push(t('chat.starters.standsOut', { name: second.name }))
  else if (first) prompts.push(t('chat.starters.questions', { name: first.name }))
  const purpose = orb?.description?.trim()
  if (purpose) prompts.push(t('chat.starters.purpose', { description: purpose.replace(/[.!]+$/, '') }))
  for (const fallback of [t('chat.starters.help'), t('chat.starters.idea'), t('chat.starters.explain')]) {
    if (prompts.length >= 4) break
    prompts.push(fallback)
  }
  return prompts.slice(0, 4)
}
