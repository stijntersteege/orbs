import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { useConversations, useOrb } from '@/api/queries'
import type { ConversationSummary } from '@/api/types'
import { Button, ButtonLink, Card, ErrorNotice, PageHeader, Spinner } from '@/components/ui'
import { Icon } from '@/components/ui/icons'
import { formatDateTime } from '@/lib/format'
import shared from '../shared.module.css'
import { RenameChat, useChatActions } from './ChatOptions'

const when = (iso: string) => formatDateTime(iso)

/** Every chat with one orb: open, rename or delete them. */
export function ChatsPage() {
  const { t } = useTranslation()
  const { orbId } = useParams()
  const orb = useOrb(orbId)
  const chats = useConversations(orbId)
  const name = orb.data?.name ?? t('chats.thisOrb')

  return (
    <>
      <PageHeader
        title={t('chats.title', { name })}
        subtitle={t('chats.subtitle')}
        actions={
          <ButtonLink to={`/orbs/${orbId}/chat`} variant="primary">
            <Icon name="plus" size={18} /> {t('chats.new')}
          </ButtonLink>
        }
      />
      <div className={shared.stack} style={{ maxWidth: 760 }}>
        <Card>
          {chats.isPending && <Spinner />}
          <ErrorNotice error={chats.error ?? orb.error} />
          {chats.data?.length === 0 && (
            <div className={shared.stack}>
              <p className={shared.muted}>{t('chats.empty')}</p>
              <div>
                <ButtonLink to={`/orbs/${orbId}/chat`} small>
                  {t('chats.startFirst', { name })}
                </ButtonLink>
              </div>
            </div>
          )}
          <ul className={shared.list} aria-label={t('chats.listLabel')}>
            {chats.data?.map((c) => (
              <ChatRow key={c.id} chat={c} orbId={orbId!} />
            ))}
          </ul>
        </Card>
      </div>
    </>
  )
}

function ChatRow({ chat, orbId }: { chat: ConversationSummary; orbId: string }) {
  const { t } = useTranslation()
  const actions = useChatActions(orbId)
  const [renaming, setRenaming] = useState(false)
  return (
    <li className={shared.row}>
      <span className={shared.rowText}>
        {renaming ? (
          <RenameChat
            title={chat.title}
            busy={actions.rename.isPending}
            onCancel={() => setRenaming(false)}
            onSave={(title) =>
              actions.rename.mutate({ id: chat.id, title }, { onSuccess: () => setRenaming(false) })
            }
          />
        ) : (
          <Link to={`/orbs/${orbId}/chat/${chat.id}`}>
            <strong>{chat.title}</strong>
          </Link>
        )}
        <span className={shared.muted}>
          {chat.replying
            ? t('chats.replying')
            : chat.waitingForApproval
              ? t('chats.waiting')
              : t('chats.lastMessage', { when: when(chat.updatedAt) })}
        </span>
        <ErrorNotice error={actions.rename.error ?? actions.remove.error} />
      </span>
      {!renaming && (
        <Button small onClick={() => setRenaming(true)}>
          {t('chats.rename')}
        </Button>
      )}
      <Button
        small
        variant="ghost"
        aria-label={t('chats.delete', { name: chat.title })}
        onClick={() => void actions.confirmRemove(chat)}
        disabled={actions.remove.isPending}
      >
        <Icon name="trash" />
      </Button>
    </li>
  )
}
