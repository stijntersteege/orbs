/** Matches the pictures tools point to: Markdown images with a `media:{id}` address. */
const MEDIA_LINK = /!\[([^\]]*)\]\(media:([0-9a-f-]{36})\)/gi

export interface MediaRef {
  id: string
  caption: string
}

/** The pictures a tool result points to, in order. */
export function mediaIn(text: string | undefined): MediaRef[] {
  if (!text) return []
  return [...text.matchAll(MEDIA_LINK)].map((m) => ({ id: m[2]!, caption: m[1] ?? '' }))
}

/** The text without its picture links, for showing next to the pictures. */
export function withoutMedia(text: string): string {
  return text.replace(MEDIA_LINK, '').trim()
}

/** The id in a `media:{id}` address, or undefined for any other address. */
export function mediaId(src: string | undefined): string | undefined {
  return /^media:([0-9a-f-]{36})$/i.exec(src ?? '')?.[1]
}
