import { expect, test } from 'claude-code/testing'
import { fork, forkName, repeatedOptions, showName, splitCommandLine } from './register'

function session({ turns = 1, terminator = 'urn:uuid:1', stdout = 'urn:uuid:2', folder = '/home/me/my project', mode = 'bypassPermissions', started = ['claude'], number = '', custom = '', ai = '', windows = '', pwsh = '', padding = 0 } = {}) {
  const transcript = [
    '{"type":"assistant","perTurnEffort":"high","effort":"high"}',
    ...(custom ? [JSON.stringify({ type: 'custom-title', customTitle: custom })] : []),
    ...(ai ? [JSON.stringify({ type: 'ai-title', aiTitle: ai })] : []),
    'x'.repeat(padding),
    '',
  ].join('\n')
  const variables: Record<string, string> = { ALT_FORK: number, [windows ? 'WT_SESSION' : 'TERMINATOR_UUID']: terminator, POWERSHELL_DISTRIBUTION_CHANNEL: pwsh }
  const ran: (readonly string[])[] = []
  const copied: string[] = []
  const status: string[] = []
  const store = new Map<string, unknown>()
  const fake = {
    session: { turns: async () => turns, root: async () => folder, id: async () => 'abc', model: async () => 'opus[1m]', info: async () => ({ transcriptPath: '/t.jsonl', platform: windows ? 'windows' : 'linux' }) },
    env: { get: async (name: string) => variables[name] || undefined },
    state: { get: async () => ({ value: mode, version: 1 }) },
    store: {
      get: async (key: string, how?: object) => (how ? { value: store.get(key), version: 0 } : store.get(key)),
      set: async (key: string, value: unknown) => (store.set(key, value), { isSet: true }),
    },
    fs: {
      stat: async () => ({ size: transcript.length }),
      read: async (_: string, { offset, length }: { offset: number; length: number }) => transcript.slice(offset, offset + length),
    },
    process: {
      hookEnv: async () => ({ CLAUDE_PID: '7' }),
      run: async (argv: readonly string[]) => {
        const reply = (stdout: string) => ({ exitCode: 0, stdout, stderr: '' })
        if (argv[0] === 'cat') return reply(started.join('\0') + '\0')
        if (argv[1] === '-NoProfile') return reply(`${windows}\r\n`)
        ran.push(argv)
        return reply(stdout)
      },
    },
    ui: { status: (text: string) => status.push(text), copy: async ({ text }: { text: string }) => (copied.push(text), { isCopied: true }) },
  }
  return { $: fake as never, ran, copied, status }
}

// What the interactive shell is given to run, its quoting undone.
function unwrapped(argv?: readonly string[]) {
  const [, inner = ''] = argv?.at(-1)?.match(/^exec "\$SHELL" -ic '(.*)'$/s) ?? []
  return inner.replaceAll("'\\''", "'")
}

test('opens the fork below or right', async () => {
  const { $, ran } = session()
  expect(await fork($, 'below')).toBe('Opened fork 1 below')
  expect(await fork($, 'right')).toBe('Opened fork 2 right')
  expect(ran.map(argv => argv[1])).toEqual(['hsplit', 'vsplit'])
  const command = unwrapped(ran[0])
  expect(command).toBe(
    `cd '/home/me/my project' && ALT_FORK=1 command claude '--name' 'fork 1' '--resume' 'abc' '--fork-session' '--model' 'opus[1m]' '--effort' 'high' '--permission-mode' 'bypassPermissions'; exec "$SHELL"`,
  )
})

test('calls the default mode by its option name', async () => {
  const { $, ran } = session({ mode: 'default' })
  await fork($, 'below')
  expect(unwrapped(ran[0])).toContain(`'--permission-mode' 'manual'`)
})

test('repeats start options, but not the old session or prompt', () => {
  expect(repeatedOptions(['--dangerously-skip-permissions', '-r', 'old-id', '--add-dir', '/a', '/b', '--agent', 'x', 'fix it', '--settings={}'])).toEqual(
    ['--allow-dangerously-skip-permissions', '--add-dir', '/a', '/b', '--agent', 'x', '--settings={}'],
  )
})

test('survives a quote in the folder name', async () => {
  const { $, ran } = session({ folder: "/tmp/uli's" })
  await fork($, 'below')
  expect(unwrapped(ran[0])).toContain(`cd '/tmp/uli'\\''s' &&`)
})

test('does not fork an empty session', async () => {
  const { $, ran } = session({ turns: 0 })
  expect(await fork($, 'below')).toContain('Nothing to fork yet')
  expect(ran).toEqual([])
})

