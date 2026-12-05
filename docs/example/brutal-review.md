# Brutal Code Review — feat: invoice detail, search and email

> **Verdict: BLOCK — do not merge** — worst finding: blocker

| | |
|-|-|
| Source | branch feature/invoice-export vs main (`.brutal-review/input.diff`) |
| Platform | GitHub |
| Reviewed at | 2026-12-05T09:07:52.035Z |

## Summary

- Files reviewed: 1 · skipped: 0
- Findings: blocker 2 · major 1 · minor 0 · suggestion 0

## Findings

### `src/routes/invoices.ts`

#### 1. [blocker] GEN-013 — Any signed-in user can read any invoice by id · line 13

**Where to paste**: GitHub — in **Files changed**, hover line 13 and click **+**.

**Comment** (copy everything inside the box):

````markdown
**[blocker] GEN-013 — Any signed-in user can read any invoice by id**

The invoice is loaded by `req.params.id` alone; changing the id in the URL exposes other customers' invoices. `/invoices` filters by `ownerId` — do the same here and return 404 when nothing matches. Same hole on line 23: `/invoices/:id/email` never checks that the invoice belongs to the caller.

```suggestion
  const invoice = await db.invoice.findFirst({ where: { id: req.params.id, ownerId: req.user.id } });
```
````

---

#### 2. [blocker] GEN-010 — SQL injection through the search query · line 18

**Where to paste**: GitHub — in **Files changed**, hover line 18 and click **+**.

**Comment** (copy everything inside the box):

````markdown
**[blocker] GEN-010 — SQL injection through the search query**

`req.query.q` is pasted into raw SQL, so `?q=' OR 1=1 --` returns every customer's invoices and worse payloads can modify data. The query also drops the owner filter that `/invoices` has. Use the tagged `$queryRaw` so values become parameters, and scope by owner.

```suggestion
  const rows = await db.$queryRaw`SELECT * FROM invoices WHERE owner_id = ${req.user.id} AND number LIKE ${`%${req.query.q}%`}`;
```
````

---

#### 3. [major] TS-005 — Email is sent fire-and-forget; failures vanish · line 23

**Where to paste**: GitHub — in **Files changed**, hover line 23 and click **+**.

**Comment** (copy everything inside the box):

````markdown
**[major] TS-005 — Email is sent fire-and-forget; failures vanish**

`sendMail` is not awaited, so the client gets 202 even when the mail server rejects the message, and a rejection becomes an unhandled promise that can crash the process. Await it inside the handler (or queue it) and let errors reach the error middleware.

```suggestion
  await sendMail(req.user.email, `Invoice ${req.params.id}`);
```
````

---
