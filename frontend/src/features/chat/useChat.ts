import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { conversationsApi } from '@/api/endpoints'
import { keys } from '@/api/queries'
import type { Approval, ApprovalDecision, ChatEvent, ChatSource, Message, ToolCallRecord } from '@/api/types'
import i18n from '@/i18n'

/** What the orb did for one reply: which model and provider answered, what it read and how long it took. */
export interface ActivityEntry {
  id: string
  model: string
  provider?: string
  sources: ChatSource[]
  startedAt: number
  /** Set when the reply is complete. */
  finishedAt?: number
  failed?: boolean
  /** Tools used for this reply, in order. A call without a result is still running. */
  tools: ToolActivity[]
}

export interface ToolActivity extends Partial<ToolCallRecord> {
  callId: string
  tool: string
  arguments: string
}

/** A finished tool call as the server stores it with the reply. */
function toRecord(t: ToolActivity): ToolCallRecord {
  return {
    tool: t.tool,
    arguments: t.arguments,
    result: t.result ?? '',
    isError: t.isError ?? false,
    durationMs: t.durationMs ?? 0,
    decision: t.decision,
  }
}

/** Activity for replies loaded from the server: the model that wrote each one and the tools it used. */
export function activityFromHistory(messages: Message[]): ActivityEntry[] {
  return messages
    .filter((m) => m.role === 'assistant' && m.model)
    .map((m) => {
      const at = Date.parse(m.createdAt)
      return {
        id: m.id,
        model: m.model!,
        sources: [],
        startedAt: at,
        finishedAt: at,
        tools: (m.toolCalls ?? []).map((t, i) => ({ ...t, callId: `${m.id}-${i}` })),
      }
    })
}

export interface ChatState {
  messages: Message[]
  /** The reply as it streams in; null when the orb is not answering. */
  streaming: string | null
  model: string | null
  error: string | null
  /** Replies in this session, newest last. The server does not store activity, so older chats start empty. */
  activity: ActivityEntry[]
  /** True while older messages exist on the server that are not loaded yet. */
  hasMore: boolean
  /** A tool call that waits for your answer; the reply continues once you give it. */
  approval: Approval | null
  /** The orb writing the reply that streams right now. */
  replyingOrbId?: string
  /** The conversation this state belongs to. */
  for?: string
}

const current = (state: ChatState) => state.activity.at(-1)

function withCurrent(state: ChatState, change: (entry: ActivityEntry) => ActivityEntry): ChatState {
  const last = current(state)
  if (!last) return state
  return { ...state, activity: [...state.activity.slice(0, -1), change(last)] }
}

function finishActivity(state: ChatState, patch: Partial<ActivityEntry>, now: number): ActivityEntry[] {
  const last = current(state)
  if (!last || last.finishedAt) return state.activity
  return [...state.activity.slice(0, -1), { ...last, finishedAt: now, ...patch }]
}

/**
 * Applies one streamed event to the chat state. Pure, so it is easy to test.
 * A finished reply moves from `streaming` into `messages`.
 */
