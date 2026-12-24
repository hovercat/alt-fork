import { expect, test } from 'claude-code/testing'
import { fork } from './register'

function session({ turns = 1, terminator = 'urn:uuid:1', stdout = 'urn:uuid:2', folder = '/home/me/my project' } = {}) {
  const ran: (readonly string[])[] = []
  const copied: string[] = []
  const fake = {
    session: { turns: async () => turns, root: async () => folder, id: async () => 'abc' },
    env: { get: async () => terminator || undefined },
    process: { run: async (argv: readonly string[]) => (ran.push(argv), { exitCode: 0, stdout, stderr: '' }) },
    ui: { copy: async ({ text }: { text: string }) => (copied.push(text), { isCopied: true }) },
  }
  return { $: fake as never, ran, copied }
}

test('opens the fork below or right', async () => {
  const { $, ran } = session()
  expect(await fork($, 'below')).toBe('Forked: new panel below')
  expect(await fork($, 'right')).toBe('Forked: new panel right')
  expect(ran.map(argv => argv[1])).toEqual(['hsplit', 'vsplit'])
  expect(ran[0]?.at(-1)).toBe(`cd '/home/me/my project' && claude --resume abc --fork-session; exec "$SHELL"`)
})

test('survives a quote in the folder name', async () => {
  const { $, ran } = session({ folder: "/tmp/uli's" })
  await fork($, 'below')
  expect(ran[0]?.at(-1)).toContain(`cd '/tmp/uli'\\''s' &&`)
})

test('does not fork an empty session', async () => {
  const { $, ran } = session({ turns: 0 })
  expect(await fork($, 'below')).toContain('Nothing to fork yet')
  expect(ran).toEqual([])
})

test('copies the command outside Terminator', async () => {
  const { $, ran, copied } = session({ terminator: '' })
  expect(await fork($, 'below')).toContain('Not in Terminator')
  expect(copied[0]).toContain('--resume abc --fork-session')
  expect(ran).toEqual([])
})

test('says why a split failed', async () => {
  const { $ } = session({ stdout: 'ERROR: Terminal with supplied UUID not found' })
  expect(await fork($, 'below')).toBe('Fork failed: ERROR: Terminal with supplied UUID not found')
})
