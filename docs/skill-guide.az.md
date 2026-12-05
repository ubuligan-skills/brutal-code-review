# brutal-code-review — Skill sənədi

Son yenilənmə: 2026-12-05

## Nədir

`brutal-code-review` bir dəyişikliyi (diff) yoxlayan, `brutal-review.md` faylına tapıntılar və merge verdict-i yazan skill-dir. Hər tapıntı diff-in real sətrinə bağlanır, adlı bir qaydaya istinad edir, nəyin sındığını və ən kiçik düzəlişi deyir.

**Brutal — dürüst deməkdir, səs-küy və ya kobudluq deyil:**

- Tərif yoxdur, "bəlkə nəzərə alasınız" yoxdur. Əmr formasında: nə səhvdir → nəyi sındırır → nə etmək lazımdır.
- Severity xoş görünmək üçün azaldılmır, sərt görünmək üçün də şişirdilmir. Verdict ən ağır real tapıntıdan çıxır.
- Kod tənqid olunur, müəllif yox. Sarkazm, təhqir, emoji yoxdur.
- Az şərh, hər biri real. Sətri, nəticəni və düzəlişi dəqiq göstərmək mümkün deyilsə, bu tapıntı deyil.

**Skill nə etmir:** review olunan kodu dəyişmir, şərh post etmir, approve, commit və ya push etmir, layihəni build edib işlətmir. Yazdığı yeganə fayllar `.brutal-review/` qovluğu və report-dur.

Agent Skills formatını oxuyan istənilən agentlə işləyir: Claude Code, Codex, Cursor, GitHub Copilot, Gemini CLI, Windsurf və s. Quraşdırma yalnız Claude Code-da yoxlanılıb.

## Quraşdırma

Bir əmrlə quraşdırılır:

```bash
npx skills add ubuligan-skills/brutal-code-review
```

| Flag | Nə edir |
| --- | --- |
| `-g` | bütün layihələr üçün (istifadəçi qovluğuna) quraşdırır |
| `-a claude-code` | agenti seçir (`codex`, `cursor` və s.) |
| `--copy` | symlink əvəzinə faylları kopyalayır |
| `-y` | təsdiq suallarını keçir |

**Tələblər:** Node.js 18 və ya yuxarı, git. `gh` yalnız PR-ı nömrə ilə review etmək üçün lazımdır. npm asılılığı yoxdur.

Review olunan repo-nun `.gitignore`-una çıxışları əlavə et:

```gitignore
/.brutal-review/
/brutal-review.md
```

## İstifadə

Arqumentsiz çağırış commit olunmamış dəyişiklikləri yoxlayır; working tree təmizdirsə, branch-i default branch-ə qarşı müqayisə edir.

| Nəyi review edirsən | Claude Code | İstənilən agent |
| --- | --- | --- |
| commit olunmamış iş (təmiz tree-də branch vs `main`) | `/brutal-code-review` | "brutal review my changes" |
| yalnız stage olunmuşlar | `/brutal-code-review --staged` | "brutal review what I staged" |
| branch-i başqa base-ə qarşı | `/brutal-code-review --base develop` | "brutal review this branch against develop" |
| GitHub pull request | `/brutal-code-review 42` | "brutal review PR 42" |
| saxlanmış və ya yapışdırılmış diff | `/brutal-code-review pr-42.diff` | diff-i yapışdır + "brutal review this" |

Sonuncu `.md` arqumenti report yoludur (default `./brutal-review.md`). GitLab MR üçün agentə "GitLab" demək kifayətdir: suggestion sintaksisi və "hara yapışdırmaq" göstərişləri ona görə dəyişir.

### Nümunə çıxış

Üç invoice endpoint-i əlavə edən branch üçün chat cavabı:

```text
Verdict: BLOCK — do not merge  (blocker 2 · major 1 · minor 0 · suggestion 0, dropped 0)
Source:  branch feature/invoice-export vs main — 1 file reviewed, 0 skipped
Worst:
  1. src/routes/invoices.ts:13 — GEN-013 — Any signed-in user can read any invoice by id
  2. src/routes/invoices.ts:18 — GEN-010 — SQL injection through the search query
  3. src/routes/invoices.ts:23 — TS-005  — Email is sent fire-and-forget; failures vanish
Report:  brutal-review.md
```

Report-da hər tapıntı üçün hazır şərh var: hara klikləmək, severity, rule, mətn və `suggestion` bloku. Tam nümunə: [example/brutal-review.md](example/brutal-review.md).

## Necə işləyir