test('copies the command outside Terminator', async () => {
  const { $, ran, copied } = session({ terminator: '' })
  expect(await fork($, 'below')).toContain('Not in Terminator')
  expect(copied[0]).toContain(`'--resume' 'abc' '--fork-session'`)
  expect(ran).toEqual([])
})

test('says why a split failed', async () => {
  const { $ } = session({ stdout: 'ERROR: Terminal with supplied UUID not found' })
  expect(await fork($, 'below')).toBe('Fork failed: ERROR: Terminal with supplied UUID not found')
})

test('numbers a fork of a fork below its parent', async () => {
  const { $ } = session({ number: '2' })
  expect(await fork($, 'right')).toBe('Opened fork 2.1 right')
})

test('names a fork after the original session', async () => {
  const { $, ran } = session({ ai: "Uli's login" })
  expect(await fork($, 'right')).toBe("Opened Uli's login fork 1 right")
  expect(unwrapped(ran[0])).toContain(`'--name' 'Uli'\\''s login fork 1'`)
  expect(ran[0]).toContain("Uli's login fork 1")
})

test('replaces the fork number of the parent, and prefers a name given by hand', () => {
  expect(forkName(['Login fork 2', 'Slow login'], '2.1')).toBe('Login fork 2.1')
  expect(forkName(['fork 3', 'Slow login'], '3.1')).toBe('Slow login fork 3.1')
  expect(forkName([undefined, undefined], '1')).toBe('fork 1')
})

test('shows the first real message of a fork', async () => {
  const { $, status } = session({ number: '2' })
  await showName($)
  await showName($, '/model')
  await showName($, 'try it without\n the library')
  await showName($, 'and now the tests')
  expect(status).toEqual(['fork 2', 'fork 2', 'fork 2: try it without the library', 'fork 2: try it without the library'])
})

test('leaves an ordinary session unnamed', async () => {
  const { $, status } = session()
  await showName($, 'hello')
  expect(status).toEqual([])
})

// What PowerShell is given to run.
const decoded = (argv?: readonly string[]) => String.fromCharCode(...new Uint16Array(Uint8Array.fromBase64(argv?.at(-1) ?? '').buffer))

test('opens the fork in Windows Terminal', async () => {
  const { $, ran } = session({ windows: '"C:\\Program Files\\claude.exe" --add-dir "C:\\my files"', folder: "C:\\Uli's shop", stdout: '', ai: 'Login; slow' })
  expect(await fork($, 'right')).toBe('Opened Login; slow fork 1 right')
  await fork($, 'below')
  expect(ran.map(argv => argv[4])).toEqual(['-V', '-H'])
  expect(ran[0]?.slice(0, -1)).toEqual(
    ['wt.exe', '-w', '0', 'split-pane', '-V', '--title', 'Login\\; slow fork 1', 'powershell.exe', '-NoLogo', '-NoExit', '-EncodedCommand'],
  )
  expect(decoded(ran[0])).toBe(
    `Set-Location -LiteralPath 'C:\\Uli''s shop'; $env:ALT_FORK = '1'; claude '--name' 'Login; slow fork 1' '--resume' 'abc' '--fork-session' '--model' 'opus[1m]' '--effort' 'high' '--permission-mode' 'bypassPermissions' '--add-dir' 'C:\\my files'`,
  )
})

test('stays in PowerShell 7, which needs no backslash before a quote', async () => {
  const windows = 'claude.exe --settings "{\\"a\\":1}"'
  const [old, pwsh] = [session({ windows, stdout: '' }), session({ windows, stdout: '', pwsh: 'MSI:Windows 11' })]
  await fork(old.$, 'right')
  await fork(pwsh.$, 'right')
  expect(decoded(old.ran[0])).toContain(`'--settings' '{\\"a\\":1}'`)
  expect(decoded(pwsh.ran[0])).toContain(`'--settings' '{"a":1}'`)
  expect(pwsh.ran[0]).toContain('pwsh.exe')
})

test('copies the PowerShell command outside Windows Terminal', async () => {
  const { $, ran, copied } = session({ windows: 'claude.exe', terminator: '' })
  expect(await fork($, 'below')).toContain('Not in Windows Terminal')
  expect(copied[0]).toContain("claude '--name' 'fork 1' '--resume' 'abc'")
  expect(ran).toEqual([])
})

test('splits a command line like Windows', () => {
  expect(splitCommandLine(String.raw`"C:\a b\claude.exe"  -r "say \"hi\"" "C:\dir\\" C:\x\y ""`)).toEqual(
    ['C:\\a b\\claude.exe', '-r', 'say "hi"', 'C:\\dir\\', 'C:\\x\\y', ''],
  )
})

test('finds the name far up in a long transcript', async () => {
  const { $ } = session({ ai: 'Login', padding: 9_000_000 })
  expect(await fork($, 'right')).toBe('Opened Login fork 1 right')
})
