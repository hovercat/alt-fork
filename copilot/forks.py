"""The number of each fork, and the part of the status line that shows it."""
import json
import pathlib
import re

FORKS = pathlib.Path.home() / ".local/state/copilot-alt/forks.json"


def known_forks():
    return json.loads(FORKS.read_text()) if FORKS.exists() else {}


def next_number(parent):
    """1, 2, 3 for forks of the original; 2.1, 2.2 for forks of fork 2."""
    known = known_forks()
    count = known.setdefault("children", {})[parent] = known.get("children", {}).get(parent, 0) + 1
    save(known)
    above = known.get("number", {}).get(parent)
    return f"{above}.{count}" if above else str(count)


def name(title, number):
    """"Login is slow" becomes "Login is slow fork 1", and a fork of that "Login is slow fork 1.1"."""
    original = re.sub(r"\s*\bfork \d+(\.\d+)*$", "", title).strip()
    if len(original) > 50:  # Copilot names some chats after their whole first message
        original = original[:49] + "…"
    return f"{original} fork {number}".strip()


def remember(session, number):
    known = known_forks()
    known.setdefault("number", {})[session] = number
    save(known)


def save(known):
    FORKS.parent.mkdir(parents=True, exist_ok=True)
    FORKS.write_text(json.dumps(known, indent=1))


def text(status):
    number = known_forks().get("number", {}).get(status.get("session_id"))
    return f"fork {number}" if number else ""
