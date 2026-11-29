import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { mcpApi } from '@/api/endpoints'
import { keys, useMcpServers, useTools } from '@/api/queries'
import type { McpServer, McpServerTools } from '@/api/types'
import { Button, Card, Chip, ErrorNotice, PageHeader, Reveal, Spinner, TextField } from '@/components/ui'
import { Icon } from '@/components/ui/icons'
import shared from '../shared.module.css'
import { IntegrationsCard } from './IntegrationsCard'

/** Everything orbs can do: built-in tools and the tools of connected MCP servers. */
export function ToolsPage() {
  const { t } = useTranslation()
  const tools = useTools()
  const servers = useMcpServers()
  const client = useQueryClient()
  const refresh = () => {
    void client.invalidateQueries({ queryKey: keys.mcpServers })
    void client.invalidateQueries({ queryKey: keys.tools })
    void client.invalidateQueries({ queryKey: keys.integrations })
  }

  return (
    <>
      <PageHeader title={t('nav.tools.label')} subtitle={t('tools.subtitle')} />
      <div className={shared.stack} style={{ maxWidth: 760 }}>
        <IntegrationsCard onChange={refresh} />

        <Card>
          <div className={shared.stack}>
            <h2>{t('tools.mcp')}</h2>
            <p className={shared.muted}>{t('tools.mcpIntro')}</p>
            <ErrorNotice error={servers.error} />
            {servers.data?.map((s) => (
              <ServerRow key={s.id} server={s} onChange={refresh} />
            ))}
            {servers.data?.length === 0 && <p className={shared.muted}>{t('tools.noServers')}</p>}
            <Reveal label={t('tools.connectServer')}>
              {(close) => (
                <AddServer
                  onAdded={() => {
                    close()
                    void refresh()
                  }}
                />
              )}
            </Reveal>
          </div>
        </Card>

        <Card>
          <div className={shared.stack}>
            <h2>{t('tools.available')}</h2>
            {tools.isPending && <Spinner />}
            <ul className={shared.list} aria-label={t('tools.available')}>
              {tools.data?.map((tool) => (
                <li key={tool.name} className={shared.row}>
                  <span className={shared.rowText}>
                    <strong>{tool.displayName}</strong>
                    <span className={shared.muted}>{tool.description}</span>
                  </span>
                  <Chip tone={tool.risk === 'write' ? 'warn' : 'neutral'}>
                    {tool.risk === 'write' ? t('tools.acts') : t('tools.reads')}
                  </Chip>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>
    </>
  )
}

function ServerRow({ server, onChange }: { server: McpServer; onChange: () => void }) {
  const { t } = useTranslation()
  const [check, setCheck] = useState<McpServerTools | null>(null)
  const test = useMutation({
    mutationFn: () => mcpApi.tools(server.id),
    onSuccess: (r) => (setCheck(r), onChange()),
  })
  const remove = useMutation({ mutationFn: () => mcpApi.remove(server.id), onSuccess: onChange })
  const [editing, setEditing] = useState(false)
  const error = check?.error ?? server.lastError

  if (editing)
    return (
      <div className={shared.editBox}>
        <AddServer
          existing={server}
          onAdded={() => {
            setEditing(false)
            onChange()
          }}
        />
        <div>
          <Button small variant="ghost" onClick={() => setEditing(false)}>
            {t('common.cancel')}
          </Button>
        </div>
      </div>
    )

  return (
    <div className={shared.row}>
      <span className={shared.rowText}>
        <strong>{server.name}</strong>
        <span className={`${shared.muted} mono`}>{server.location}</span>
        {check && !check.error && (
          <span className={shared.muted}>
            {check.tools.map((tool) => tool.displayName).join(', ') || t('tools.noTools')}
          </span>
        )}
        {error && <span className={shared.error}>{error}</span>}
      </span>
      <Button small onClick={() => test.mutate()} disabled={test.isPending}>
        {t('tools.test')}
      </Button>
      <Button small onClick={() => setEditing(true)}>
        {t('common.edit')}
      </Button>
      <Button
        small
        variant="ghost"
        aria-label={t('tools.remove', { name: server.name })}
        onClick={() => remove.mutate()}
      >
        <Icon name="trash" />
      </Button>
    </div>
  )
}

/** Connects an MCP server, or changes one (`existing`). A blank authorization keeps the saved one. */
function AddServer({ existing, onAdded }: { existing?: McpServer; onAdded: () => void }) {
  const { t } = useTranslation()
  const [name, setName] = useState(existing?.name ?? '')
  const [url, setUrl] = useState(existing?.location ?? '')
  const [auth, setAuth] = useState('')
  const isHttp = (existing?.transport ?? 'http') === 'http'
  const add = useMutation({
    mutationFn: () => {
      const body = {
        name,
        transport: existing?.transport ?? 'http',
        location: url,
        authorization: auth || undefined,
        isEnabled: existing?.isEnabled ?? true,
      }
      return existing ? mcpApi.update(existing.id, body) : mcpApi.create(body)
    },
    onSuccess: () => {
      setName('')
      setUrl('')
      setAuth('')
      onAdded()
    },
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    add.mutate()
  }
  return (
    <form
      className={shared.stack}
      onSubmit={submit}
      aria-label={existing ? t('tools.editLabel', { name: existing.name }) : t('tools.connectServer')}
    >
      <div className={shared.grid2}>
        <TextField
          label={t('common.name')}
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('tools.serverNamePlaceholder')}
        />
        <TextField
          label={isHttp ? t('tools.serverUrl') : t('tools.command')}
          type={isHttp ? 'url' : 'text'}
          required
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://mcp.example.com/mcp"
        />
      </div>
      <TextField
        label={t('tools.authHeader')}
        type="password"
        autoComplete="off"
        value={auth}
        onChange={(e) => setAuth(e.target.value)}
        placeholder={t('tools.authPlaceholder')}
        hint={existing?.hasAuthorization ? t('tools.secretSaved') : t('tools.secretNew')}
      />
      <ErrorNotice error={add.error} />
      <div className={shared.actions}>
        <Button type="submit" variant="primary" disabled={add.isPending}>
          {existing ? t('common.saveChanges') : t('tools.connectServerShort')}
        </Button>
      </div>
    </form>
  )
}
