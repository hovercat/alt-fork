import type { EngineInterface, Register } from 'claude-code'

// Terminator names a split after the line it draws: "horizontal" puts the new panel below.
const SPLIT = { below: 'hsplit', right: 'vsplit' } as const

const quote = (text: string) => `'${text.replaceAll("'", `'\\''`)}'`

export async function fork($: EngineInterface, where: keyof typeof SPLIT) {
  if ((await $.session.turns()) === 0) return 'Nothing to fork yet: send a message first'

  const folder = await $.session.root()
  const claude = `cd ${quote(folder)} && claude --resume ${await $.session.id()} --fork-session`
  if (!(await $.env.get('TERMINATOR_UUID'))) {
    const copied = await $.ui.copy({ text: claude })
    return copied.isCopied ? 'Not in Terminator. Fork command copied: paste it into another terminal' : `Not in Terminator. Run: ${claude}`
  }

  // The shell afterwards keeps the panel open when Claude ends or fails to start.
  const split = await $.process.run(['remotinator', SPLIT[where], '-T', 'fork', '-x', `${claude}; exec "$SHELL"`])
  const answer = (split.stdout + split.stderr).trim()
  return split.exitCode === 0 && !answer.includes('ERROR') ? `Forked: new panel ${where}` : `Fork failed: ${answer}`
}

// The letters match Terminator's own Ctrl+Shift+E and Ctrl+Shift+O.
const KEYS = { e: 'right', o: 'below' } as const

export const register: Register = on => {
  on('ui.key', { component: 'Prompt', key: ['e', 'o'], meta: true }, ($, e) => {
    // Not awaited: a key hook has 50 ms, opening a panel takes longer.
    void fork($, KEYS[e.key as keyof typeof KEYS])
      .catch(error => `Fork failed: ${error}`)
      .then(message => $.ui.toast(message))
    return {}
  })
}
