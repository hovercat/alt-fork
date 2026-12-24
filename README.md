# alt-fork: open a copy of your Claude chat in a new panel

Claude is in the middle of your work, and you want to ask something else. Press **Alt+E**. A copy of your chat opens in a new panel, and you ask there:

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

This works on Linux, in the terminal app [Terminator](https://gnome-terminator.org/). Open Claude Code there and type this into the chat:

```
/plugin install alt-fork --marketplace hovercat/alt-fork
```

Answer `y`, then press Enter. Now it works in every project.

## Many forks open?

Each fork has a number, and your first message becomes its name: `fork 1: what is an index anyway?` You see it under the prompt. If you fork a fork, you get `fork 1.1`.

## Good to know

- **Both chats work on the same files.** Let only one of them change code at a time.
- **The fork has the same settings as your chat**, permissions included. If Claude may do everything without asking, the fork may too.
- **Alt+O used to switch fast mode.** Type `/fast` for that now.
- **Not in Terminator?** Alt+E copies a command instead. Paste it into any other terminal to open the fork there.
