---
title: "Building my own SWE agent"
description: What I learned building a coding agent from scratch, using Claude Code's design as a reference.
date: 2026-11-10
draft: false
---

Over the past few weeks, I built a terminal-based coding agent from scratch. It runs on Haiku 5.5 through Anthropic’s API.

I started this project because I wanted to understand what happens between model calls in a coding agent. I wrote the Bash tool, the HTTP client, and the JSONL logger myself. One detail I had to get right was timeouts. Killing the shell alone can leave child processes running, so the Bash tool terminates the whole process group when a command times out.

The terminal prints each step as it completes, along with the total API cost so far. The JSONL log records each command, its output, token usage, and per-step API cost. Each session’s log is saved to ~/.swe-agent/runs/<session_id>.jsonl so I can analyze costs and see where there’s room to optimize.

In the recording below, I ask swe-agent to explain the codebase and look for bugs in my C++ red-black tree implementation. It reads through the implementation, explains how the code is organized, and points out potential issues I can investigate.

I also ran a separate end-to-end test on a small Python repo. Given only “make the tests pass,” the agent diagnosed an even-length median bug, patched it, and reran pytest. The result went from 1 failed to 5 passed in four model calls, 5.4 seconds, and about $0.00074 in API costs.

The code is open source, and the Python demo includes the patch and raw trace.
It’s just the beginning. Next up are more tools, sandboxing, improvements to the agent harness, and better caching to reduce token costs. PRs are welcome.

GitHub — <https://lnkd.in/gjRR7CbQ>
