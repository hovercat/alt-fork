# alt-fork: open a copy of your Claude or Copilot chat in a new panel

[![tests](https://github.com/hovercat/alt-fork/actions/workflows/test.yml/badge.svg)](https://github.com/hovercat/alt-fork/actions/workflows/test.yml) [![safety](https://github.com/hovercat/alt-fork/actions/workflows/safety.yml/badge.svg)](https://github.com/hovercat/alt-fork/actions/workflows/safety.yml) [![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/hovercat/alt-fork/badge)](https://scorecard.dev/viewer/?uri=github.com/hovercat/alt-fork)

Your AI is in the middle of your work, and you want to ask something else. Press **Alt+E**. A copy of your chat opens in a new panel, and you ask there:

```text
user@laptop:~/shop$ claude

> why is the login slow?

  It loads every user from the database.
  An index on the email column fixes it.

> _   -._.- here the user presses alt+e -._.-

+- original ---------+- fork 1 -----------+
|                    |                    |
| > ok, add it       | > what is an index |
|                    |   anyway?          |
|   Added. The login |                    |
|   is fast now.     |   Like the index   |
|                    |   of a book: ...   |
| > _                | > _                |
+--------------------+--------------------+
```

The fork knows everything you talked about so far. What you ask there never shows up in your original chat.

**Alt+E** or **Alt+Plus** opens the fork on the right, **Alt+O** or **Alt+Minus** opens it below.

> [!IMPORTANT]
> **Code and documentation are written by AI.** They were made with lots of care, using Claude Opus 5.6 and [reply-alt](https://github.com/hovercat/reply-alt).

## Install

This works in two terminal apps:

- on Linux in [Terminator](https://gnome-terminator.org/)
- on Windows in [Windows Terminal](https://aka.ms/terminal), with PowerShell. Only for Claude Code, not for Copilot.

### Claude Code

Open Claude Code in one of them and type this into the chat:

```
/plugin install alt-fork --marketplace hovercat/alt-fork
```

Answer `y`, then press Enter. Now it works in every project.

### GitHub Copilot CLI (Linux)

Run this in your terminal:

```
copilot plugin marketplace add hovercat/alt-fork
copilot plugin install alt-fork@alt-fork
python3 ~/.copilot/installed-plugins/alt-fork/alt-fork/copilot/copilot_keys.py install
```

Copilot's keys can't be changed. So the last line puts a small program in front of `copilot` that catches these keys and passes everything else on. It also sets Copilot's status line, which shows what the key did. You need [uv](https://docs.astral.sh/uv/).

## Many forks open?

Each fork is named after the original chat, plus a number: `Login is slow fork 1`. If you fork a fork, you get `Login is slow fork 1.1`.

Under the prompt you see the number and your first message: `fork 1: what is an index anyway?` In Copilot you see only the number.

## Good to know

- **Both chats work on the same files.** Let only one of them change code at a time.
- **The fork has the same settings as your chat**, permissions included. If your AI may do everything without asking, the fork may too.
- **On Windows, Alt+Shift+Plus and Alt+Shift+Minus belong to Windows Terminal.** They open an empty panel, not a fork.
- **In Claude Code, Alt+O used to switch fast mode.** Type `/fast` for that now.
- **In another terminal?** Alt+E copies a command instead. Paste it into a new panel or window to open the fork there.

## Is it safe?

- **It reads** your chat's name and settings, and how Claude or Copilot was started.
- **It sends** nothing anywhere by itself. The fork is a normal chat with Claude or Copilot.
- **It starts** one new panel with your chat in it, with the same permissions as the original. In another terminal it copies the command for that into your clipboard instead.

On every change, GitHub runs the tests, looks for passwords and keys in all commits, and checks the code for known kinds of security holes. The badges at the top show the result. The [OpenSSF Scorecard](https://scorecard.dev) is an outside check: it rates from 0 to 10 how carefully a project is run. None of this is a guarantee, so feel free to read the code. Found a hole? See [SECURITY.md](SECURITY.md).

## License

[CC BY 4.0](LICENSE): use, change and share it, also commercially, as long as you credit hovercat.
