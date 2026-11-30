import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { contextApi, conversationsApi } from '@/api/endpoints'
import {
  keys,
  useContextSources,
  useConversation,
  useConversations,
  useVoiceStatus,
  useOrbs,
  useProviders,
  useSaveOrb,
} from '@/api/queries'
import {
  type ContextSource,
  DEFAULT_APPEARANCE,
  type ChatSource,
  type Message,
  type ModelRef,
  type Orb as OrbModel,
} from '@/api/types'
import { Markdown } from '@/components/markdown/Markdown'
import { Orb, type OrbState } from '@/components/orb/Orb'
import { Button, ErrorNotice, Spinner } from '@/components/ui'
import { Icon } from '@/components/ui/icons'
import i18n from '@/i18n'
import { useSettings } from '@/app/SettingsContext'
import { ApprovalCard } from './ApprovalCard'
import { ToolCalls } from './ToolCalls'
import { useChat } from './useChat'
import { recordingSupported, useVoice } from './useVoice'
import { ModelPicker } from './ModelPicker'
import { ActivityPanel, kindLabel } from './ActivityPanel'
import { ChatOptions } from './ChatOptions'
import { starterPrompts } from './starterPrompts'
import { useReplyAnnouncement } from './useReplyAnnouncement'
import { usePopover } from '@/lib/usePopover'
import styles from './chat.module.css'

function Cites({ sources }: { sources?: ChatSource[] }) {
  if (!sources || sources.length === 0) return null
  return (
    <span className={styles.cites} aria-label={i18n.t('chat.sourcesRead')}>
      {sources.map((s) => (
        <span key={s.id}>
          {kindLabel(s.kind)} · {s.name}
        </span>
      ))}
    </span>
  )
}

