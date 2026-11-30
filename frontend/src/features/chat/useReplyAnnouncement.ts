import { useEffect, useRef, useState } from 'react'
import type { Message } from '@/api/types'
import i18n from '@/i18n'

/** How long an announcement waits, so a burst of changes is read out once. */
export const ANNOUNCE_DELAY = 600
const MAX_LENGTH = 600

const clip = (text: string) => (text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH - 1)}…` : text)

/**
 * What a screen reader should hear about the chat, for one polite live region: that the orb is working on a reply
 * or waits for approval, then the finished reply. Never the reply token by token, and never the history
 * that loads when a chat opens.
 */
export function useReplyAnnouncement({
  messages,
  isStreaming,
  waiting,
  name,
}: {
  messages: Message[]
  isStreaming: boolean
  /** The orb waits for a yes or no on a tool. */
  waiting: boolean
  name: string
}): string {
  const [text, setText] = useState('')
  // Only replies that streamed while the chat was open are read out.
  const sawReply = useRef(false)
  const last = messages.at(-1)
  const lastId = last?.id
  const lastRole = last?.role
  const lastContent = last?.content

  useEffect(() => {
    if (!isStreaming && !waiting) return
    const status = waiting ? i18n.t('chat.live.waiting', { name }) : i18n.t('chat.live.working', { name })
    const timer = setTimeout(() => setText(status), ANNOUNCE_DELAY)
    return () => clearTimeout(timer)
  }, [isStreaming, waiting, name])

  useEffect(() => {
    if (isStreaming) {
      sawReply.current = true
      return
    }
    if (!sawReply.current || lastId === undefined) return
    sawReply.current = false
    if (lastRole !== 'assistant') return
    const reply = i18n.t('chat.live.replied', { name, text: clip(lastContent ?? '') })
    const timer = setTimeout(() => setText(reply), ANNOUNCE_DELAY)
    return () => clearTimeout(timer)
  }, [isStreaming, lastId, lastRole, lastContent, name])

  return text
}
