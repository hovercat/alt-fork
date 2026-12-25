// Asks the real PowerShells of a Windows PC whether our quoting arrives unchanged. Run: node hooks/powershell.check.mjs
import { spawnSync } from 'node:child_process'
import { quotePowerShell, splitCommandLine } from './register.ts'

const args = ['--name', "Uli's “login” ‘fix’; $env:PATH `n fork 1", '--settings', '{"a": "b c", "d": "\\\\"}', '--add-dir', 'C:\\my files\\', 'C:\\x\\', 'ä€…']
// Prints its own arguments, or the command line it was started with, as this mod asks for it.
const print = 'process.stdout.write(Buffer.from(JSON.stringify(process.argv.slice(1))).toString("base64"))'
const printLine = `process.stdout.write(Buffer.from(require("child_process").execFileSync("powershell.exe", ["-NoProfile", "-Command", "[Console]::OutputEncoding = [Text.Encoding]::UTF8; (Get-CimInstance Win32_Process -Filter 'ProcessId=" + process.pid + "').CommandLine"])).toString("base64"))`

let failed = false
for (const [shell, isOld] of [['powershell.exe', true], ['pwsh.exe', false]]) {
	const run = script => {
		const command = `& ${['node', '-e', script, '--', ...args].map(a => quotePowerShell(a, isOld)).join(' ')}`
		const done = spawnSync(shell, ['-NoProfile', '-EncodedCommand', Buffer.from(command, 'utf16le').toString('base64')], { encoding: 'utf8' })
		return Buffer.from(done.stdout, 'base64').toString() || done.stderr
	}
	const check = (what, got) => {
		const isOk = got === JSON.stringify(args)
		failed ||= !isOk
		console.log(isOk ? 'ok:' : 'FAILED:', shell, what, isOk ? '' : `\n  want ${JSON.stringify(args)}\n  got  ${got}`)
	}
	check('passes arguments on', run(print))
	check('command line is read back', JSON.stringify(splitCommandLine(run(printLine).trim()).slice(-args.length)))
}
process.exit(failed ? 1 : 0)
