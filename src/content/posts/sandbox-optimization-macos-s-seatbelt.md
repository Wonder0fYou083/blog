---
title: "Sandbox Optimization: MacOS's Seatbelt"
description: Optimized sandbox. One sandbox, using macos's seatbelt, for one session instead of one fresh docker container for each bash command.
date: 2026-12-5
draft: false
---

I recently released v0.5.0 of my swe-agent, and it feels like the most interesting release yet: this time, I added human-in-the-loop and optimized the sandbox.

Not much to say about the former: I wrote regular expressions and hard-coded rules from scratch to identify risky commands, then ask for approval first.

The latter was really interesting. I chose macOS’s native Seatbelt (sandbox-exec) over the docker setup I was using before. The difference is that docker desktop on macOS runs containers inside a Linux VM, where they share the VM’s kernel and use namespaces and cgroups for isolation and resource limits, while Seatbelt runs entirely on the host’s kernel, using a set of rules to constrain what the current process and its child processes can do. I wrote the seatbelt profile (SBPL, a subset of Scheme), env and argv functions entirely by hand. This gave me a deeper understanding of macOS. For example, programs can use Mach messages to request functionality from background services outside their sandbox. Access to those services also needs to be controlled, which is the reason I started my Seatbelt profile with deny-all by default. I also learned other things like how xcrun caches the resolved paths of developer tools such as git/g++. In v0.4.0, I added multi-turn conversations within a session, so now it’s one sandbox per session instead of one sandbox per command.

Testing showed that the optimized sandbox now completes the same task 3 times as fast as before, and runs a single command 11 times as fast.

github: <https://lnkd.in/gjRR7CbQ>
