import type { EngineInterface, Register } from 'claude-code'

// Terminator names a split after the line it draws: "horizontal" puts the new panel below.
const SPLIT = { below: 'hsplit', right: 'vsplit' } as const

const quote = (text: string) => `'${text.replaceAll("'", `'\\''`)}'`

// Start options the fork repeats, and whether each takes one value, several or none.
const REPEATED: Record<string, 'none' | 'one' | 'many'> = {
  '--add-dir': 'many', '--mcp-config': 'many', '--strict-mcp-config': 'none', '--settings': 'one', '--setting-sources': 'one',
  '--agent': 'one', '--agents': 'one', '--plugin-dir': 'one', '--plugin-url': 'one', '--chrome': 'none',
  '--system-prompt': 'one', '--append-system-prompt': 'one', '--tools': 'many',
  '--allowedTools': 'many', '--allowed-tools': 'many', '--disallowedTools': 'many', '--disallowed-tools': 'many',
  '--allow-dangerously-skip-permissions': 'none',
}

export function repeatedOptions(argv: readonly string[]) {
  const kept: string[] = []
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!
    // The current mode is passed on its own; this keeps bypass reachable with Shift+Tab.
    if (arg === '--dangerously-skip-permissions') kept.push('--allow-dangerously-skip-permissions')
    const [name = ''] = arg.split('=', 1)
    const takes = REPEATED[name]
    if (!takes) continue
    kept.push(arg)
    if (takes === 'none' || arg !== name) continue
    do kept.push(argv[++i] ?? '')
    while (takes === 'many' && argv[i + 1] !== undefined && !argv[i + 1]!.startsWith('-'))
  }
  return kept
}

async function sameSettings($: EngineInterface) {
  const { transcriptPath } = await $.session.info()
  // Only the transcript tells the effort: that of Claude's last answer.
  const answer = await $.process.run(['sh', '-c', 'tac "$1" | grep -m1 \'"perTurnEffort":\'', 'sh', transcriptPath])
  const effort = answer.stdout ? JSON.parse(answer.stdout).effort : undefined
  // Live, not from the transcript: that one misses a Shift+Tab until the next message.
  const { value: mode } = await $.state.get({ plugin: 'engine', key: 'mode' })
  const { CLAUDE_PID } = await $.process.hookEnv()
  const started = await $.process.run(['cat', `/proc/${CLAUDE_PID}/cmdline`])

  const options = ['--model', await $.session.model()]
  if (effort) options.push('--effort', String(effort))
  if (mode) options.push('--permission-mode', mode === 'default' ? 'manual' : mode)
  return [...options, ...repeatedOptions(started.stdout.split('\0').slice(1, -1))]
}

// "Login is slow" becomes "Login is slow fork 1", and a fork of that "Login is slow fork 1.1".
export function forkName(titles: readonly (string | undefined)[], number: string) {
  const original = titles.map(title => title?.replace(/\s*\bfork \d+(\.\d+)*$/, '').trim()).find(Boolean)
  return original ? `${original} fork ${number}` : `fork ${number}`
}

// The name given by hand or by this mod, then the one Claude made up. Only the transcript has them.
async function titles($: EngineInterface) {
  const { transcriptPath } = await $.session.info()
  const last = async (kind: string) =>
    (await $.process.run(['sh', '-c', 'tac "$1" | grep -m1 "^{\\"type\\":\\"$2\\""', 'sh', transcriptPath, kind])).stdout
  const [custom, ai] = [await last('custom-title'), await last('ai-title')]
  return [custom && JSON.parse(custom).customTitle, ai && JSON.parse(ai).aiTitle] as (string | undefined)[]
}

type Fork = { number: string; topic?: string }

// The number arrives by environment; stored, it also survives reopening the fork later.
async function thisFork($: EngineInterface): Promise<Fork | undefined> {
  const stored = (await $.store.get(`fork:${await $.session.id()}`)) as Fork | undefined
  const number = await $.env.get('ALT_FORK')
  return stored ?? (number ? { number } : undefined)
}

export async function showName($: EngineInterface, prompt?: string) {
  const fork = await thisFork($)
  if (!fork) return
  if (prompt && !fork.topic && !prompt.startsWith('/')) {
    const line = prompt.trim().replace(/\s+/g, ' ')
    fork.topic = line.length > 50 ? `${line.slice(0, 49)}…` : line
  }
  await $.store.set(`fork:${await $.session.id()}`, fork)
  $.ui.status(fork.topic ? `fork ${fork.number}: ${fork.topic}` : `fork ${fork.number}`)
}

// 1, 2, 3 for forks of the original; 2.1, 2.2 for forks of fork 2.
async function nextNumber($: EngineInterface) {
  const key = `children:${await $.session.id()}`
  for (;;) {
    const { value, version } = await $.store.get(key, { isVersioned: true })
    const count = Number(value ?? 0) + 1
    if (!(await $.store.set(key, count, { ifVersion: version })).isSet) continue
    const parent = await thisFork($)
    if (!parent) $.ui.status(`original (${count} ${count === 1 ? 'fork' : 'forks'})`)
    return parent ? `${parent.number}.${count}` : String(count)
  }
}

export async function fork($: EngineInterface, where: keyof typeof SPLIT) {
  if ((await $.session.turns()) === 0) return 'Nothing to fork yet: send a message first'

  const folder = await $.session.root()
  const number = await nextNumber($)
  const name = forkName(await titles($), number)
  const claude = `cd ${quote(folder)} && ALT_FORK=${number} command claude --name ${quote(name)} --resume ${await $.session.id()} --fork-session ${(await sameSettings($)).map(quote).join(' ')}`
  if (!(await $.env.get('TERMINATOR_UUID'))) {
    const copied = await $.ui.copy({ text: claude })
    return copied.isCopied ? 'Not in Terminator. Fork command copied: paste it into another terminal' : `Not in Terminator. Run: ${claude}`
  }

  // Interactive (-i), so the fork gets what ~/.zshrc or ~/.bashrc sets, like API keys.
  // The shell afterwards keeps the panel open when Claude ends or fails to start.
  const run = `exec "$SHELL" -ic ${quote(`${claude}; exec "$SHELL"`)}`
  const split = await $.process.run(['remotinator', SPLIT[where], '-T', name, '-x', run])
  const answer = (split.stdout + split.stderr).trim()
  return split.exitCode === 0 && !answer.includes('ERROR') ? `Opened ${name} ${where}` : `Fork failed: ${answer}`
}

// The letters match Terminator's own Ctrl+Shift+E and Ctrl+Shift+O.
const KEYS = { e: 'right', o: 'below' } as const

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    await showName($)
    return started
  })
  on('prompt.submit', async ($, e, next) => {
    await showName($, e.text)
    return next(e)
  })
  on('ui.key', { component: 'Prompt', key: ['e', 'o'], meta: true }, ($, e) => {
    // Not awaited: a key hook has 50 ms, opening a panel takes longer.
    void fork($, KEYS[e.key as keyof typeof KEYS])
      .catch(error => `Fork failed: ${error}`)
      .then(message => $.ui.toast(message))
    return {}
  })
}
