---
title: Your matrix multiply is slow because of the cache
description: Three nested loops do the same arithmetic in any order. The order you pick decides how often you wait for memory.
date: 2026-11-21
tags: [performance, c, hardware]
---

> [!NOTE]
> Sample post. It shows a longer technical write-up: C, math, a table, a diagram and a footnote.

Every matrix multiply you have ever written probably looks like this:

```c title="matmul.c"
void matmul(int n, const double *A, const double *B, double *C) {
    for (int i = 0; i < n; i++)
        for (int j = 0; j < n; j++) {
            double sum = 0.0;
            for (int k = 0; k < n; k++)
                sum += A[i*n + k] * B[k*n + j];
            C[i*n + j] = sum;
        }
}
```

It is correct, and for large $n$ it spends most of its time doing nothing. The arithmetic is fixed: $2n^3$ floating point operations, one multiply and one add per innermost iteration. What changes from one version to the next is how many of those iterations stall waiting for a cache line.

## The cost model

A cache line on a modern x86 or ARM core is 64 bytes, which holds 8 `double`s. When the inner loop walks memory with **stride 1**, it touches a new line every 8 iterations: a miss rate of $1/8 = 0.125$ per iteration. When it walks with **stride $n$**, every access lands on a different line, and once $n$ is large enough that those lines don't survive until the next pass, every access misses.

So the question for each array is simply: what is its stride in the innermost loop?

In the `ijk` version above, the inner loop runs over `k`:

- `A[i*n + k]` moves along a row: stride 1
- `B[k*n + j]` moves down a column: stride $n$
- `C[i*n + j]` doesn't move at all

That is $0.125 + 1 + 0 = 1.125$ misses per iteration, and almost all of it comes from `B`.

## Six orders, three behaviours

There are six ways to order `i`, `j` and `k`. They fall into three groups:

| Loop order | Inner loop over | A misses | B misses | C misses | Total per iteration |
| :-- | :-: | --: | --: | --: | --: |
| `ijk`, `jik` | `k` | 0.125 | 1.0 | 0 | **1.125** |
| `kij`, `ikj` | `j` | 0 | 0.125 | 0.125 | **0.25** |
| `jki`, `kji` | `i` | 1.0 | 0 | 1.0 | **2.0** |

Swapping two loops, with no other change, cuts the misses by a factor of 4.5. The `ikj` order streams across rows of both `B` and `C`:

```c title="matmul_ikj.c"
void matmul_ikj(int n, const double *A, const double *B, double *C) {
    for (int i = 0; i < n * n; i++) C[i] = 0.0;
    for (int i = 0; i < n; i++)
        for (int k = 0; k < n; k++) {
            double a = A[i*n + k];          // held in a register
            for (int j = 0; j < n; j++)
                C[i*n + j] += a * B[k*n + j]; // both stride 1
        }
}
```

As a bonus, the inner loop is now a textbook `axpy`, which compilers vectorize readily.

## Blocking: reuse what you already paid for

Reordering fixes the stride, but it still streams all of `B` through the cache once for every row of `A`. For a 4096 × 4096 matrix, `B` alone is 128 MiB, far larger than any cache, so each pass evicts the previous one.

Blocking (also called tiling) splits each matrix into $b \times b$ tiles small enough that one tile of each of `A`, `B` and `C` fits in cache at the same time, and finishes all the work on those tiles before moving on:

