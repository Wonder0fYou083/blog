---
title: "Agent Memory and File Tools"
description: swe-agent now remembers things across sessions in plain Markdown files, and changes files with its own write and edit tools.
date: 2026-12-21
draft: false
---

I just released v0.6.0 of my swe-agent. This time I gave it memory, and two new tools next to bash: write and edit.

Memory follows Claude Code’s design: it’s just Markdown files, no database, no embeddings. There are two kinds. The first is AGENTS.md, which I write myself. ~/.swe-agent/AGENTS.md applies to every session, and every AGENTS.md from the start folder up is loaded too, so each project can have its own rules. The second kind is what the agent writes itself. Each git repo gets its own memory folder, shared by its subfolders and worktrees, so projects don’t leak into each other. The agent saves one fact per file and adds a line for it to an index, MEMORY.md. Only the index goes into the system prompt (its first 200 lines or 25,000 bytes), and the agent reads a memory file with cat when it actually needs one.

The file tools were the more interesting part. bash runs inside the Seatbelt sandbox, but write and edit run in swe-agent’s own process, outside of it, so the kernel no longer checks their paths. The tools have to do it themselves: only the repo and the memory folder are writable, and the files Seatbelt hides, like the API key file, stay off limits. A memory write never asks. A repo write shows its diff and asks first, just like Claude Code does.

Some holes showed up along the way. A sandboxed command could run `ln -s ~/.swe-agent/env AGENTS.md`, and the harness, which isn’t sandboxed, would then read my API key straight into the prompt. So every memory file is resolved first and refused if it lands on the deny list. Then I learned that macOS’s file system ignores case by default, so ~/.SWE-AGENT/ENV is the same file, and it got past the first version of that check. Now paths are compared the way the disk compares them. There’s also a TOCTOU race: a symlink can appear between checking a path and writing to it, and on the host the user might take minutes to read a diff before saying yes. So the tools refuse symlinks, open files with O_NOFOLLOW, and check the folder again right before writing.

The test suite is now 574 tests. Next up: MCP and Skills.

github: <https://lnkd.in/gjRR7CbQ>
