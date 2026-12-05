![Brutal Code Review — Ubuligan, by Javid Salimov](docs/assets/banner.jpeg)

# brutal-code-review

Brutally honest, zero-fluff code review skill for AI coding agents.

Point it at your uncommitted work, your branch, a GitHub pull request or a pasted PR/MR diff.
It writes `brutal-review.md`: every finding anchored to a real diff line, citing a named rule,
saying what breaks and the smallest fix — and a merge verdict at the top:

> **Verdict: REQUEST CHANGES** — worst finding: major

| Verdict | When |
|-|-|
| `BLOCK — do not merge` | at least one blocker (exploitable security hole, data loss, crash on a main path) |
| `REQUEST CHANGES` | at least one major finding |
| `APPROVE AFTER FIXES` | only minor findings |
| `APPROVE` | nothing worth blocking on (nits only, or nothing) |

Brutal means **honest, not noisy**: no praise, no hedging, no invented findings, no attacks
on the author. Low-confidence guesses are dropped and nits are capped at three. The skill only
writes a report — it never edits code, posts, commits or pushes.

Works with any agent that reads [Agent Skills](https://agentskills.io/specification)
(`SKILL.md`): Claude Code, Codex, Cursor, GitHub Copilot, Gemini CLI, Windsurf, and more.
Needs **Node.js >= 18** and **git**; `gh` only for reviewing a PR by number. No npm dependencies.

## Install

```bash
npx skills add ubuligan-skills/brutal-code-review
```

Useful flags of the [skills CLI](https://skills.sh): `-g` installs for all your projects,
`-a claude-code` (or `-a codex`, `-a cursor`, …) picks the agent, `-y` skips prompts.

Add the outputs to your repository's `.gitignore`:

```gitignore
.brutal-review/
brutal-review.md
```

## Use

| You want to review | Claude Code | Any agent |
|-|-|-|
| uncommitted work (or, on a clean tree, your branch vs `main`) | `/brutal-code-review` | "brutal review my changes" |
| only staged changes | `/brutal-code-review --staged` | "brutal review what I staged" |
| your branch against a base | `/brutal-code-review --base develop` | "brutal review this branch against develop" |
| a GitHub pull request | `/brutal-code-review 42` | "brutal review PR 42" |
| a saved or pasted diff | `/brutal-code-review pr-42.diff` | paste the diff, "brutal review this" |

Then open `brutal-review.md`. Each comment says where to click in GitHub/GitLab and is
ready to paste, including `suggestion` blocks.

## Example

A branch adds three invoice endpoints ([the diff](docs/example/input.diff)). The agent answers
in chat:

```text
Verdict: BLOCK — do not merge  (blocker 2 · major 1 · minor 0 · suggestion 0, dropped 0)
Source:  branch feature/invoice-export vs main — 1 file reviewed, 0 skipped
Worst:
  1. src/routes/invoices.ts:13 — GEN-013 — Any signed-in user can read any invoice by id
  2. src/routes/invoices.ts:18 — GEN-010 — SQL injection through the search query
  3. src/routes/invoices.ts:23 — TS-005  — Email is sent fire-and-forget; failures vanish
Report:  brutal-review.md
```

and writes the report, one copy-paste comment per finding:

````markdown
#### 2. [blocker] GEN-010 — SQL injection through the search query · line 18

**Where to paste**: GitHub — in **Files changed**, hover line 18 and click **+**.

**[blocker] GEN-010 — SQL injection through the search query**

`req.query.q` is pasted into raw SQL, so `?q=' OR 1=1 --` returns every customer's invoices
and worse payloads can modify data. The query also drops the owner filter that `/invoices`
has. Use the tagged `$queryRaw` so values become parameters, and scope by owner.

```suggestion
  const rows = await db.$queryRaw`SELECT * FROM invoices WHERE owner_id = ${req.user.id} AND number LIKE ${`%${req.query.q}%`}`;
```
````

Full report: [docs/example/brutal-review.md](docs/example/brutal-review.md).

Full guide in Azerbaijani: [docs/skill-guide.az.md](docs/skill-guide.az.md).

## How it works

The agent does the judgement; a small dependency-free Node.js helper in the skill does
everything that must be exact:

1. **collect** — builds the diff from git (or `gh pr diff`) in-process, so it is always
   UTF-8 (PowerShell's `>` would write UTF-16).
2. **parse** — skips lockfiles, generated and whitespace-only files, tags risk (auth,
   injection, html, secrets, crypto, removed guards…), orders files riskiest first, writes
   numbered patch batches and a one-line-per-rule index for the detected languages and
   framework versions.
3. **context** — when the repository is on disk: structure, files to read first, tests of
   the changed files, and whether the checkout holds the new or old version.
4. **validate** — rejects unknown rules, rules for the wrong language or framework version,
   and line numbers outside the diff; drops low-confidence findings and extra nits;
   computes the verdict.
5. **render** — writes the Markdown report.

## Rules

~150 rules in packs, each with severity, what to look for, what is *not* a finding, why and fix:

| Pack | Covers | Languages |
|-|-|-|
| `guard` | access control, injection, secrets, unsafe input | all |
| `core` | code smells, refactorings, design patterns, anti-patterns | all, C#, Go, Java, JS, TS |
| `csharp` | C# idioms and code smells | C# |
| `golang` | idiomatic Go | Go |
| `js-core` | JavaScript and React patterns | JS, TS, React |
| `react-core` | structure, state, security | JS, TS, React |
| `react-state` | state and effects without `useEffect` misuse | React |
| `angular` | reactivity, change detection, HTTP, security, templates (version-gated) | Angular |

Turn packs off, add your team's own pack, or change a rule's severity with a
`review.config.json` in your repository:

```json
{
  "packs": {
    "js-core": { "enabled": false },
    "acme": { "title": "ACME guidelines", "dir": "review-rules/acme" }
  },
  "rules": { "GEN-006": { "status": "retired" }, "CS-004": { "severity": "blocker" } }
}
```

Full reference: [skills/brutal-code-review/rules/README.md](skills/brutal-code-review/rules/README.md).

## Repository layout

```text
skills/brutal-code-review/
  SKILL.md          the instructions the agent follows
  bin/review.mjs    helper: collect, parse, rule, lines, validate, render, rules
  bin/context.mjs   helper: project context for a parsed diff
  lib/              helper modules (no dependencies)
  rules/            config.json, packs/<pack>/<language>.md, README.md
docs/               banner, pipeline diagram, guide (az) and an example review
test/               node:test suite
```

## Develop

```bash
npm test          # Node.js >= 22 for the test runner
```

Try the skill locally without publishing: `npx skills add . --list`.

## License

[MIT](LICENSE)
