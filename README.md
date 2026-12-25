# alt-fork: open a copy of your Claude or Copilot chat in a new panel

[![tests](https://github.com/hovercat/alt-fork/actions/workflows/test.yml/badge.svg)](https://github.com/hovercat/alt-fork/actions/workflows/test.yml)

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

**Alt+E** opens the fork on the right, **Alt+O** opens it below.

> [!IMPORTANT]
> **This README is written by AI.**

## Install

This works on Linux, in the terminal app [Terminator](https://gnome-terminator.org/).

### Claude Code

Open Claude Code in Terminator and type this into the chat:

```
/plugin install alt-fork --marketplace hovercat/alt-fork
```

Answer `y`, then press Enter. Now it works in every project.

### GitHub Copilot CLI

Run this in your terminal:

```
copilot plugin marketplace add hovercat/alt-fork
copilot plugin install alt-fork@alt-fork
python3 ~/.copilot/installed-plugins/alt-fork/alt-fork/copilot/copilot_keys.py install
```

Copilot's keys can't be changed. So the last line puts a small program in front of `copilot` that catches Alt+E and Alt+O and passes everything else on. It also sets Copilot's status line, which shows what the key did. You need [uv](https://docs.astral.sh/uv/).

## Many forks open?

Each fork is named after the original chat, plus a number: `Login is slow fork 1`. If you fork a fork, you get `Login is slow fork 1.1`.

Under the prompt you see the number and your first message: `fork 1: what is an index anyway?` In Copilot you see only the number.

## Good to know

- **Both chats work on the same files.** Let only one of them change code at a time.
- **The fork has the same settings as your chat**, permissions included. If your AI may do everything without asking, the fork may too.
- **In Claude Code, Alt+O used to switch fast mode.** Type `/fast` for that now.
- **Not in Terminator?** Alt+E copies a command instead. Paste it into any other terminal to open the fork there.

## License

[CC BY 4.0](LICENSE): use, change and share it, also commercially, as long as you credit hovercat.
