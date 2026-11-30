import { readServerSentEvents } from '@/api/sse'
import type { ChatEvent, Conversation, ConversationSummary, Orb } from '@/api/types'
import { installDemo } from './install'
import { DemoServer } from './server'

const base = 'http://demo.test'

async function call<T>(server: DemoServer, method: string, path: string, body?: unknown) {
  const response = await server.handle(method, new URL(path, base), body)
  return { status: response.status, body: (response.status === 204 ? undefined : await response.json()) as T }
}

describe('DemoServer', () => {
  it('is always signed in as one demo admin', async () => {
    const server = new DemoServer()
    expect(
      (await call<{ setupRequired: boolean }>(server, 'GET', '/api/auth/status')).body.setupRequired,
    ).toBe(false)
    const account = await call<{ user: { isAdmin: boolean; email: string } }>(server, 'GET', '/api/account')
    expect(account.body.user).toMatchObject({ isAdmin: true, email: 'demo@orbs.local' })
    expect((await call(server, 'POST', '/api/auth/sign-in', {})).status).toBe(400)
  })

  it('starts with sample orbs, a provider and a note', async () => {
    const server = new DemoServer()
    const orbs = await call<Orb[]>(server, 'GET', '/api/orbs')
    expect(orbs.body.map((o) => o.name)).toEqual(['Pip', 'Nova', 'Basil'])
    expect((await call<unknown[]>(server, 'GET', '/api/providers')).body).toHaveLength(1)
  })

  it('creates, updates and deletes an orb and keeps it across reloads', async () => {
    const server = new DemoServer()
    const created = await call<Orb>(server, 'POST', '/api/orbs', { name: 'Zed' })
    expect(created.status).toBe(201)

    await call(server, 'PUT', `/api/orbs/${created.body.id}`, { name: 'Zed 2' })
    const reloaded = new DemoServer()
    expect((await call<Orb>(reloaded, 'GET', `/api/orbs/${created.body.id}`)).body.name).toBe('Zed 2')

    expect((await call(reloaded, 'DELETE', `/api/orbs/${created.body.id}`)).status).toBe(204)
    expect((await call(reloaded, 'GET', `/api/orbs/${created.body.id}`)).status).toBe(404)
  })

  it('rejects an orb without a name as a problem response', async () => {
    const result = await call<{ detail: string }>(new DemoServer(), 'POST', '/api/orbs', { name: ' ' })
    expect(result.status).toBe(400)
    expect(result.body.detail).toBe('The name is required.')
  })

  it('keeps replying after the page stops listening, and lets it pick the reply up again', async () => {
    const server = new DemoServer({ wordDelay: 5 })
    const conversation = await call<Conversation>(server, 'POST', '/api/conversations', {
      orbId: 'demo-orb-pip',
    })
    const path = `/api/conversations/${conversation.body.id}`
    const sent = await server.handle('POST', new URL(`${path}/messages`, base), { content: 'one two three' })
    await sent.body!.cancel()

    expect((await call<Conversation>(server, 'GET', path)).body.replying).toBe(true)
    const listed = await call<ConversationSummary[]>(server, 'GET', '/api/conversations')
    expect(listed.body.find((c) => c.id === conversation.body.id)?.replying).toBe(true)
    const followed = await server.handle('GET', new URL(`${path}/reply`, base), undefined)
    const events: ChatEvent[] = []
    for await (const event of readServerSentEvents<ChatEvent>(followed.body!)) events.push(event)

    expect(events[0]!.type).toBe('start')
    expect(events.at(-1)!.type).toBe('done')
    const after = await call<Conversation>(server, 'GET', path)
    expect(after.body.replying).toBe(false)
    expect(after.body.messages.at(-1)!.role).toBe('assistant')
    expect((await server.handle('GET', new URL(`${path}/reply`, base), undefined)).status).toBe(204)
  })

  it('stops a reply on request without saving it', async () => {
    const server = new DemoServer({ wordDelay: 20 })
    const conversation = await call<Conversation>(server, 'POST', '/api/conversations', {
      orbId: 'demo-orb-pip',
    })
    const path = `/api/conversations/${conversation.body.id}`
    const sent = await server.handle('POST', new URL(`${path}/messages`, base), {
      content: 'one two three four',
    })
    expect((await call(server, 'DELETE', `${path}/reply`)).status).toBe(204)
    for await (const _ of readServerSentEvents<ChatEvent>(sent.body!)) {
      // Drain until the stopped reply ends.
    }
    const after = await call<Conversation>(server, 'GET', path)
    expect(after.body.replying).toBe(false)
    expect(after.body.messages.map((m) => m.role)).toEqual(['user'])
  })

  it('asks before a tool call and continues once approved', async () => {
    const server = new DemoServer({ wordDelay: 0 })
    const conversation = await call<Conversation>(server, 'POST', '/api/conversations', {
      orbId: 'demo-orb-pip',
    })
    const read = async (response: Response) => {
      const events: ChatEvent[] = []
      for await (const event of readServerSentEvents<ChatEvent>(response.body!)) events.push(event)
      return events
    }
    const path = `/api/conversations/${conversation.body.id}`

    const asked = await read(
      await server.handle('POST', new URL(`${path}/messages`, base), {
        content: '/tool calculator {"expression":"6*7"}',
      }),
    )
    const ask = asked.at(-1)
    expect(ask?.type).toBe('approval_required')
    const approvalId = ask?.type === 'approval_required' ? ask.approvalId : ''
    const waiting = async () =>
      (await call<ConversationSummary[]>(server, 'GET', '/api/conversations')).body.find(
        (c) => c.id === conversation.body.id,
      )?.waitingForApproval
    expect(await waiting()).toBe(true)

    const rest = await read(
      await server.handle('POST', new URL(`${path}/approvals/${approvalId}`, base), { decision: 'approve' }),
    )
    expect(rest.flatMap((e) => (e.type === 'delta' ? [e.text] : [])).join('')).toBe('calculator said: 42')
    expect(rest.find((e) => e.type === 'tool_result')).toMatchObject({ decision: 'approved' })
    expect(await waiting()).toBe(false)
  })

  it('streams an echo reply and stores the conversation', async () => {
    const server = new DemoServer({ wordDelay: 0 })
    const conversation = await call<Conversation>(server, 'POST', '/api/conversations', {
      orbId: 'demo-orb-pip',
    })

    const response = await server.handle(
      'POST',
      new URL(`/api/conversations/${conversation.body.id}/messages`, base),
      {
        content: 'hello there',
      },
    )
    const events: ChatEvent[] = []
    for await (const event of readServerSentEvents<ChatEvent>(response.body!)) events.push(event)

    expect(events[0]).toMatchObject({ type: 'start', model: 'echo-1', provider: 'Echo (demo)' })
    const start = events[0]
    expect(start?.type === 'start' ? start.sources?.map((s) => s.name) : []).toEqual(['About Orbs'])
    const text = events.flatMap((e) => (e.type === 'delta' ? [e.text] : [])).join('')
    expect(text).toBe('You said: hello there')
    expect(events.at(-1)?.type).toBe('done')

    const stored = await call<Conversation>(server, 'GET', `/api/conversations/${conversation.body.id}`)
    expect(stored.body.title).toBe('hello there')
    expect(stored.body.messages.map((m) => m.role)).toEqual(['user', 'assistant'])
  })

  it('never calls real providers and explains why', async () => {
    const server = new DemoServer({ wordDelay: 0 })
    const provider = await call<{ id: string }>(server, 'POST', '/api/providers', {
      name: 'OpenAI',
      kind: 'openai-compatible',
      baseUrl: 'https://api.openai.com/v1',
      apiKey: 'sk-secret',
      defaultModel: 'gpt-x',
    })
    await call(server, 'PUT', '/api/orbs/demo-orb-pip', {
      name: 'Pip',
      model: { providerId: provider.body.id, model: 'gpt-x' },
    })
    const conversation = await call<Conversation>(server, 'POST', '/api/conversations', {
      orbId: 'demo-orb-pip',
    })
    const response = await server.handle(
      'POST',
      new URL(`/api/conversations/${conversation.body.id}/messages`, base),
      {
        content: 'hi',
      },
    )
    const events: ChatEvent[] = []
    for await (const event of readServerSentEvents<ChatEvent>(response.body!)) events.push(event)

    expect(events.map((e) => (e.type === 'delta' ? e.text : '')).join('')).toContain('live demo')
    expect(localStorage.getItem('orbs.demo.v1')).not.toContain('sk-secret')
  })

  it('answers /api requests through fetch and passes others through', async () => {
    const passthrough = vi.fn<() => Promise<Response>>(async () => new Response('ok'))
    vi.stubGlobal('fetch', passthrough)
    installDemo(new DemoServer())

    const orbs = (await (await fetch('/api/orbs')).json()) as Orb[]
    expect(orbs).toHaveLength(3)
    await fetch('/favicon.svg')
    expect(passthrough).toHaveBeenCalledTimes(1)
  })

  it('imports, exports and lists skills like the server', async () => {
    const server = new DemoServer()
    const markdown =
      '---\nname: Weekly Review\ndescription: >\n  Sum up\n  the week\n---\n1. Read the calendar.'
    const imported = await call<{ id: string; name: string; description: string }>(
      server,
      'POST',
      '/api/skills/import',
      { markdown },
    )
    expect(imported.body).toMatchObject({ name: 'weekly-review', description: 'Sum up the week' })

    const exported = await server.handle(
      'GET',
      new URL(`/api/skills/${imported.body.id}/export`, base),
      undefined,
    )
    expect(await exported.text()).toBe(
      '---\nname: weekly-review\ndescription: "Sum up the week"\n---\n\n1. Read the calendar.\n',
    )
    expect(
      (
        await call(server, 'POST', '/api/skills', {
          name: 'weekly-review',
          description: 'x',
          instructions: 'y',
        })
      ).status,
    ).toBe(400)
    expect((await call(server, 'POST', '/api/skills/import', { markdown: 'nope' })).status).toBe(400)
  })

  it('exports an orb as a template and imports it under a free name', async () => {
    const server = new DemoServer()
    const template = await call<{ format: string; orb: { name: string } }>(
      server,
      'GET',
      '/api/orbs/demo-orb-pip/template',
    )
    expect(template.body).toMatchObject({ format: 'orbs-template', orb: { name: 'Pip' } })

    const imported = await call<{ orb: Orb }>(server, 'POST', '/api/orbs/import', template.body)
    expect(imported.status).toBe(201)
    expect(imported.body.orb.name).toBe('Pip 2')
    expect((await call(server, 'POST', '/api/orbs/import', { format: 'other' })).status).toBe(400)
  })

  it('renames a chat and deletes one message', async () => {
    const server = new DemoServer({ wordDelay: 0 })
    const chat = await call<Conversation>(server, 'POST', '/api/conversations', { orbId: 'demo-orb-pip' })
    const path = `/api/conversations/${chat.body.id}`
    const response = await server.handle('POST', new URL(`${path}/messages`, base), { content: 'hello' })
    const events: ChatEvent[] = []
    for await (const event of readServerSentEvents<ChatEvent>(response.body!)) events.push(event)
    expect(events.at(-1)?.type).toBe('done')

    expect((await call<{ title: string }>(server, 'PUT', path, { title: 'Greetings' })).body.title).toBe(
      'Greetings',
    )
    const saved = await call<Conversation>(server, 'GET', path)
    const reply = saved.body.messages.at(-1)!
    expect((await call(server, 'DELETE', `${path}/messages/${reply.id}`)).status).toBe(204)
    expect((await call<Conversation>(server, 'GET', path)).body.messages.map((m) => m.content)).toEqual([
      'hello',
    ])
    expect((await call(server, 'DELETE', `${path}/messages/nope`)).status).toBe(404)
  })

  it('lets one chat read a note, and remembers it for the orb when asked', async () => {
    const server = new DemoServer({ wordDelay: 0 })
    const read = async (path: string) => {
      const response = await server.handle('POST', new URL(`${path}/messages`, base), { content: 'hi' })
      const events: ChatEvent[] = []
      for await (const event of readServerSentEvents<ChatEvent>(response.body!)) events.push(event)
      const start = events[0]
      return start?.type === 'start' ? (start.sources ?? []).map((x) => x.name) : []
    }
    const chat = await call<Conversation>(server, 'POST', '/api/conversations', { orbId: 'demo-orb-nova' })
    const other = await call<Conversation>(server, 'POST', '/api/conversations', { orbId: 'demo-orb-nova' })
    const path = `/api/conversations/${chat.body.id}`

    await call(server, 'POST', `${path}/attachments`, { contextSourceId: 'demo-source-groceries' })
    expect(await read(path)).toContain('Grocery list')
    expect(await read(`/api/conversations/${other.body.id}`)).not.toContain('Grocery list')

    await call(server, 'POST', `${path}/attachments`, {
      contextSourceId: 'demo-source-groceries',
      remember: true,
    })
    expect((await call<Orb>(server, 'GET', '/api/orbs/demo-orb-nova')).body.contextSourceIds).toContain(
      'demo-source-groceries',
    )
    expect((await call<Conversation>(server, 'GET', path)).body.attachedSourceIds).toEqual([])
  })

  it('shows what a note holds, ready to edit', async () => {
    const server = new DemoServer()
    const content = await call<{ content: string; editing: string }>(
      server,
      'GET',
      '/api/context-sources/demo-source-groceries/content',
    )
    expect(content.body.editing).toBe('note')
    expect(content.body.content.length).toBeGreaterThan(0)
  })
})