<figure class="diagram">
<svg viewBox="0 0 640 220" role="img" aria-labelledby="tiles-title">
<title id="tiles-title">C tile (i,j) accumulates the product of A's row of tiles and B's column of tiles</title>
<g transform="translate(10,30)">
<rect class="cell" x="0" y="0" width="160" height="160"/>
<rect class="cool" x="0" y="40" width="40" height="40"/><rect class="cell" x="40" y="40" width="40" height="40" style="fill-opacity:.35"/><rect class="cell" x="80" y="40" width="40" height="40" style="fill-opacity:.35"/><rect class="cell" x="120" y="40" width="40" height="40" style="fill-opacity:.35"/>
<text class="ink" x="80" y="185" text-anchor="middle" font-size="15">A</text>
</g>
<text class="dim" x="196" y="115" text-anchor="middle" font-size="22">×</text>
<g transform="translate(230,30)">
<rect class="cell" x="0" y="0" width="160" height="160"/>
<rect class="warm" x="80" y="0" width="40" height="40"/><rect class="cell" x="80" y="40" width="40" height="40" style="fill-opacity:.35"/><rect class="cell" x="80" y="80" width="40" height="40" style="fill-opacity:.35"/><rect class="cell" x="80" y="120" width="40" height="40" style="fill-opacity:.35"/>
<text class="ink" x="80" y="185" text-anchor="middle" font-size="15">B</text>
</g>
<text class="dim" x="416" y="115" text-anchor="middle" font-size="22">→</text>
<g transform="translate(450,30)">
<rect class="cell" x="0" y="0" width="160" height="160"/>
<rect class="hot" x="80" y="40" width="40" height="40"/>
<text class="ink" x="80" y="185" text-anchor="middle" font-size="15">C</text>
</g>
<text class="dim" x="320" y="16" text-anchor="middle" font-size="13">C[I][J] += A[I][K] · B[K][J]  for each K</text>
</svg>
<figcaption>One tile of C is built from a row of tiles of A and a column of tiles of B, one pair at a time.</figcaption>
</figure>

```c title="matmul_blocked.c"
#define MIN(a, b) ((a) < (b) ? (a) : (b))

void matmul_blocked(int n, int bs, const double *A, const double *B, double *C) {
    for (int i = 0; i < n * n; i++) C[i] = 0.0;
    for (int ii = 0; ii < n; ii += bs)
        for (int kk = 0; kk < n; kk += bs)
            for (int jj = 0; jj < n; jj += bs)
                // the ikj kernel, restricted to one tile of each matrix
                for (int i = ii; i < MIN(ii + bs, n); i++)
                    for (int k = kk; k < MIN(kk + bs, n); k++) {
                        double a = A[i*n + k];
                        for (int j = jj; j < MIN(jj + bs, n); j++)
                            C[i*n + j] += a * B[k*n + j];
                    }
}
```

### Picking the block size

Three tiles of $b^2$ doubles must fit in the cache you are targeting, with some room to spare:

$$
3 \cdot b^2 \cdot 8\ \text{bytes} \le \text{cache size}
\quad\Longrightarrow\quad
b \le \sqrt{\frac{\text{cache size}}{24}}
$$

For a 32 KiB L1 data cache that gives $b \le 36$; for a 1 MiB L2, $b \le 209$. Powers of two near those bounds (32, 128) are a reasonable start, but measure: set associativity means some sizes conflict badly.

> [!TIP]
> Real BLAS libraries block for every level of the hierarchy at once (registers, L1, L2, L3) and pack tiles into contiguous buffers first. That is a story for another post.

## Arithmetic intensity

The reason blocking works is easiest to see as a ratio. For one tile triple we load $3b^2$ doubles and perform $2b^3$ flops, so the arithmetic intensity is

$$
I = \frac{2b^3}{3b^2 \cdot 8} = \frac{b}{12}\ \text{flops per byte}.
$$

The naive kernel's intensity is a constant that does not grow with anything. The blocked kernel's grows linearly with $b$, which is exactly what lets it climb out from under the memory bandwidth roof.[^roofline]

## Try it

Write a small `bench.c` whose `main` fills two random matrices and times each version, then compile with optimisation and native instructions and run it at a few sizes:

```bash
gcc -O3 -march=native -o matmul matmul.c matmul_ikj.c matmul_blocked.c bench.c && for n in 512 1024 2048; do ./matmul --n "$n" --block 64 --repeat 5; done
```

What to expect, in shape rather than numbers:

1. `ijk` is fine while the matrices fit in cache and falls off a cliff once they don't
2. `ikj` is several times faster at large $n$, with no extra code
3. Blocking adds a further gain that grows with $n$
   - smaller if your compiler already interchanged the loops for you
   - larger once you also vectorise the inner kernel

---

The general lesson outlives matrix multiply: **count the strides in your innermost loop**. It is the cheapest performance analysis there is.

[^roofline]: Williams, Waterman and Patterson, *Roofline: An Insightful Visual Performance Model for Multicore Architectures*, Communications of the ACM, 2009.
