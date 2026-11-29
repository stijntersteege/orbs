import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { accountApi, authApi } from '@/api/endpoints'
import { keys, useAccount, useAuthStatus } from '@/api/queries'
import { useSettings } from '@/app/SettingsContext'
import { Button, Card, Chip, ErrorNotice, PageHeader, Spinner, TextField } from '@/components/ui'
import { Icon } from '@/components/ui/icons'
import { formatDate } from '@/lib/format'
import { createPasskey, passkeysSupported } from '@/lib/webauthn'
import shared from '../shared.module.css'
import styles from './account.module.css'

/** You, the signed-in person: name, password, passkeys and signed-in devices. */
export function AccountPage() {
  const { t } = useTranslation()
  const { data: account, error } = useAccount()
  // The desktop app signs its window in by itself, so signing out would only lock the person out until a restart.
  const desktop = useAuthStatus().data?.desktop ?? false
  const client = useQueryClient()
  const { update } = useSettings()
  const refresh = () => client.invalidateQueries({ queryKey: keys.account })

  const signOut = useMutation({
    mutationFn: authApi.signOut,
    onSuccess: () => {
      update({ sessionToken: '' })
      void client.resetQueries()
    },
  })

  if (error) return <ErrorNotice error={error} />
  if (!account) return <Spinner />

  return (
    <>
      <PageHeader
        title={t('nav.account.label')}
        subtitle={
          <>
            {t('account.signedInAs', { email: account.user.email })}{' '}
            {account.user.isAdmin && <Chip>{t('people.admin')}</Chip>}
          </>
        }
        actions={
          desktop ? undefined : (
            <Button onClick={() => signOut.mutate()} disabled={signOut.isPending}>
              {t('account.signOut')}
            </Button>
          )
        }
      />
      <div className={shared.stack} style={{ maxWidth: 760 }}>
        <Profile name={account.user.displayName} onSaved={refresh} />
        <Password hasPassword={account.user.hasPassword} />
        <Passkeys passkeys={account.passkeys} onChange={refresh} />
        <Card>
          <div className={shared.stack}>
            <h2>{t('account.devices')}</h2>
            <p className={shared.muted}>{t('account.devicesIntro')}</p>
            <div>
              {account.sessions.map((s) => (
                <div key={s.id} className={styles.item}>
                  <span className={styles.itemText}>
                    <span>
                      {s.description || t('account.unknownDevice')}{' '}
                      {s.current && <Chip tone="ok">{t('account.thisDevice')}</Chip>}
                    </span>
                    <span>{t('account.lastUsed', { date: formatDate(s.lastSeenAt) })}</span>
                  </span>
                  {!s.current && (
                    <Button
                      small
                      onClick={() => void accountApi.revokeSession(s.id).then(refresh)}
                      aria-label={t('account.signOutDevice', {
                        device: s.description || t('account.unknownDevice'),
                      })}
                    >
                      {t('account.signOut')}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </Card>
        {account.user.isAdmin && (
          <p className={shared.muted}>
            {t('account.adminNote')} <Link to="/users">{t('account.adminLink')}</Link>
          </p>
        )}
      </div>
    </>
  )
}

function Profile({ name, onSaved }: { name: string; onSaved: () => void }) {
  const { t } = useTranslation()
  const [value, setValue] = useState(name)
  const save = useMutation({ mutationFn: () => accountApi.update(value), onSuccess: onSaved })
  return (
    <Card>
      <form
        className={shared.stack}
        aria-label={t('account.profile')}
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate()
        }}
      >
        <h2>{t('account.profile')}</h2>
        <TextField
          label={t('account.displayName')}
          hint={t('account.displayNameHint')}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          required
        />
        <ErrorNotice error={save.error} />
        <div className={shared.actions}>
          <Button type="submit" variant="primary" disabled={save.isPending || value.trim() === name}>
            {t('account.saveName')}
          </Button>
        </div>
      </form>
    </Card>
  )
}

function Password({ hasPassword }: { hasPassword: boolean }) {
  const { t } = useTranslation()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const save = useMutation({
    mutationFn: () => accountApi.changePassword({ currentPassword: current || undefined, newPassword: next }),
    onSuccess: () => {
      setCurrent('')
      setNext('')
    },
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate()
  }
  return (
    <Card>
      <form className={shared.stack} aria-label={t('account.password')} onSubmit={submit}>
        <h2>{t('account.password')}</h2>
        {hasPassword && (
          <TextField
            label={t('account.currentPassword')}
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            required
          />
        )}
        <TextField
          label={hasPassword ? t('account.newPassword') : t('account.password')}
          type="password"
          autoComplete="new-password"
          minLength={10}
          hint={t('account.passwordHint')}
          value={next}
          onChange={(e) => setNext(e.target.value)}
          required
        />
        <ErrorNotice error={save.error} />
        <div className={shared.actions}>
          <Button type="submit" variant="primary" disabled={save.isPending}>
            {hasPassword ? t('account.changePassword') : t('account.setPassword')}
          </Button>
          {save.isSuccess && <output className={shared.muted}>{t('common.saved')}</output>}
        </div>
      </form>
    </Card>
  )
}

function Passkeys({
  passkeys,
  onChange,
}: {
  passkeys: { id: string; name: string; createdAt: string; lastUsedAt?: string }[]
  onChange: () => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const add = useMutation({
    mutationFn: async () => {
      const { ceremonyId, options } = await accountApi.passkeyOptions()
      return accountApi.addPasskey({
        ceremonyId,
        response: await createPasskey(options),
        name: name || undefined,
      })
    },
    onSuccess: () => {
      setName('')
      onChange()
    },
  })
  const remove = useMutation({ mutationFn: accountApi.removePasskey, onSuccess: onChange })

  return (
    <Card>
      <div className={shared.stack}>
        <h2>{t('account.passkeys')}</h2>
        <p className={shared.muted}>{t('account.passkeysIntro')}</p>
        {passkeys.length > 0 && (
          <div>
            {passkeys.map((p) => (
              <div key={p.id} className={styles.item}>
                <Icon name="check" />
                <span className={styles.itemText}>
                  <span>{p.name}</span>
                  <span>
                    {t('account.added', { date: formatDate(p.createdAt) })}
                    {p.lastUsedAt
                      ? ` · ${t('account.lastUsedLower', { date: formatDate(p.lastUsedAt) })}`
                      : ''}
                  </span>
                </span>
                <Button
                  small
                  variant="ghost"
                  aria-label={t('account.removePasskey', { name: p.name })}
                  onClick={() => remove.mutate(p.id)}
                >
                  <Icon name="trash" />
                </Button>
              </div>
            ))}
          </div>
        )}
        {passkeysSupported() ? (
          <form
            className={shared.actions}
            aria-label={t('account.addPasskey')}
            onSubmit={(e) => {
              e.preventDefault()
              add.mutate()
            }}
          >
            <TextField
              label={t('account.passkeyName')}
              placeholder={t('account.passkeyPlaceholder')}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Button type="submit" disabled={add.isPending} style={{ alignSelf: 'flex-end' }}>
              {t('account.addPasskey')}
            </Button>
          </form>
        ) : (
          <p className={shared.muted}>{t('account.passkeysUnsupported')}</p>
        )}
        <ErrorNotice error={add.error ?? remove.error} />
      </div>
    </Card>
  )
}
