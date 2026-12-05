---
title: 'fork, exec, wait: the three syscalls behind every shell'
description: A working shell fits in about forty lines of C. Writing one is the fastest way to understand what your terminal does when you press enter.
date: 2026-11-08
tags: [c, unix, os]
---

> [!NOTE]
> Sample post. It shows a shorter tutorial: C, a shell session, Python, nested lists and a footnote.

When you type `ls -l` and press enter, your shell does three things, and each is one system call:

1. **`fork()`** makes a copy of the shell process
2. **`exec()`** replaces that copy's program with `/bin/ls`
3. **`wait()`** pauses the original shell until the copy exits

Everything else (pipes, redirection, job control) is built on top of those three.

## Watch it happen

On Linux, `strace` shows the calls as they happen. Follow children with `-f` and keep only process-related calls:

```console
$ strace -f -e trace=process bash -c 'ls > /dev/null; echo done'
execve("/usr/bin/bash", ["bash", "-c", "ls > /dev/null; echo done"], ...) = 0
clone(child_stack=NULL, flags=CLONE_CHILD_CLEARTID|CLONE_CHILD_SETTID|SIGCHLD, ...) = 4242
[pid  4242] execve("/usr/bin/ls", ["ls"], ...) = 0
[pid  4242] exit_group(0)                = ?
[pid  4242] +++ exited with 0 +++
wait4(-1, [{WIFEXITED(s) && WEXITSTATUS(s) == 0}], 0, NULL) = 4242
done
exit_group(0)                           = ?
```

`fork()` appears as `clone()`, because glibc implements it that way, and `wait()` as `wait4()`. The shape is the same.

## A shell in forty lines

```c title="tsh.c"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

#define MAX_ARGS 64

int main(void) {
    char line[1024];
    for (;;) {
        printf("tsh$ ");
        fflush(stdout);
        if (!fgets(line, sizeof line, stdin)) break;      // ctrl-d

        char *argv[MAX_ARGS];
        int argc = 0;
        for (char *tok = strtok(line, " \t\n"); tok && argc < MAX_ARGS - 1; tok = strtok(NULL, " \t\n"))
            argv[argc++] = tok;
        argv[argc] = NULL;
        if (argc == 0) continue;

        if (strcmp(argv[0], "cd") == 0) {                 // must run in the shell itself
            if (chdir(argc > 1 ? argv[1] : getenv("HOME")) != 0) perror("cd");
            continue;
        }
        if (strcmp(argv[0], "exit") == 0) break;

        pid_t pid = fork();
        if (pid < 0) { perror("fork"); continue; }
        if (pid == 0) {                                    // child
            execvp(argv[0], argv);
            perror(argv[0]);                               // only reached if exec failed
            _exit(127);
        }
        int status;                                        // parent
        waitpid(pid, &status, 0);
        if (WIFEXITED(status) && WEXITSTATUS(status) != 0)
            printf("[exit %d]\n", WEXITSTATUS(status));
    }
    return 0;
}
```

```bash
cc -Wall -o tsh tsh.c && ./tsh
```

### Why `cd` is special

`cd` changes the *current process's* working directory. If the shell forked first, the child would change directory and exit, and the shell would be exactly where it started. So `cd` has to be a **builtin**: code the shell runs itself, without forking. The same is true of anything that changes the shell's own state:

- `cd`, `pushd`, `popd`: working directory
- `export`, `unset`: the environment children inherit
- `exit`: obviously
- `source` / `.`: runs a script *inside* the current shell
  - which is why `source venv/bin/activate` works and `./venv/bin/activate` does nothing useful

### Why `_exit` in the child

If `execvp` fails, the child is still a copy of the shell, including its `stdio` buffers. Calling `exit()` would flush those buffers a second time and could print the parent's pending output twice. `_exit()` leaves immediately.[^exit]

> [!WARNING]
> Forget the `waitpid` and every finished child stays in the process table as a **zombie** until the parent exits. They show up as `<defunct>` in `ps`.

## The same thing in Python

The `os` module exposes the same calls, which makes it a handy place to experiment:

```python title="tsh.py"
import os, shlex

while True:
    try:
        argv = shlex.split(input("tsh$ "))
    except EOFError:
        break
    if not argv:
        continue
    pid = os.fork()
    if pid == 0:
        try:
            os.execvp(argv[0], argv)
        except FileNotFoundError:
            print(f"{argv[0]}: command not found")
            os._exit(127)
    _, status = os.waitpid(pid, 0)
```

## Where to go from here

Add one feature at a time and each one teaches a new call:

| Feature | Syntax | You'll need |
| :-- | :-- | :-- |
| Output redirection | `ls > out.txt` | `open`, `dup2` |
| Pipes | `ls \| wc -l` | `pipe`, `dup2`, two forks |
| Background jobs | `sleep 10 &` | skip the `wait`, reap with `SIGCHLD` |
| Ctrl-C that kills the child, not the shell | | `sigaction`, process groups, `tcsetpgrp` |

By the time you've done the last row you have read most of what the kernel offers for process control, and every terminal you open will make a little more sense.

[^exit]: `exit()` runs `atexit` handlers and flushes `stdio`; `_exit()` is the raw system call and does neither. In a forked child that is about to die, you almost always want the raw one.