Agent yalnız qərar verir; dəqiq olmalı hər şeyi skill-in asılılıqsız Node.js helper-i edir. Beləcə model az token oxuyur və uydurma sətir və ya qayda report-a düşə bilmir.

![Review pipeline: 8 addım, 5-i helper, 3-ü agent](assets/pipeline.png)

Validate rədd etdiyi tapıntını (naməlum rule, səhv dil və ya Angular versiyası, diff-də olmayan sətir) səbəbi ilə qaytarır; agent düzəldib yenidən işlədir.

- **collect** diff-i proses daxilində yazır: PowerShell-in `>` operatoru UTF-16 yazdığı üçün agent `git diff`-i özü yönləndirmir.
- **parse** lockfile, generated və yalnız boşluq dəyişən faylları atır, risk etiketləri (auth, injection, html, secrets, crypto, removed-guard…) qoyur və faylları riskə görə sıralayır.
- **rule index** hər aktiv qayda üçün bir sətirdir; agent qaydanın tam mətnini yalnız ona istinad edəndə oxuyur (`HELPER rule <ID>`).

## Verdict və severity

Verdict ən ağır saxlanılan tapıntıdan hesablanır, line-a bağlanmamış ümumi qeydlər də daxil olmaqla. Report-un başında və `validate` çıxışında (`verdict`) görünür.

| Verdict | Kod | Nə vaxt |
| --- | --- | --- |
| BLOCK — do not merge | `BLOCK` | ən azı bir `blocker` |
| REQUEST CHANGES | `REQUEST_CHANGES` | ən azı bir `major` |
| APPROVE AFTER FIXES | `APPROVE_WITH_FIXES` | yalnız `minor` tapıntılar |
| APPROVE | `APPROVE` | yalnız `suggestion` və ya heç nə |

**Severity:** hər rule-un default severity-si var. Agent onu yalnız konkret hal açıq şəkildə daha ağır və ya yüngül olanda dəyişir. `blocker`-a yalnız istismar oluna bilən təhlükəsizlik boşluğu, data itkisi/pozulması və ya əsas yolda crash üçün qaldırılır.

**Confidence:** `high` — oxunan koddan dəqiqdir; `medium` — çox ehtimal, amma oxunmayan koddan asılıdır; `low` — təxmin, helper bunları atır.

**Nit limiti:** report-a ən çox 3 `suggestion` düşür, ən əmin olanlar saxlanılır. İstifadəçi istəsə, `--max-suggestions <n>` ilə artırılır. Atılanlar `dropped` siyahısında sayılır.

**Verify:** tapıntı burada oxuna bilməyən bir şeydən asılıdırsa (server config, bundle ölçüsü, runtime data), `verify` sahəsi əlavə olunur və report-da "Requires verification" bölməsinə düşür.

## Rule paketləri və fərdiləşdirmə

147 qayda 8 paketdədir. Hər qaydanın severity-si, nəyə baxmaq lazım olduğu, nəyin tapıntı *sayılmadığı* (`not:`), səbəbi və düzəlişi var. Rule ID-lərin prefiksi dili göstərir: `GEN`, `CS`, `GO`, `JAVA`, `JS`, `TS`, `REACT`, `NG`.

| Paket | Əhatə edir | Fayllar | Qayda |
| --- | --- | --- | --- |
| `core` | code smell, refactoring, design pattern, anti-pattern | general, csharp, go, java, javascript, typescript | 53 |
| `angular` | reactivity, change detection, HTTP, təhlükəsizlik, template (versiyaya görə) | angular | 24 |
| `js-core` | JavaScript və TypeScript praktikaları | javascript, typescript, react | 20 |
| `csharp` | C# idiomları və code smell | csharp | 15 |
| `golang` | idiomatik Go | go | 11 |
| `react-core` | struktür, state, təhlükəsizlik | javascript, typescript, react | 11 |
| `guard` | access control, injection, secret, təhlükəsiz input | general | 9 |
| `react-state` | state və effect-lər, `useEffect` sui-istifadəsi olmadan | react | 4 |

Angular qaydaları yalnız Angular layihələrinə tətbiq olunur, yeni API-lərə aid qaydalar isə yalnız həmin API-nin olduğu versiyadan başlayaraq. Versiya `package.json` və lockfile-dan oxunur.

### review.config.json

Review olunan repo-nun kökündəki `review.config.json` paketləri söndürür, komandanın öz paketini əlavə edir, ayrı-ayrı qaydaların severity-sini dəyişir və ya onları təqaüdə çıxarır. Skill fayllarına toxunmaq lazım deyil.

