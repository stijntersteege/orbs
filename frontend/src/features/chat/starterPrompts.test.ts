import type { ContextSource } from '@/api/types'
import { starterPrompts } from './starterPrompts'

const source = (name: string, status: ContextSource['status'] = 'ready'): ContextSource => ({
  id: name,
  name,
  kind: 'text',
  location: '',
  input: '',
  status,
  contentLength: 10,
  createdAt: '',
  updatedAt: '',
})

describe('starterPrompts', () => {
  it('starts from what the orb can read and what it is for', () => {
    expect(
      starterPrompts({ description: 'A friendly guide to Orbs.' }, [source('Roadmap'), source('Handbook')]),
    ).toEqual([
      'Summarize Roadmap',
      'What stands out in Handbook?',
      'A friendly guide to Orbs: where do we start?',
      'What can you help me with?',
    ])
  })

  it('skips sources that are not ready and still offers a first step', () => {
    expect(starterPrompts({ description: '' }, [source('Inbox', 'pending')])).toEqual([
      'What can you help me with?',
      'Give me one idea to try today',
      'Explain something tricky to me, simply',
    ])
  })
})
