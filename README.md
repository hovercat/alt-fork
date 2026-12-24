# alt-fork: Alt+E forks your Claude session into a new panel

You want to try another idea without messing up your chat. So you fork it: a copy that knows everything so far. Claude's `/fork` leaves you with two sessions in one terminal. **Alt+E** opens the copy in its own panel, right next to the first:

```text
+--------------------+--------------------+
| original           | fork 1             |
|                    |                    |
| > fix the login    | > fix the login    |
|   Done.            |   Done.            |
|                    |                    |
| > now the tests    | > try it without   |
|                    |   the library      |
+--------------------+--------------------+
```

| Key | Where the fork opens |
| --- | --- |
| **Alt+E** | on the right |
| **Alt+O** | below |

> [!IMPORTANT]
> This README is written by AI.

## Install

Works in [Terminator](https://gnome-terminator.org/), a Linux terminal that can split its window into panels. Paste this into Claude Code:

```
/plugin install alt-fork --marketplace hovercat/alt-fork
```

Answer `y`, then press Enter to install it for all your projects.

## Which fork is which?

Every fork has a number, shown in its panel title and at the prompt. After your first message, the line under the prompt also says what it is about: `fork 2: try it without the library`. A fork of fork 2 is `fork 2.1`.

## Good to know

- **Same settings.** The fork keeps the model, effort, permission mode and start options of your session. If permission checks are off, they are off in the fork too.
- **Same files.** Both sessions work in the same folder, so they can overwrite each other's changes.
- **The fork needs a first message.** An empty chat has nothing to fork.
- **In another terminal app**, Alt+E copies the fork command, and you paste it where you want it.
- **When you close Claude in the fork**, the panel stays open as a normal shell.

Alt+E and Alt+O match Terminator's own Ctrl+Shift+E and Ctrl+Shift+O. In Claude Code, Alt+O normally switches fast mode. Use `/fast` for that instead.