export function reduceChatEvent(state: ChatState, event: ChatEvent, now = new Date()): ChatState {
  switch (event.type) {
    case 'start':
      // A reply that continues after an approval keeps its activity entry.
      if (event.resumed && current(state)) return { ...state, streaming: '', error: null, approval: null }
      return {
        ...state,
        replyingOrbId: event.orbId,
        streaming: '',
        model: event.model,
        error: null,
        activity: [
          ...state.activity,
          {
            id: `reply-${state.activity.length + 1}`,
            model: event.model,
            provider: event.provider,
            sources: event.sources ?? [],
            startedAt: now.getTime(),
            tools: [],
          },
        ],
      }
    case 'approval_required':
      return {
        ...state,
        streaming: null,
        approval: {
          id: event.approvalId,
          callId: event.callId,
          tool: event.tool,
          arguments: event.arguments,
        },
      }
    case 'tool_call':
      return withCurrent(state, (entry) => ({
        ...entry,
        tools: [...entry.tools, { callId: event.callId, tool: event.tool, arguments: event.arguments }],
      }))
    case 'tool_result':
      return withCurrent(state, (entry) => ({
        ...entry,
        tools: entry.tools.map((t) =>
          t.callId === event.callId
            ? {
                ...t,
                result: event.text,
                isError: event.isError,
                durationMs: event.durationMs,
                decision: event.decision,
              }
            : t,
        ),
      }))
    case 'delta':
      return { ...state, streaming: (state.streaming ?? '') + event.text }
    case 'done': {
      const tools = current(state)?.tools ?? []
      return {
        ...state,
        streaming: null,
        activity: finishActivity(state, { id: event.messageId }, now.getTime()),
        messages: [
          ...state.messages,
          {
            id: event.messageId,
            role: 'assistant',
            content: state.streaming ?? '',
            createdAt: now.toISOString(),
            orbId: state.replyingOrbId,
            toolCalls: tools.length ? tools.map(toRecord) : undefined,
          },
        ],
      }
    }
    case 'error':
      return {
        ...state,
        streaming: null,
        error: event.text,
        activity: finishActivity(state, { failed: true }, now.getTime()),
      }
  }
}

/** The reply this page shows as it streams: which chat it belongs to and how to stop listening. */
interface Listening {
  conversationId: string
  controller: AbortController
}

/**
 * Sends messages to one conversation and streams the orb's replies. Replies run on the server: leaving the chat
 * only stops listening, and opening a chat whose orb is still answering picks the reply up again.
 */
