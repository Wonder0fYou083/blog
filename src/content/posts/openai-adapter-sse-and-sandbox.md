---
title: "OpenAI Adapter, SSE, Sandbox."
description: More models available; GUI; Keep the agent under control; Evaluations
date: 2026-11-13
draft: false
---

I've added an OpenAI adapter, streaming that records model's each steps TTFT in ns, a docker container for each bash command run by the agent, and a small evaluation harness to swe-agent.

Each Bash command now runs in a fresh Docker container with network disabled, CPU/memory/process limits, and only the target repository mounted. On timeout, the runner removes the container to stop the command and its child processes.

For evaluation, I added 10 small, synthetic Python tasks covering bug fixes, edge cases, README-defined features, and changes across multiple files. The first recorded run with Claude Haiku 5.5 passed all 10. This is an initial check that the workflow works end to end; the tasks are small, and each was run once.

I also added an interactive terminal start screen—with a black hole animation for fun.

Code and evaluation results: <https://lnkd.in/gjRR7CbQ>