```json
{
  "packs": {
    "js-core": { "enabled": false },
    "acme": { "title": "ACME guidelines", "dir": "review-rules/acme" }
  },
  "rules": { "GEN-006": { "status": "retired" }, "CS-004": { "severity": "blocker" } }
}
```

Naməlum açar, naməlum rule ID və ya olmayan paket qovluğu helper-i exit 1 ilə dayandırır, review başlamır. Config-i yoxlamaq: `node <SKILL_ROOT>/bin/review.mjs rules`. Tam format: [skills/brutal-code-review/rules/README.md](../skills/brutal-code-review/rules/README.md).

## Repo strukturu və inkişaf

skills.sh skill-i `skills/brutal-code-review/` qovluğundan tapır və quraşdıranda həmin qovluğun bütün fayllarını (34 fayl) köçürür.

| Yol | Məzmun |
| --- | --- |
| `skills/brutal-code-review/SKILL.md` | agentin izlədiyi təlimat (Step 0–7) |
| `skills/brutal-code-review/bin/review.mjs` | helper: `collect`, `parse`, `rule`, `lines`, `validate`, `render`, `rules` |
| `skills/brutal-code-review/bin/context.mjs` | parse olunmuş diff üçün layihə konteksti |
| `skills/brutal-code-review/lib/` | helper modulları, asılılıqsız |
| `skills/brutal-code-review/rules/` | `config.json`, `packs/<paket>/<dil>.md`, `README.md` |
| `docs/` | banner, bu sənəd və nümunə review (`docs/example/`) |
| `test/` | `node:test` suite, 82 test |
| `.github/workflows/test.yml` | CI: Linux, Windows, macOS-da Node 22 + Node 18 smoke |

### Testlər

`npm test` (test runner üçün Node 22). Testlər helper-i yoxlayır: diff parse, triage, rule yüklənməsi və lint, `review.config.json`, Angular versiya qapıları, tapıntı validasiyası, render, `collect` (git repo-larında), verdict.

### Mənbə gizlətmə qoruyucusu

Qaydaların yazıldığı mənbələrin adları və linkləri repo-dan silinib. `test/no-sources.test.mjs` yayımlanan bütün mətn fayllarını yoxlayır: mənbə adı, köhnə skill adları və ya rule faylında `sources:` / URL tapılsa, test fail olur. Axtarılan sözlər base64 ilə saxlanılır ki, test faylı özü onları açıq yazmasın; bu şifrələmə deyil.

### İnkişaf qaydaları

- Yeni qayda `rules/packs/<paket>/<dil>.md`-yə yazılır, mənbə linki və `sources` sahəsi olmadan. Rule ID-lər heç vaxt yenidən nömrələnmir.
- Yeni paket `rules/config.json`-da qeydə alınır; qeydiyyatsız qovluq testi sındırır.
- Hər dəyişiklikdən sonra `npm test`.
- Lokal yoxlama: `npx skills add . --list`.

## Məhdudiyyətlər və növbəti addımlar

Ən böyük boşluq: skill-in öz davranışı test olunmayıb — testlər yalnız helper-i yoxlayır, modelin dəqiq və "brutal" review yazdığını yox.

**Məhdudiyyətlər**

- Untracked fayllar `collect`-ə düşmür; əvvəlcə `git add` lazımdır.
- Validator rule-un dilə və sətrə uyğun olduğunu yoxlayır, amma rule-un məna cəhətdən doğru seçildiyini yox — bu agentin məsuliyyətidir.
- Uyğun qayda olmayan problem report-a düşmür (məs. Express-də route sırası bug-ı).
- Quraşdırma yalnız Claude Code-da yoxlanılıb; digər agentlər format üzrə dəstəklənir.
- CI hələ işə düşməyib; Linux və macOS nəticəsi ilk push-dan sonra məlum olacaq.
- Mənbə gizlətmə adları və linkləri silir, amma qaydaların məzmunu həmin mənbələrin öz sözlərlə ifadəsidir.

**Növbəti addımlar**

- [ ] Commit, `ubuligan-skills/brutal-code-review`-ə push, repo-nu public etmək
- [ ] `v1.0.0` tag-i — istifadəçilər `owner/repo@tag` ilə sabit versiya quraşdırsın
- [ ] CI-ın ilk nəticəsini yoxlamaq
- [ ] Davranış testi: qəsdən bug-lı 3–5 diff, gözlənilən tapıntı və verdict ilə müqayisə

skills.sh-a ayrıca müraciət yoxdur: skill leaderboard-a insanlar `npx skills add` ilə quraşdırdıqca, anonim telemetriya vasitəsilə düşür. Bunun üçün repo public olmalıdır.
