import { useState, type FormEvent, type ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { usersApi } from '@/api/endpoints'
import { keys, useAccount, useUsers } from '@/api/queries'
import {
  Button,
  Card,
  Chip,
  ErrorNotice,
  PageHeader,
  Reveal,
  Spinner,
  Switch,
  TextField,
} from '@/components/ui'
import { Icon } from '@/components/ui/icons'
import type { User } from '@/api/types'
import shared from '../shared.module.css'
import styles from './account.module.css'

/** Admins decide who can sign in to this server. Each person has their own orbs, models and chats. */
export function UsersPage() {
  const { t } = useTranslation()
  const { data: account } = useAccount()
  const { data: users, error } = useUsers()
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: keys.users })
  const remove = useMutation({ mutationFn: usersApi.remove, onSuccess: refresh })

  if (account && !account.user.isAdmin) {
    return <ErrorNotice error={new Error(t('people.adminsOnly'))} />
  }

  return (
    <>
      <PageHeader title={t('people.title')} subtitle={t('people.subtitle')} />
      <div className={shared.stack} style={{ maxWidth: 760 }}>
        <Card>
          <div className={shared.stack}>
            <h2>{t('people.count', { count: users?.length ?? 0 })}</h2>
            {error ? (
              <ErrorNotice error={error} />
            ) : !users ? (
              <Spinner />
            ) : (
              <ul aria-label={t('people.listLabel')} className={shared.list}>
                {users.map((u) => (
                  <UserRow key={u.id} user={u} isMe={u.id === account?.user.id} onChange={refresh}>
                    {u.id !== account?.user.id && (
                      <Button
                        small
                        variant="ghost"
                        aria-label={t('people.remove', { email: u.email })}
                        onClick={() => {
                          if (globalThis.confirm?.(t('people.confirmRemove', { email: u.email })) ?? true)
                            remove.mutate(u.id)
                        }}
                      >
                        <Icon name="trash" />
                      </Button>
                    )}
                  </UserRow>
                ))}
              </ul>
            )}
            <ErrorNotice error={remove.error} />
            <Reveal label={t('people.add')}>{(close) => <NewPerson onCreated={close} />}</Reveal>
          </div>
        </Card>
      </div>
    </>
  )
}

function NewPerson({ onCreated }: { onCreated: () => void }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [admin, setAdmin] = useState(false)
  const create = useMutation({
    mutationFn: () => usersApi.create({ email, displayName: name || undefined, password, isAdmin: admin }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.users })
      onCreated()
    },
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    create.mutate()
  }
  return (
    <form className={shared.stack} onSubmit={submit} aria-label={t('people.add')}>
      <h3>{t('people.add')}</h3>
      <p className={shared.muted}>{t('people.addIntro')}</p>
      <TextField
        label={t('common.email')}
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <TextField
        label={t('common.name')}
        value={name}
        placeholder={t('common.optional')}
        onChange={(e) => setName(e.target.value)}
      />
      <TextField
        label={t('people.firstPassword')}
        type="password"
        autoComplete="new-password"
        minLength={10}
        required
        hint={t('people.firstPasswordHint')}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <Switch
        label={t('people.admin')}
        description={t('people.adminHint')}
        checked={admin}
        onChange={setAdmin}
      />
      <ErrorNotice error={create.error} />
      <div className={shared.actions}>
        <Button type="submit" variant="primary" disabled={create.isPending}>
          {t('people.create')}
        </Button>
      </div>
    </form>
  )
}

/** One person: their name, email and role, or a form to change them. */
function UserRow({
  user,
  isMe,
  onChange,
  children,
}: {
  user: User
  isMe: boolean
  onChange: () => void
  children: ReactNode
}) {
  const { t } = useTranslation()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(user.displayName)
  const [admin, setAdmin] = useState(user.isAdmin)
  const [password, setPassword] = useState('')
  const save = useMutation({
    mutationFn: () =>
      usersApi.update(user.id, { displayName: name, isAdmin: admin, newPassword: password || undefined }),
    onSuccess: () => {
      setEditing(false)
      setPassword('')
      onChange()
    },
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate()
  }

  if (editing)
    return (
      <li className={shared.editBox}>
        <form
          className={shared.stack}
          onSubmit={submit}
          aria-label={t('people.editLabel', { email: user.email })}
        >
          <strong>{user.email}</strong>
          <TextField
            label={t('common.name')}
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          {!isMe && (
            <Switch
              label={t('people.admin')}
              description={t('people.adminHint')}
              checked={admin}
              onChange={setAdmin}
            />
          )}
          {isMe ? (
            <p className={shared.muted}>
              {t('people.ownPassword')} <Link to="/account">{t('nav.account.label')}</Link>
            </p>
          ) : (
            <TextField
              label={t('account.newPassword')}
              type="password"
              autoComplete="new-password"
              minLength={10}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              hint={t('people.newPasswordHint')}
            />
          )}
          <ErrorNotice error={save.error} />
          <div className={shared.actions}>
            <Button type="submit" variant="primary" disabled={save.isPending || !name.trim()}>
              {t('common.saveChanges')}
            </Button>
            <Button variant="ghost" onClick={() => setEditing(false)}>
              {t('common.cancel')}
            </Button>
          </div>
        </form>
      </li>
    )

  return (
    <li className={styles.item}>
      <span className={styles.itemText}>
        <span>
          {user.displayName} {isMe && <Chip tone="ok">{t('people.you')}</Chip>}{' '}
          {user.isAdmin && <Chip>{t('people.admin')}</Chip>}
        </span>
        <span>{user.email}</span>
      </span>
      <Button
        small
        onClick={() => setEditing(true)}
        aria-label={t('people.editLabel', { email: user.email })}
      >
        {t('common.edit')}
      </Button>
      {children}
    </li>
  )
}