function ChatsMenu({ orb, current }: { orb: OrbModel; current?: string }) {
  const { t } = useTranslation()
  const conversations = useConversations(orb.id)
  const popover = usePopover()
  const recent = conversations.data?.slice(0, 8) ?? []
  return (
    <div className={styles.popoverWrap} ref={popover.ref}>
      <button
        type="button"
        className={styles.headerButton}
        aria-expanded={popover.open}
        aria-haspopup="true"
        aria-label={t('chat.chats')}
        title={t('chat.chats')}
        onClick={popover.toggle}
      >
        <Icon name="chat" size={16} />
        <span className={styles.buttonLabel}>{t('chat.chats')}</span>
      </button>
      {popover.open && (
        <div className={[styles.popover, styles.alignEnd, styles.below].join(' ')}>
          <div className={styles.orbMenu} role="menu" aria-label={t('chats.title', { name: orb.name })}>
            <Link
              to={`/orbs/${orb.id}/chat`}
              className={styles.modelOption}
              role="menuitem"
              onClick={popover.close}
            >
              <Icon name="plus" size={16} />
              <span className={styles.modelName}>{t('chats.new')}</span>
            </Link>
            {recent.length > 0 && <span className={styles.modelGroupLabel}>{t('chat.recent')}</span>}
            {recent.map((c) => (
              <Link
                key={c.id}
                to={`/orbs/${orb.id}/chat/${c.id}`}
                role="menuitem"
                aria-current={c.id === current ? 'page' : undefined}
                className={styles.modelOption}
                onClick={popover.close}
              >
                <span className={styles.modelName}>{c.title}</span>
                {c.replying ? (
                  <span className={styles.modelTag}>{t('chats.replying')}</span>
                ) : (
                  c.waitingForApproval && <span className={styles.modelTag}>{t('chats.waiting')}</span>
                )}
              </Link>
            ))}
            <Link
              to={`/orbs/${orb.id}/chats`}
              role="menuitem"
              className={styles.modelOption}
              onClick={popover.close}
            >
              <Icon name="chat" size={16} />
              <span className={styles.modelName}>{t('chat.allChats')}</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}

/** The files this chat reads, each with a way to take it out again. */
function AttachedFiles({ conversationId, files }: { conversationId: string; files: ContextSource[] }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const detach = useMutation({
    mutationFn: (sourceId: string) => conversationsApi.detach(conversationId, sourceId),
    onSuccess: () => void client.invalidateQueries({ queryKey: keys.conversation(conversationId) }),
  })
  return (
    <div className={styles.attachments}>
      <span className={styles.attachedLabel}>{t('chat.inThisChat')}</span>
      <ul className={styles.fileChips} aria-label={t('chat.filesInChat')}>
        {files.map((f) => (
          <li key={f.id} className={styles.fileChip}>
            <Icon name="file" size={14} />
            <span className={styles.fileName}>{f.name}</span>
            <button
              type="button"
              className={styles.fileRemove}
              aria-label={t('chat.detach', { name: f.name })}
              disabled={detach.isPending}
              onClick={() => detach.mutate(f.id)}
            >
              <Icon name="close" size={12} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Copy and delete, under each saved message. */
function MessageActions({
  message,
  onDelete,
}: {
  message: Message
  onDelete: (id: string) => Promise<void>
}) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Messages that are still on their way have no id on the server yet.
  if (message.id.startsWith('local-')) return null
  return (
    <span className={styles.messageActions}>
      <button
        type="button"
        className={styles.messageAction}
        onClick={() => {
          void navigator.clipboard?.writeText(message.content)
          setCopied(true)
        }}
      >
        {copied ? t('chat.copied') : t('chat.copy')}
      </button>
      <button
        type="button"
        className={styles.messageAction}
        onClick={async () => {
          if (!window.confirm(t('chat.confirmDeleteMessage'))) return
          try {
            await onDelete(message.id)
          } catch (e) {
            setError(e instanceof Error ? e.message : t('chat.deleteFailed'))
          }
        }}
      >
        {t('common.delete')}
      </button>
      {error && <span className={styles.actDetail}>{error}</span>}
    </span>
  )
}

/**
 * Whether the chat keeps following a growing reply after a scroll: reaching the bottom follows again, and moving
 * up stops. Text that grows below you leaves `top` where it was, so it never counts as scrolling up.
 */
export function keepsFollowing(following: boolean, atEnd: boolean, top: number, lastTop: number): boolean {
  if (atEnd) return true
  return top < lastTop - 1 ? false : following
}

/**
 * The home screen: one conversation, a model picker on top and a message box.
 * The chat belongs to an orb (its face, context and instructions); the model can be switched any time.
 */
export function ChatPage() {
  const { t } = useTranslation()
  const params = useParams()
  const navigate = useNavigate()
  const client = useQueryClient()
  const { settings, update } = useSettings()
  const orbs = useOrbs()
  const providers = useProviders()
  const sources = useContextSources()
  const saveOrb = useSaveOrb()

  const orb =
    orbs.data?.find((o) => o.id === params.orbId) ??
    (params.orbId ? undefined : (orbs.data?.find((o) => o.id === settings.lastOrbId) ?? orbs.data?.[0]))
  const conversationId = params.conversationId
  const conversation = useConversation(conversationId)
  const chat = useChat(
    conversationId,
    conversation.data?.messages,
    conversation.data?.hasMoreMessages,
    conversation.data?.pendingApproval ?? null,
    conversation.data?.replying ?? false,
  )
  const [draft, setDraft] = useState('')
  const [voiceHelp, setVoiceHelp] = useState(false)
  const [attaching, setAttaching] = useState(false)
  // Files picked in the message box, sent along with the next message.
  const [files, setFiles] = useState<File[]>([])
  const [rememberFiles, setRememberFiles] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const addFiles = (list: FileList | File[] | null | undefined) => {
    const picked = [...(list ?? [])]
    if (picked.length) setFiles((f) => [...f, ...picked].slice(0, 10))
  }
  const [pendingModel, setPendingModel] = useState<ModelRef | undefined>()
  const [error, setError] = useState<unknown>(null)
  const [activityOpen, setActivityOpen] = useState(false)
  const pageRef = useRef<HTMLDivElement>(null)
  // Follow the newest text only while you are at the bottom; scrolling up to read stops following.
  const pinned = useRef(true)
  // The chat in which you scrolled up, so another chat starts without the jump button.
  const [scrolledUpIn, setScrolledUpIn] = useState<string | null>(null)
  const showJump = scrolledUpIn === (conversationId ?? '')
  const voiceStatus = useVoiceStatus()
  const formRef = useRef<HTMLFormElement>(null)
  // What was said goes into the message box and is sent right away.
  const voice = useVoice((text) => {
    setDraft(text)
    requestAnimationFrame(() => formRef.current?.requestSubmit())
  })
  const spokenUpTo = useRef<string | undefined>(undefined)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // A new chat starts with the orb you used last.
  useEffect(() => {
    if (orb && orb.id !== settings.lastOrbId) update({ lastOrbId: orb.id })
  }, [orb, settings.lastOrbId, update])

  // Where the page was last scrolled to, so only moving up counts as leaving the bottom.
  const lastTop = useRef(0)
  const scrollToEnd = useCallback(() => {
    const page = pageRef.current
    if (!page) return
    page.scrollTop = page.scrollHeight
    lastTop.current = page.scrollTop
  }, [])

  /**
   * Where you are: reaching the bottom follows the reply again, and moving up leaves you be. Text that grows
   * below you is not you scrolling, even when a big piece arrives at once (catching up on a running reply).
   */
  const onPageScroll = () => {
    const page = pageRef.current
    if (!page) return
    const atEnd = page.scrollHeight - page.scrollTop - page.clientHeight < 32
    pinned.current = keepsFollowing(pinned.current, atEnd, page.scrollTop, lastTop.current)
    lastTop.current = page.scrollTop
    setScrolledUpIn(pinned.current ? null : (conversationId ?? ''))
  }

  // Scrolling up (wheel or keys) stops following at once, even while the reply keeps growing.
  useEffect(() => {
    const page = pageRef.current
    if (!page) return
    const stop = () => {
      pinned.current = false
    }
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY < 0) stop()
    }
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (['ArrowUp', 'PageUp', 'Home'].includes(e.key) && e.target === page) stop()
    }
    page.addEventListener('wheel', onWheel, { passive: true })
    page.addEventListener('keydown', onKey)
    return () => {
      page.removeEventListener('wheel', onWheel)
      page.removeEventListener('keydown', onKey)
    }
  })

  const jumpToLatest = () => {
    pinned.current = true
    setScrolledUpIn(null)
    scrollToEnd()
  }

  // Keep the newest text in view whenever a message arrives or the reply grows, unless you scrolled up.
  // Keyed on the newest message, so loading earlier messages does not jump to the end.
  const lastActivity = `${chat.messages.at(-1)?.id ?? ''}:${chat.streaming?.length ?? -1}:${chat.activity.at(-1)?.tools.length ?? 0}`
  // A chat you open starts at its newest message.
  const followedChat = useRef(conversationId)
  useEffect(() => {
    if (followedChat.current !== conversationId) {
      followedChat.current = conversationId
      pinned.current = true
    }
    if (lastActivity && pinned.current) scrollToEnd()
  }, [lastActivity, conversationId, scrollToEnd])

  // Read each new reply aloud when voice replies are on. Replies already there when the chat opened stay quiet.
  const lastMessage = chat.messages.at(-1)
  useEffect(() => {
    if (!lastMessage || chat.isStreaming) return
    if (spokenUpTo.current === undefined) {
      spokenUpTo.current = lastMessage.id
      return
    }
    if (lastMessage.id === spokenUpTo.current) return
    spokenUpTo.current = lastMessage.id
    if (lastMessage.role === 'assistant' && settings.voiceReplies && voiceStatus.data?.canSpeak) {
      void voice.speak(lastMessage.content, undefined, orb?.id)
    }
  }, [lastMessage, chat.isStreaming, settings.voiceReplies, voiceStatus.data?.canSpeak, voice, orb?.id])

  // Screen readers hear that a reply is coming and then the reply, not every streamed word.
  const announcement = useReplyAnnouncement({
    messages: chat.messages,
    isStreaming: chat.isStreaming,
    waiting: !!chat.approval,
    name: orb?.name ?? 'Pip',
  })

  if (orbs.isPending || providers.isPending) return <Spinner />
  if (orbs.error) return <ErrorNotice error={orbs.error} />
  if (params.orbId && !orb) return <ErrorNotice error={new Error(t('chat.orbNotFound'))} />

  const allProviders = providers.data ?? []
  const hasModel = allProviders.some((p) => p.isEnabled)
  const known = orb ? (sources.data?.filter((s) => orb.contextSourceIds.includes(s.id)) ?? []) : []
  const attached = sources.data?.filter((s) => conversation.data?.attachedSourceIds?.includes(s.id)) ?? []
  const model = orb ? orb.model : pendingModel
  const name = orb?.name ?? 'Pip'
  const citations = new Map(chat.activity.map((a) => [a.id, a.sources]))
  const runningTool = chat.activity.at(-1)?.tools.find((call) => call.result === undefined)?.tool
  const orbById = (id?: string) => (id ? orbs.data?.find((o) => o.id === id) : undefined)
  const chatOrbIds = new Set([
    ...(conversation.data?.orbIds ?? []),
    ...chat.messages.flatMap((m) => (m.orbId ? [m.orbId] : [])),
  ])
  const isGroup = chatOrbIds.size > 1
  // "@" at the end of the message box suggests orbs to hand the question to.
  const mentionQuery = /(?:^|\s)@([\w-]*)$/.exec(draft)?.[1]
  const mentionChoices =
    mentionQuery === undefined
      ? []
      : (orbs.data ?? [])
          .filter((o) => o.name.toLowerCase().startsWith(mentionQuery.toLowerCase()))
          .slice(0, 5)
  // The microphone is always on offer; when talking cannot work yet, it says why instead of hiding.
  const canListen = !!voiceStatus.data?.canListen && recordingSupported()
  const voiceBlocker = !recordingSupported()
    ? globalThis.isSecureContext === false
      ? 'insecure'
      : 'unsupported'
    : voiceStatus.data && !voiceStatus.data.canListen
      ? 'no-model'
      : null
  // The orb's face (and a short caption) shows what it is doing right now.
  const reading = chat.isStreaming ? (chat.activity.at(-1)?.sources ?? []) : []
  const doing: { face: OrbState; caption: string } | null =
    voice.state === 'listening' || voice.state === 'transcribing'
      ? { face: 'listening', caption: t('chat.face.listening', { name }) }
      : voice.state === 'speaking'
        ? { face: 'speaking', caption: t('chat.face.speaking', { name }) }
        : chat.approval
          ? { face: 'waiting', caption: t('chat.face.waiting', { name }) }
          : chat.isStreaming && runningTool
            ? { face: 'thinking', caption: t('chat.status.tool', { name, tool: runningTool }) }
            : chat.streaming
              ? { face: 'speaking', caption: t('chat.status.writing', { name }) }
              : chat.isStreaming && reading[0]
                ? { face: 'thinking', caption: t('chat.status.reading', { name, source: reading[0].name }) }
                : chat.isStreaming
                  ? { face: 'thinking', caption: t('chat.face.thinking', { name }) }
                  : null
  const faceState: OrbState = doing?.face ?? 'idle'
  const canSpeak = !!voiceStatus.data?.canSpeak
  const empty = chat.messages.length === 0 && !chat.isStreaming && !conversation.isFetching
  const starters = empty ? starterPrompts(orb, known) : []
  const activeModel = chat.model ?? model?.model ?? t('models.picker.auto')
  const activeProvider = allProviders.find((p) => p.id === model?.providerId)?.name

  const pickModel = (ref: ModelRef | null) => {
    if (!orb) {
      setPendingModel(ref ?? undefined)
      return
    }
    saveOrb.mutate({
      id: orb.id,
      body: {
        name: orb.name,
        description: orb.description,
        instructions: orb.instructions,
        appearance: orb.appearance,
        contextSourceIds: orb.contextSourceIds,
        model: ref,
      },
    })
  }

  const submit = async (e?: FormEvent, starter?: string) => {
    e?.preventDefault()
    // A starter prompt is sent on its own; whatever is in the message box stays there.
    const sending = starter === undefined ? files : []
    const text =
      starter ??
      (draft.trim() ||
        (sending.length ? t('chat.attachedMessage', { names: sending.map((f) => f.name).join(', ') }) : ''))
    if (!text || chat.isStreaming) return
    if (starter === undefined) {
      setDraft('')
      if (inputRef.current) inputRef.current.style.height = 'auto'
    }
    setError(null)
    let targetId = conversationId
    try {
      // First run without any orb: make a default one, so people can just start typing.
      const target =
        orb ??
        (await saveOrb.mutateAsync({
          body: {
            name: 'Pip',
            description: t('chat.firstOrbDescription'),
            appearance: DEFAULT_APPEARANCE,
            model: pendingModel ?? null,
          },
        }))
      if (!targetId) {
        const started = await conversationsApi.start(target.id)
        targetId = started.id
        chat.adopt(started.id)
        client.setQueryData(keys.conversation(started.id), started)
        void client.invalidateQueries({ queryKey: ['conversations'] })
        navigate(`/orbs/${target.id}/chat/${started.id}`, { replace: !!params.orbId })
      }
      if (sending.length) {
        setAttaching(true)
        for (const file of sending) {
          const source = await contextApi.upload(file)
          await conversationsApi.attach(targetId, source.id, rememberFiles)
        }
        setFiles([])
        void client.invalidateQueries({ queryKey: keys.context })
        void client.invalidateQueries({ queryKey: keys.conversation(targetId) })
        if (rememberFiles) void client.invalidateQueries({ queryKey: keys.orbs })
      }
    } catch (err) {
      setError(err)
      setDraft(starter ?? draft)
      return
    } finally {
      setAttaching(false)
    }
    // Sending brings you back to the newest message.
    pinned.current = true
    await chat.send(text, targetId)
  }

  // Grow the message box with its text, up to a limit.
  const onDraft = (el: HTMLTextAreaElement) => {
    setDraft(el.value)
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void submit()
    }
  }

  const composer = (
    <form ref={formRef} className={styles.composer} onSubmit={submit}>
      {mentionChoices.length > 0 && (
        <div className={styles.mentions}>
          {mentionChoices.map((o) => (
            <button
              key={o.id}
              type="button"
              aria-label={t('chat.mention', { name: o.name })}
              className={styles.mention}
              onClick={() => {
                setDraft(draft.replace(/@([\w-]*)$/, `@${o.name} `))
                inputRef.current?.focus()
              }}
            >
              <Orb
                size={18}
                appearance={{ ...o.appearance, glow: false, floating: false, accessory: 'none' }}
              />
              {o.name}
            </button>
          ))}
        </div>
      )}
      {attached.length > 0 && conversationId && (
        <AttachedFiles conversationId={conversationId} files={attached} />
      )}
      {files.length > 0 && (
        <div className={styles.attachments}>
          <ul className={styles.fileChips} aria-label={t('chat.filesToSend')}>
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className={styles.fileChip}>
                <Icon name="file" size={14} />
                <span className={styles.fileName}>{f.name}</span>
                <button
                  type="button"
                  className={styles.fileRemove}
                  aria-label={t('chat.removeFile', { name: f.name })}
                  onClick={() => setFiles((all) => all.filter((_, j) => j !== i))}
                >
                  <Icon name="close" size={12} />
                </button>
              </li>
            ))}
          </ul>
          <label className={styles.rememberFiles}>
            <input
              type="checkbox"
              checked={rememberFiles}
              onChange={(e) => setRememberFiles(e.target.checked)}
            />
            {t('chat.rememberFiles', { name })}
          </label>
        </div>
      )}
      <label htmlFor="message" className="visually-hidden">
        {t('chat.messageLabel', { name })}
      </label>
      <textarea
        id="message"
        ref={inputRef}
        className={styles.input}
        rows={1}
        value={draft}
        placeholder={hasModel ? t('chat.placeholder', { name }) : t('chat.placeholderNoModel')}
        onChange={(e) => onDraft(e.target)}
        onKeyDown={onKeyDown}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          if (e.dataTransfer.files.length) {
            e.preventDefault()
            addFiles(e.dataTransfer.files)
          }
        }}
        onPaste={(e) => {
          if (e.clipboardData.files.length) {
            e.preventDefault()
            addFiles(e.clipboardData.files)
          }
        }}
      />
      {voiceHelp && voiceBlocker && (
        <output className={styles.voiceHelp}>
          {voiceBlocker === 'insecure' ? (
            <>{t('chat.voice.insecure', { name })}</>
          ) : voiceBlocker === 'unsupported' ? (
            <>{t('chat.voice.unsupported')}</>
          ) : (
            <Trans i18nKey="chat.voice.noModel" values={{ name }} components={{ a: <Link to="/models" /> }} />
          )}
        </output>
      )}
      <div className={styles.composerBar}>
        <span className={styles.composerHint}>
          {orb
            ? t('chat.answersWith', {
                name: orb.name,
                model: activeModel,
              })
            : t('chat.firstOrbHint')}
        </span>
        {canSpeak && (
          <button
            type="button"
            className={styles.voiceButton}
            aria-pressed={settings.voiceReplies}
            aria-label={t('chat.readAloud')}
            title={t('chat.readAloud')}
            onClick={() => {
              if (voice.state === 'speaking') voice.stopSpeaking()
              update({ voiceReplies: !settings.voiceReplies })
            }}
          >
            <Icon name="speaker" size={18} />
          </button>
        )}
        <input
          ref={fileInput}
          type="file"
          multiple
          className="visually-hidden"
          tabIndex={-1}
          aria-hidden="true"
          accept=".pdf,.docx,.md,.markdown,.txt,.csv,.json,.html,.png,.jpg,.jpeg,.gif,.webp"
          onChange={(e) => {
            addFiles(e.target.files)
            e.target.value = ''
          }}
        />
        <button
          type="button"
          className={styles.voiceButton}
          aria-label={t('chat.attach')}
          title={t('chat.attachHint')}
          disabled={chat.isStreaming || attaching}
          onClick={() => fileInput.current?.click()}
        >
          <Icon name="file" size={18} />
        </button>
        {!chat.isStreaming && (
          <button
            type="button"
            className={styles.voiceButton}
            data-state={voice.state}
            data-unavailable={!canListen || undefined}
            aria-pressed={voice.state === 'listening'}
            aria-expanded={canListen ? undefined : voiceHelp}
            aria-label={
              voice.state === 'listening'
                ? t('chat.stopAndSend')
                : canListen
                  ? t('chat.talkTo', { name })
                  : t('chat.talkNotSetUp')
            }
            title={canListen ? t('chat.talkTo', { name }) : t('chat.talkOneStep')}
            disabled={voice.state === 'transcribing'}
            onClick={() => {
              if (!canListen) setVoiceHelp((open) => !open)
              else if (voice.state === 'listening') voice.stopListening()
              else void voice.listen()
            }}
          >
            <Icon name="mic" size={18} />
          </button>
        )}
        {chat.isStreaming ? (
          <button type="button" className={styles.send} onClick={chat.stop} aria-label={t('chat.stop')}>
            <Icon name="stop" size={16} />
          </button>
        ) : (
          <button
            type="submit"
            className={styles.send}
            disabled={(!draft.trim() && files.length === 0) || attaching}
            aria-label={attaching ? t('chat.uploading') : t('chat.send')}
          >
            <Icon name="up" size={18} />
          </button>
        )}
      </div>
    </form>
  )

  return (
    <div className={styles.layout}>
      <div ref={pageRef} className={styles.page} onScroll={onPageScroll}>
        <header className={styles.header}>
          {orb && (
            <Orb
              size={28}
              state={faceState}
              label={doing?.caption}
              appearance={{ ...orb.appearance, glow: false, floating: false, accessory: 'none' }}
            />
          )}
          <h1 className={styles.orbTitle}>{name}</h1>
          {doing && (
            <span className={styles.faceStatus} data-face={doing.face} aria-hidden="true">
              {doing.caption}
            </span>
          )}
          {isGroup &&
            [...chatOrbIds]
              .filter((id) => id !== orb?.id)
              .map((id) => orbById(id))
              .filter((o) => !!o)
              .map((o) => (
                <span key={o!.id} title={o!.name} className={styles.guest}>
                  <Orb
                    size={22}
                    appearance={{ ...o!.appearance, glow: false, floating: false, accessory: 'none' }}
                  />
                  <span className="visually-hidden">{t('chat.guest', { name: o!.name })}</span>
                </span>
              ))}
          <ModelPicker
            providers={allProviders}
            value={model}
            answeredWith={chat.model}
            onChange={pickModel}
            disabled={saveOrb.isPending}
          />
          {known.length > 0 && (
            <span className={styles.headerSources}>· {known.map((s) => s.name).join(', ')}</span>
          )}
          <span className={styles.spacer} />
          {orb && <ChatsMenu orb={orb} current={conversationId} />}
          {orb && conversationId && conversation.data && (
            <ChatOptions orbId={orb.id} chat={{ id: conversationId, title: conversation.data.title }} />
          )}
          <button
            type="button"
            className={[styles.headerButton, styles.activityToggle].join(' ')}
            aria-expanded={activityOpen}
            aria-label={t('activity.title')}
            title={t('activity.title')}
            onClick={() => setActivityOpen((o) => !o)}
          >
            <Icon name="pulse" size={16} />
            <span className={styles.buttonLabel}>{t('activity.title')}</span>
          </button>
          {orb && (
            <Link
              to={`/orbs/${orb.id}`}
              className={styles.headerLink}
              aria-label={t('orbs.setUp', { name: orb.name })}
              title={t('orbs.setUp', { name: orb.name })}
            >
              <Icon name="settings" size={18} />
            </Link>
          )}
        </header>

        {empty ? (
          <div className={styles.start}>
            <Orb appearance={orb?.appearance ?? DEFAULT_APPEARANCE} size={72} />
            <h2 className={styles.greeting}>
              {orb ? t('chat.greeting', { name: orb.name }) : t('chat.greetingNoOrb')}
            </h2>
            {!hasModel && (
              <p className={styles.startHint}>
                <Trans i18nKey="chat.noModel" components={{ a: <Link to="/models" /> }} />
              </p>
            )}
            <ErrorNotice error={error ?? (chat.error ? new Error(chat.error) : null)} />
            {composer}
            {starters.length > 0 && (
              <ul className={styles.starters} aria-label={t('chat.starters.label', { name })}>
                {starters.map((prompt) => (
                  <li key={prompt}>
                    <button
                      type="button"
                      className={styles.starter}
                      disabled={attaching || saveOrb.isPending}
                      onClick={() => {
                        if (hasModel) void submit(undefined, prompt)
                        else {
                          setDraft(prompt)
                          inputRef.current?.focus()
                        }
                      }}
                    >
                      {prompt}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <>
            <div className={styles.messages}>
              <div className={styles.thread}>
                {conversation.isFetching && !conversation.data && <Spinner />}
                {chat.hasMore && (
                  <Button
                    small
                    variant="ghost"
                    className={styles.loadEarlier}
                    disabled={chat.loadingEarlier}
                    onClick={() => void chat.loadEarlier()}
                  >
                    {chat.loadingEarlier ? t('chat.loadingEarlier') : t('chat.loadEarlier')}
                  </Button>
                )}
                {chat.messages.map((m) => {
                  if (m.role === 'user') {
                    return (
                      <div key={m.id} className={styles.userRow}>
                        <div className={styles.user}>{m.content}</div>
                        <MessageActions message={m} onDelete={chat.removeMessage} />
                      </div>
                    )
                  }
                  const author = orbById(m.orbId) ?? orb
                  return (
                    <div key={m.id} className={styles.assistantRow}>
                      <Orb
                        size={28}
                        appearance={{
                          ...(author?.appearance ?? DEFAULT_APPEARANCE),
                          floating: false,
                          glow: false,
                        }}
                      />
                      <div className={styles.assistant}>
                        {isGroup && author && <span className={styles.author}>{author.name}</span>}
                        {m.toolCalls && (
                          <ToolCalls
                            calls={m.toolCalls.map((call, i) => ({ ...call, callId: `${m.id}-${i}` }))}
                          />
                        )}
                        <Markdown>{m.content}</Markdown>
                        <Cites sources={citations.get(m.id)} />
                        <MessageActions message={m} onDelete={chat.removeMessage} />
                      </div>
                    </div>
                  )
                })}
                {chat.streaming !== null && (
                  <div className={styles.assistantRow}>
                    <Orb
                      size={28}
                      state={faceState === 'idle' ? 'thinking' : faceState}
                      label={doing?.caption}
                      appearance={{
                        ...((orbById(chat.replyingOrbId) ?? orb)?.appearance ?? DEFAULT_APPEARANCE),
                        floating: false,
                        glow: false,
                      }}
                    />
                    <div className={styles.assistant} aria-busy="true">
                      {isGroup && orbById(chat.replyingOrbId) && (
                        <span className={styles.author}>{orbById(chat.replyingOrbId)!.name}</span>
                      )}
                      <ToolCalls calls={chat.activity.at(-1)?.tools ?? []} />
                      {chat.streaming ? (
                        <Markdown>{chat.streaming}</Markdown>
                      ) : (
                        !runningTool && (
                          <span className={styles.thinking}>
                            {doing && doing.face !== 'listening' && doing.face !== 'speaking'
                              ? doing.caption
                              : t('chat.thinking')}
                          </span>
                        )
                      )}
                    </div>
                  </div>
                )}
                {chat.approval && (
                  <ApprovalCard
                    orbName={name}
                    approval={chat.approval}
                    onDecide={(d) => void chat.decide(d)}
                  />
                )}
              </div>
            </div>
            <div className={styles.dock}>
              {showJump && (
                <button type="button" className={styles.jump} onClick={jumpToLatest}>
                  <Icon name="down" size={14} />
                  {t('chat.jumpToLatest')}
                </button>
              )}
              <ErrorNotice
                error={
                  error ?? (chat.error ? new Error(chat.error) : voice.error ? new Error(voice.error) : null)
                }
              />
              {composer}
            </div>
          </>
        )}
      </div>
      <ActivityPanel
        orb={orb}
        activity={chat.activity}
        known={known}
        model={activeProvider ? `${activeModel} · ${activeProvider}` : activeModel}
        conversationId={conversationId}
        open={activityOpen}
        onClose={() => setActivityOpen(false)}
      />
      <output className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </output>
    </div>
  )
}
