import type { EngineInterface, Register } from 'claude-code'

type Side = 'below' | 'right'

// Both name a split after the line it draws: "horizontal" puts the new panel below.
const TERMINATOR = { below: 'hsplit', right: 'vsplit' }
const WINDOWS_TERMINAL = { below: '-H', right: '-V' }

const quote = (text: string) => `'${text.replaceAll("'", `'\\''`)}'`

// PowerShell also takes curly quotes for quotes. A backslash before " is for Windows PowerShell 5, which else loses the ".
export const quotePowerShell = (text: string, isOld = false) => {
  const kept = isOld ? text.replace(/(\\*)"/g, '$1$1\\"').replace(/^(.*\s.*?)(\\+)$/s, '$1$2$2') : text
  return `'${kept.replace(/['‘’‚‛]/g, '$&$&')}'`
}

// How Windows splits one command line into arguments.
export function splitCommandLine(line: string) {
  const args: string[] = []
  let arg: string | undefined
  let isQuoted = false
  for (const [part, slashes = '', mark = ''] of line.matchAll(/(\\*)(")|\\+|\s|[^\\"\s]+/g)) {
    if (mark) {
      arg = (arg ?? '') + '\\'.repeat(slashes.length >> 1)
      if (slashes.length % 2) arg += '"'
      else isQuoted = !isQuoted
    } else if (/^\s$/.test(part) && !isQuoted) {
      if (arg !== undefined) args.push(arg)
      arg = undefined
    } else arg = (arg ?? '') + part
  }
  return arg === undefined ? args : [...args, arg]
}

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

const CHUNK = 4 * 1024 * 1024 // the most one read may return

// Claude's effort and the names of the session: only the transcript has them, the newest at its end.
async function readTranscript($: EngineInterface) {
  const { transcriptPath } = await $.session.info()
  const found: { effort?: string; custom?: string; ai?: string } = {}
  let { size: end } = await $.fs.stat(transcriptPath)
  let cut = '' // the line that starts in the part before
  while (end > 0 && !(found.effort && (found.custom || found.ai))) {
    const offset = Math.max(0, end - CHUNK)
    const lines = ((await $.fs.read(transcriptPath, { offset, length: end - offset })) + cut).split('\n')
    cut = offset ? lines.shift()! : ''
    for (const line of lines.reverse()) {
      if (!found.effort && line.includes('"perTurnEffort":')) found.effort = JSON.parse(line).effort
      if (!found.custom && line.startsWith('{"type":"custom-title"')) found.custom = JSON.parse(line).customTitle
      if (!found.ai && line.startsWith('{"type":"ai-title"')) found.ai = JSON.parse(line).aiTitle
    }
    end = offset
  }
  return found
}

async function startOptions($: EngineInterface, isWindows: boolean) {
  const { CLAUDE_PID } = await $.process.hookEnv()
  if (!isWindows) return (await $.process.run(['cat', `/proc/${CLAUDE_PID}/cmdline`])).stdout.split('\0').slice(1, -1)
  const ask = `[Console]::OutputEncoding = [Text.Encoding]::UTF8; (Get-CimInstance Win32_Process -Filter 'ProcessId=${CLAUDE_PID}').CommandLine`
  return splitCommandLine((await $.process.run(['powershell.exe', '-NoProfile', '-Command', ask])).stdout.trim()).slice(1)
}

async function sameSettings($: EngineInterface, isWindows: boolean, effort?: string) {
  // Live, not from the transcript: that one misses a Shift+Tab until the next message.
  const { value: mode } = await $.state.get({ plugin: 'engine', key: 'mode' })
  const options = ['--model', await $.session.model()]
  if (effort) options.push('--effort', String(effort))
  if (mode) options.push('--permission-mode', mode === 'default' ? 'manual' : mode)
  return [...options, ...repeatedOptions(await startOptions($, isWindows))]
}