export function useChat(
  conversationId: string | undefined,
  initial: Message[] | undefined,
  initialHasMore = false,
  initialApproval: Approval | null = null,
  initialReplying = false,
) {
  const client = useQueryClient()
  const [state, setState] = useState<ChatState>({
    messages: [],
    streaming: null,
    model: null,
    error: null,
    activity: [],
    hasMore: false,
    approval: null,
  })
  const [loadingEarlier, setLoadingEarlier] = useState(false)
  const listening = useRef<Listening | null>(null)
  // The conversation whose activity is on screen. Refetching it keeps the activity; another chat starts empty.
  const activityFor = useRef<string | undefined>(conversationId)

  /** Streams events into the state, whatever started them: a message, an approval or picking up a running reply. */
  const stream = useCallback(
    async (targetId: string, events: (signal: AbortSignal) => AsyncGenerator<ChatEvent>) => {
      listening.current?.controller.abort()
      const controller = new AbortController()
      const mine: Listening = { conversationId: targetId, controller }
      listening.current = mine
      // Only the reply on screen may change the state; one left behind just stops.
      const onScreen = () => listening.current === mine
      let first = true
      try {
        for await (const event of events(controller.signal)) {
          if (!onScreen()) break
          setState((s) => reduceChatEvent(s, event))
          if (first) {
            first = false
            // The chat lists show which chat is being answered, so they learn about the reply right away.
            void client.invalidateQueries({ queryKey: ['conversations'] })
          }
        }
      } catch (error) {
        if (onScreen() && !controller.signal.aborted) {
          setState((s) => ({
            ...s,
            streaming: null,
            error: error instanceof Error ? error.message : i18n.t('chat.sendFailed'),
          }))
        }
      } finally {
        if (onScreen()) {
          listening.current = null
          // A stream that ends without a done or error event (stopped, or the reply had just finished).
          setState((s) => (s.streaming === null ? s : { ...s, streaming: null }))
        }
        void client.invalidateQueries({ queryKey: ['conversations'] })
        void client.invalidateQueries({ queryKey: keys.conversation(targetId) })
        // The orb may have remembered or forgotten something.
        void client.invalidateQueries({ queryKey: ['memories'] })
      }
    },
    [client],
  )

  // Load server messages when the conversation changes, but never over a reply on screen that is still streaming
  // (starting a new chat navigates to its id while the first reply is in flight). Another chat stops listening to
  // the old reply, which carries on at the server, and picks up its own reply if its orb is still answering.
  useEffect(() => {
    if (listening.current?.conversationId === conversationId) return
    listening.current?.controller.abort()
    listening.current = null
    const same = activityFor.current === conversationId
    activityFor.current = conversationId
    setState((s) => ({
      for: conversationId,
      messages: initial ?? [],
      streaming: null,
      model: null,
      error: null,
      activity: same && s.activity.length > 0 ? s.activity : activityFromHistory(initial ?? []),
      hasMore: initialHasMore,
      approval: initialApproval,
    }))
    if (conversationId && initialReplying) {
      void stream(conversationId, (signal) => conversationsApi.follow(conversationId, signal))
    }
  }, [initial, conversationId, initialHasMore, initialApproval, initialReplying, stream])

  // Leaving the page stops listening; the reply itself carries on at the server.
  useEffect(
    () => () => {
      listening.current?.controller.abort()
      listening.current = null
    },
    [],
  )

  const send = useCallback(
    async (content: string, targetId = conversationId) => {
      if (!targetId || !content.trim()) return
      const userMessage: Message = {
        id: `local-${Date.now()}`,
        role: 'user',
        content,
        createdAt: new Date().toISOString(),
      }
      setState((s) => ({
        ...s,
        messages: [...s.messages, userMessage],
        streaming: '',
        error: null,
        approval: null,
      }))
      await stream(targetId, (signal) => conversationsApi.send(targetId, content, signal))
    },
    [conversationId, stream],
  )

  /** Answers the waiting tool call; the reply continues in the same bubble. */
  const decide = useCallback(
    async (decision: ApprovalDecision) => {
      const approval = state.approval
      if (!conversationId || !approval) return
      setState((s) => ({ ...s, approval: null, streaming: '', error: null }))
      await stream(conversationId, (signal) =>
        conversationsApi.decide(conversationId, approval.id, decision, signal),
      )
    },
    [conversationId, state.approval, stream],
  )

  /** Stops the orb's reply at the server, not just listening to it. */
  const stop = useCallback(() => {
    const target = listening.current?.conversationId ?? conversationId
    listening.current?.controller.abort()
    if (target) void conversationsApi.stop(target).catch(() => undefined)
  }, [conversationId])

  /** Prepends the page of messages before the oldest one on screen. */
  const loadEarlier = useCallback(async () => {
    const oldest = state.messages[0]
    if (!conversationId || !oldest || loadingEarlier) return
    setLoadingEarlier(true)
    try {
      const page = await conversationsApi.messages(conversationId, oldest.createdAt)
      setState((s) => ({ ...s, messages: [...page.messages, ...s.messages], hasMore: page.hasMore }))
    } catch (error) {
      setState((s) => ({ ...s, error: error instanceof Error ? error.message : i18n.t('chat.loadFailed') }))
    } finally {
      setLoadingEarlier(false)
    }
  }, [conversationId, loadingEarlier, state.messages])

  /** Deletes one saved message from the chat. */
  const removeMessage = useCallback(
    async (messageId: string) => {
      if (!conversationId) return
      await conversationsApi.deleteMessage(conversationId, messageId)
      setState((s) => ({
        ...s,
        messages: s.messages.filter((m) => m.id !== messageId),
        activity: s.activity.filter((a) => a.id !== messageId),
      }))
      void client.invalidateQueries({ queryKey: keys.conversation(conversationId) })
    },
    [client, conversationId],
  )

  /** Call when a new conversation is created for the first message, so its activity is kept. */
  const adopt = useCallback((id: string) => {
    activityFor.current = id
    setState((s) => ({ ...s, for: id }))
  }, [])

  // Right after you switch chats, and before the effect above has loaded the new one, the state still belongs to
  // the chat you left. Show the new chat's saved messages instead, so the old chat never flashes up in it.
  const shown: ChatState =
    state.for === conversationId
      ? state
      : {
          for: conversationId,
          messages: initial ?? [],
          streaming: null,
          model: null,
          error: null,
          activity: activityFromHistory(initial ?? []),
          hasMore: initialHasMore,
          approval: initialApproval,
        }

  return {
    ...shown,
    isStreaming: shown.streaming !== null,
    send,
    removeMessage,
    decide,
    stop,
    adopt,
    loadEarlier,
    loadingEarlier,
  }
}
