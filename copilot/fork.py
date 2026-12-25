#!/usr/bin/env -S uv run --quiet --script
# /// script
# requires-python = ">=3.12"
# dependencies = ["github-copilot-sdk>=1.0.35"]
# ///
"""Alt+E or Alt+Plus and Alt+O or Alt+Minus in Copilot: fork the chat into a new Terminator panel, right or below."""

import asyncio
import json
import os
import pathlib
import re
import shlex
import subprocess
import sys

import forks

SHARED = pathlib.Path(os.environ["COPILOT_ALT"])  # see copilot_keys.py
SPLIT = {"below": "hsplit", "right": "vsplit"}  # Terminator names a split after the line it draws


def say(text):
    fresh = SHARED / "message.new"
    fresh.write_text(text)
    fresh.replace(SHARED / "message")


def same_settings(status):
    """Start options of this Copilot, without those that pick or start a chat, plus what was changed since."""
    kept, args = [], [a for a in (SHARED / "args").read_text().split("\0") if a]
    skip_value = {"-r", "--resume", "--session-id", "-n", "--name", "-i", "--interactive", "--connect", "--model", "--worktree"}
    i = 0
    while i < len(args):
        name = args[i].split("=")[0]
        if name in skip_value or name == "--continue":
            has_value = name != "--continue" and "=" not in args[i] and i + 1 < len(args) and not args[i + 1].startswith("-")
            i += 2 if has_value else 1
            continue
        if name not in ("--allow-all", "--yolo"):
            kept.append(args[i])
        i += 1
    if status.get("allow_all_enabled"):
        kept.append("--allow-all")
    if (status.get("model") or {}).get("id"):
        kept += ["--model", status["model"]["id"]]
    return kept


def title(chat):
    """The name of the open chat, which Copilot keeps in a YAML file next to it."""
    file = chat / "workspace.yaml"
    line = re.search(r"^name: (.+)$", file.read_text(), re.M) if file.exists() else None
    return line[1].strip("\"'").replace("''", "'") if line else ""


async def fork(status, where):
    if '"type":"user.message"' not in (pathlib.Path(status["transcript_path"]) / "events.jsonl").read_text():
        return "Nothing to fork yet: send a message first"
    parent, folder = status["session_id"], status["cwd"]
    number = forks.next_number(parent)
    name = forks.name(title(pathlib.Path(status["transcript_path"])), number)
    from copilot import CopilotClient
    from copilot.rpc import SessionsForkRequest

    # The installed Copilot has to do this, it owns the chats. It is newer than SDK 1.0.35 allows, but forking works.
    async def accept(self):
        self._negotiated_protocol_version = 3

    CopilotClient._verify_protocol_version = accept
    os.environ["COPILOT_CLI_PATH"] = os.environ["COPILOT_REAL"]
    async with CopilotClient(working_directory=folder) as copilot:
        new = (await copilot.rpc.sessions.fork(SessionsForkRequest(session_id=parent, name=name))).session_id
    forks.remember(new, number)
    command = f"cd {shlex.quote(folder)} && copilot --resume={new} {shlex.join(same_settings(status))}"
    if "TERMINATOR_UUID" not in os.environ:
        subprocess.run(["wl-copy"], input=command.encode(), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return "Not in Terminator. Fork command copied: paste it into another terminal"
    # Interactive (-i), so the fork gets what ~/.zshrc sets. The shell afterwards keeps the panel open.
    run = f'exec "$SHELL" -ic {shlex.quote(command + "; exec \"$SHELL\"")}'
    split = subprocess.run(["remotinator", SPLIT[where], "-T", name, "-x", run], capture_output=True, text=True)
    answer = (split.stdout + split.stderr).strip()
    return f"Opened {name} {where}" if split.returncode == 0 and "ERROR" not in answer else f"Fork failed: {answer}"


async def main():
    file = SHARED / "status.json"
    if not file.exists():
        return "Copilot is still starting"
    return await fork(json.loads(file.read_text()), sys.argv[1])


if __name__ == "__main__":
    try:
        say(asyncio.run(main()))
    except Exception as error:
        say(f"Fork failed: {error!r}"[:150])
        raise