// "Login is slow" becomes "Login is slow fork 1", and a fork of that "Login is slow fork 1.1".
// Titles: the one given by hand or by this mod, then the one Claude made up.
export function forkName(titles: readonly (string | undefined)[], number: string) {
  const original = titles.map(title => title?.replace(/\s*\bfork \d+(\.\d+)*$/, '').trim()).find(Boolean)
  return original ? `${original} fork ${number}` : `fork ${number}`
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

type Start = { folder: string; number: string; name: string; options: readonly string[] }

async function openTerminator($: EngineInterface, where: Side, { folder, number, name, options }: Start) {
  const claude = `cd ${quote(folder)} && ALT_FORK=${number} command claude ${options.map(quote).join(' ')}`
  if (!(await $.env.get('TERMINATOR_UUID'))) return copyInstead($, 'Terminator', claude)
  // Interactive (-i), so the fork gets what ~/.zshrc or ~/.bashrc sets, like API keys.
  // The shell afterwards keeps the panel open when Claude ends or fails to start.
  const run = `exec "$SHELL" -ic ${quote(`${claude}; exec "$SHELL"`)}`
  return $.process.run(['remotinator', TERMINATOR[where], '-T', name, '-x', run])
}

async function openWindowsTerminal($: EngineInterface, where: Side, { folder, number, name, options }: Start) {
  // Only PowerShell 7 sets this, for all it starts. The fork gets the same PowerShell.
  const isNew = Boolean(await $.env.get('POWERSHELL_DISTRIBUTION_CHANNEL'))
  const args = options.map(option => quotePowerShell(option, !isNew)).join(' ')
  const claude = `Set-Location -LiteralPath ${quotePowerShell(folder)}; $env:ALT_FORK = '${number}'; claude ${args}`
  if (!(await $.env.get('WT_SESSION'))) return copyInstead($, 'Windows Terminal', claude)
  // Encoded, because Windows Terminal would cut the command at each ";". NoExit keeps the panel open afterwards.
  const bytes = new Uint8Array(Uint16Array.from(claude, (_, i) => claude.charCodeAt(i)).buffer)
  const shell = [isNew ? 'pwsh.exe' : 'powershell.exe', '-NoLogo', '-NoExit', '-EncodedCommand', bytes.toBase64()]
  return $.process.run(['wt.exe', '-w', '0', 'split-pane', WINDOWS_TERMINAL[where], '--title', name.replaceAll(';', '\\;'), ...shell])
}

async function copyInstead($: EngineInterface, terminal: string, command: string) {
  const copied = await $.ui.copy({ text: command })
  return copied.isCopied ? `Not in ${terminal}. Fork command copied: paste it into another terminal` : `Not in ${terminal}. Run: ${command}`
}

export async function fork($: EngineInterface, where: Side) {
  if ((await $.session.turns()) === 0) return 'Nothing to fork yet: send a message first'

  const isWindows = (await $.session.info()).platform === 'windows'
  const { effort, custom, ai } = await readTranscript($)
  const settings = await sameSettings($, isWindows, effort)
  const folder = await $.session.root()
  const number = await nextNumber($)
  const name = forkName([custom, ai], number)
  const start = { folder, number, name, options: ['--name', name, '--resume', await $.session.id(), '--fork-session', ...settings] }

  const split = isWindows ? await openWindowsTerminal($, where, start) : await openTerminator($, where, start)
  if (typeof split === 'string') return split
  const answer = (split.stdout + split.stderr).trim()
  return split.exitCode === 0 && !answer.includes('ERROR') ? `Opened ${name} ${where}` : `Fork failed: ${answer}`
}

// E and O match Terminator's own Ctrl+Shift+E and Ctrl+Shift+O, plus and minus Windows Terminal's Alt+Shift++ and Alt+Shift+-.
// "=" is the plus key without Shift on English keyboards.
const KEYS = { e: 'right', '+': 'right', '=': 'right', o: 'below', '-': 'below' } as const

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
  on('ui.key', { component: 'Prompt', key: ['e', '+', '=', 'o', '-'], meta: true }, ($, e) => {
    // Not awaited: a key hook has 50 ms, opening a panel takes longer.
    void fork($, KEYS[e.key as keyof typeof KEYS])
      .catch(error => `Fork failed: ${error}`)
      .then(message => $.ui.toast(message))
    return {}
  })
}
