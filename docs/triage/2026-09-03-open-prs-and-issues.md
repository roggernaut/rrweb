# Proposed intake triage for rrweb-io/rrweb

The working board is the interactive page in `index.html` (same folder).
Open that file in a browser for filters, sorts, tags, downstream evidence,
and links. This markdown is the research notes behind the board.

A snapshot proposal for restarting pull-request and issue intake on
rrweb-io/rrweb. First taken 2026-09-03 and refreshed 2026-10-23 and
2026-11-06, 2026-12-04, 2026-12-18 and 2027-01-02 from public GitHub read-only APIs. The board reflects 2027-01-02.
Sections below the changelog are the original 2026-09-03 research; where they
disagree with the board, the board wins.
This is a working document, not a decision log: buckets can change after
maintainer review.

IDs such as 1712 are rrweb-io/rrweb pull or issue numbers. They are
written as plain numbers, not tracker URLs, so this file does not create
GitHub cross-references. Look them up under the project's Pull requests
or Issues tabs.

- Open PRs: **195** (25 drafts). Oldest: 2020-08 (294). Newest: 2027-01-02 (2125).
  **62 are from core maintainers** (Eoghan 32, Justin 29, Yun 1); the other 133 are community.
- Open issues: **256**. Oldest: 2019-07 (88). Newest: 2109.
- Upstream `main` HEAD at refresh: `437e348c`. rrweb 2.4.2 shipped on 2026-12-23.
- This repository also contains privacy-at-capture work that is ahead of
  upstream `main`. Several open masking PRs overlap that work; they should
  not be merged as parallel APIs.
- A second pass over 62 older PRs tightened duplicates and already-fixed
  patches (CSS crash 1735, media-target cluster, asset draft 1239, etc.).
- Most of the queue is waiting on review, not on authors. GitHub
  `reviewDecision` on 2027-01-02: **155 REVIEW_REQUIRED**, 20
  CHANGES_REQUESTED, 9 APPROVED and still open, 11 with no decision.
  Branch protection requires a human review. 61 PRs still share an
  `updatedAt` of 2026-06-08 (a bulk touch, not a review pass).

The queue is years of un-triaged patches plus bugs that never got a
reproduction. A practical restart is to **accept a small high-confidence
slice, discuss a handful of product and privacy forks, and close or
bounce the rest with a short explanation**. The two already-approved PRs
can merge as soon as someone presses the button.

---

## Later on 2027-01-02: reviews of the Adopt bucket

Every Adopt PR is getting a full review, and the findings go in the Notes of
its row. The first round covers eight rows:

- 2092 and 2093 moved from Review to Adopt. CI has to be approved first.
- 2089 moved from Review to Request clean-up after the review on the PR.
- 1733 moved from Review to Close: 1865 has the same change.
- 2085, 2086, 2090 and 2104 keep their bucket and have new notes.
- The reviews of 2085, 2086, 2090, 2092, 2093 and 2104 are now on the PRs.
- 2086 and 2087 list the privacy gaps found in how select values are recorded.

The second round covers seven rows:

- 1938 and 2110 moved from Adopt to Request clean-up.
- 2114 moved from Review to Request clean-up.
- 2013, 2014, 2060 and 2125 stay in Adopt and have new notes.
- These seven reviews are now on the PRs.

Third round:

- 1392, 1463, 1686, 1796, 1810, 1962, 1980, 1988, 2096, 2106 and 2113 moved from Adopt to Request clean-up.
- 1988 lists two privacy gaps in shadow DOM recording.
- 1802 stays in Adopt but needs a test.
- 1290 moved from Adopt to Discuss, because draft 1951 covers what is left of it.
- 2098, 2112 and 2115 stay in Adopt and have new notes.
- 1950 stays in Adopt. Its notes list older privacy gaps in input recording.
- 2110 moved back to Adopt after its author added both guards.
- Every PR that was in Adopt on 2027-01-02 has now been checked.

## Since 2026-12-18

Refreshed by hand on 2027-01-02. The fork's scheduled refresh has not fired
since 2026-11-19.

**Merged (7):** 2084, 2083, 2081 (the 2.4.1 release), 2006, 1907, 1792, 1789.
Also opened and merged between snapshots: 2088, 2094 (the 2.4.2 release),
2103, 2105, 2111.

**Closed without merge (7):** 2082 (in favour of 2088), 2076, 2036, 1963,
1848, 1828, 1768.

**Issues closed (30):** Justin went through the old issues on 2026-12-19,
including the whole 2.0 schedule thread (1671, 1664, 1778, 1420).

**New PRs (32), new issue (1):**

- Merge now (1): 2091.
- Adopt (9): 2125, 2115, 2113, 2112, 2110, 2106, 2104, 2098, 2096.
- Review (16): 2124, 2123, 2121, 2117, 2116, 2114, 2102, 2101, 2100, 2099,
  2097, 2095, 2093, 2092, 2089, 2087. Issue 2109 (PR 2114).
- Discuss (4): 2122, 2119, 2108, 2090.
- Clean-up (1): 2120. Close (1): 2107, Dependabot's successor to 2036.

**Moved:**

- 2062 Adopt to Merge now: Eoghan approved on 2026-12-18.
- 2026 Adopt to Clean-up: Eoghan requested changes on 2026-12-22.
- 1983 and 1975 Clean-up to Review: the first was split as asked (2123), the
  second was rebased onto main.
- 1745 Review to Close: 2097 covers it. 1610 points at 2097 too.
- 1744 Merge now to Close: main already has the link fixes, so the PR has no
  changes left.

**Stuck since 2026-12-04:** 2053, 2055 and 2035 are approved and unmerged;
the last two only fail the Format Check.

**The page:** now a list on the left and one item in full on the right. Each
item has its own URL (`#pr-2075`, `#issue-1816`). Styled like rrweb.com.

## Later on 2026-12-18: Close bucket

Added during the triage meeting: a **Close** bucket for items a maintainer
can close without a decision on merit. Until now those sat in Reject next to
the real declines.

- Close, PRs (28): 2044, 2036, 1963, 1879, 1798, 1768, 1726, 1709, 1688,
  1653, 1610, 1534, 1477, 1466, 1462, 1448, 1416, 1413, 1302, 1300, 1256,
  1235, 1046, 1015, 863, 724, 549, 389.
- Close, issues (3): 1778, 1664 and 1420, the 2.0 schedule duplicates of
  1671, moved from Discuss.
- Reject keeps the declines: PRs 1873, 1722, 1681, 1616 and issues 1878,
  1801, 1606, 1048.
- The 27 PRs that only changed label carry no "moved" badge:
  `previous-buckets.json` was relabelled for them. 2044 and the three issues
  keep theirs.

## Since 2026-12-04

Two weeks, refreshed by hand on the morning of the 2026-12-18 triage
meeting: GitHub did not fire the fork's scheduled refresh on 2026-12-17 (it
has fired none since 2026-11-19).

**Merged (13):** 2061 (the 2.4.0 release, 2026-12-07), 2046, 2033, 2027,
2024, 2004, 2002, 2001, 1974, 1965, 1861, 1790, 1770. Ten of them merged on
or the day after the 2026-12-04 session.

**Closed without merge (1):** 1957.

**Issues closed (5):** 2029, 1919, 1627, 1315, 816, each by its PR.

**New PRs (16), no new issues:**

- Adopt (5): 2086, 2085, 2084, 2082, 2062.
- Review (8): 2081 (the 2.4.1 release PR), 2077, 2076, 2075, 2074, 2072,
  2068, 2067. 2075 is a regression in the current release: replay throws
  in Firefox 140 ESR.
- Discuss (3): 2083 (the Cloud CLI and agent skill, 112 files), 2078
  (browser and device metadata), 2073 (marker editing).

**Moved:**

- To Merge now (5): 2059 and 1907 (drakonen approved 2026-12-08), 2053,
  2055 and 2035 (Justin approved 2026-12-04; 2055 and 2035 only fail the
  Format Check). 1744 has been in Merge now since 2026-12-04.
- 1691 Adopt to Clean-up: Eoghan narrowed the fix in pendo-io/rrweb#117 and
  the author has to merge it.
- 1972 Review to Clean-up: conflicts, failing checks, still no changeset.
- 1732 Adopt to Clean-up: Eoghan questioned the sponsor list.
- 2044 Review to Reject and 2045 Review to Clean-up: Eoghan's 2074 replaces
  2044.
- Issue 1816 Review to Adopt: PR 2086 fixes it.

**Player series:** restacked on Svelte 5. The order is now 2058, 2039,
2040, then 2041 and 2043, with 1954 on top of 2041 and 2073 on top of 1954.
2042 is back in draft. Nothing in the stack has a maintainer review.

**Assignments since the session:** kevinvandijk has 2060, 2026, 1733 and
1744; none has moved. Justin has 2055, 2053 and issue 2054.

**Security:** 2027 merged and issue 816 closed. New in the section: 2076
(Snyk, fflate in packer) and 2075 (the rebuild guard in Firefox 140). The
Security pill now lists 11 PRs and 7 issues.

## Later on 2026-12-04: security section

Eoghan asked during the triage session for a place to see the
security-related items together. The board has a **Security** pill for it,
fed by a new `security` flag (see the flag legend) and by the upstream
`security` label.

- PRs (10): 2057, 2036, 2027, 1996, 1991, 1936, 1800, 1766, 1679, 1256.
- Issues (8): 1913, 1699, 1680, 1528, 1190, 816, 443, 423.
- Issues 1190 and 443 had no row and now have one (Discuss with the
  cross-origin iframe decision, and Review with PR 1766).
- Six of the ten PRs and two of the issues are one decision: which origin
  model cross-origin iframe recording takes (1991, 1800, 1679, 1256, 1996,
  1936; issues 1680 and 1190).

## Since 2026-11-06

Four weeks, refreshed during the 2026-12-04 triage session. The scheduled
run of 2026-11-19 failed on a GitHub API error and the board stayed on the
2026-11-06 snapshot until now. The queue grew from 148 to 175 open PRs: six
closed, 33 opened.

**Merged:** 1981 (11-06, Version Packages 2.2.1), 1995 (11-10, rrdom scroll
reset), 1987 (12-04, StyleSheetMirror leak), 1841 (12-04, changelog backfill, merged
during the session). 2016 and 2031 opened and merged
inside the period and were never on the board.

**Closed without merge:** 2005 (11-25, Dependabot, reopened as 2036), 1784
(12-01, postcss out of the record bundle). Issue 1116 closed as duplicate.

**New, Adopt (12):** small tested fixes with no review yet: 2060 (escaped
:hover), 2055 (tainted canvas, issue 2054), 2053 (blocked canvas setters,
issue 2007, privacy), 2046 (text-size-adjust), 2035 (canvas mutation order;
Eoghan's changeset suggestion pending), 2033 (network timing, issue 2029),
2027 (style diff under CSP), 2026 (absolutifyURLs, issue 2025), 2024 (rrdom
out of the recorder), 2014 and 2013 (dead code).

**New, Review (10):** 2061 (Version Packages 2.3.2), 2059 (Eoghan, freezePage
resume signal), 2057 (Snyk react-router 7), 2050 (ripple click), 2049
(captionStyle), 2048 (Justin's docs draft), 2037 with 2044 and 2045 stacked
on its branch (skip inactive), 2034 (WebGPU sampling), 2030 (drakonen's
playground), 2019 (drakonen's strong input masking, the privacy policy work).

**New, Discuss (8):** the player series 2039 to 2043 (features namespace and
canary question), 2058 (Svelte 5 for the player, which collides with that
series), 2017 (web extension Cloud mode; permission model), 2008 (keydown
plugin).

**New, Clean-up (1):** 2052 (var() shorthands; author found a stale-mask
case and owes the fix). **New, Reject (1):** 2036 (Dependabot).

**Moved:** 1861 to Merge now (kevinvandijk approved 12-03 after Justin's
fixes). 1954 stays Clean-up with a new ask: Eoghan wants a canary build
first (11-24). 1322 now points at 2052. 2006 has sat unreviewed since 11-06.

## Later on 2026-11-06

The first run of the `Triage refresh` workflow took an afternoon snapshot a
few hours after the re-triage below and opened roggernaut/rrweb PR 18 with
the report; this section works that report in. A busy maintainer day
upstream.

**Merged:** 2000 (Dependabot security bump with the Vite 8 upgrade), 1993
(fragment-only css urls), 1986 (CI paths-ignore), 1979 (WebKit job in the
Playwright image), 1977 (iframe navigation regression tests), 1956 (blob:
urls in css url(), closing issue 1955), 1992 (Blacksmith sponsor note).
Five of these were in Merge now; 1992 and 1977 were in Adopt.

**Closed without merge:** 1990 (Eoghan's Turborepo remote cache; the team
is trying Blacksmith first).

**New:** 2006 (Justin, Vitest 5 for Vite 8, Review: Eoghan reviews and
merges) and 2005 (Dependabot's bump of the same packages plus Svelte 5,
Reject in favour of 2006; the Svelte migration is its own project).

**State changes:** 1987 approved by Justin (already Merge now). 1735 now
assigned to Eoghan. 1770 has a pending changeset suggestion from Eoghan
(still Merge now; apply and merge). Eoghan labelled 1642, 1164 and 1097
privacy and answered on issues 1644, 1563 and 1581; 1581 is assigned to
drakonen and its row now names them. 1733 no longer relates to the merged
1993.

## Re-triage on 2026-11-06

Every open PR was re-read from scratch on GitHub (description, diff, review
thread, linked issue, and whether merged work already covers it) by six
analysts working blind, without the board's earlier calls. Their proposals
were then reconciled against the board cluster by cluster. 68 of 154 PR rows
changed bucket; the reasons and next steps of all 154 were rewritten from
the fresh read. Downstream vendor evidence and the PostHog tags were kept.
The **Changed** filter shows the moved rows.

**Why so many moved.** Three things the earlier passes missed: maintainer
activity that the thread recorded but the row did not (an approval, a
"fixed" reply that puts the ball back with the reviewer, a request the
author never answered); older PRs now covered by what merged in 2.2.0
(1971, 1652, 1673, 1762, 1704, 1901); and maintainer drafts that no longer
apply to the current build (rollup configs, the trim branch).

**Up to Merge now (4 new):** 1987 and 1986 (Justin approved 2026-11-06),
1956 (approved after the changeset fix), 1841 and 1744 (approved in 2025 and
2026-05 and simply never merged).

**To Adopt (10):** small fixes that only need a reviewer: 2004, 2001, 1796,
1463 (needs porting to packages/utils), 1810, 1792, 1789, 1686, 1392, 1290.

**To Review (12):** rows where the author answered and a maintainer owes the
next look (1982, 1972, 1966, 1875, 1748), or where one maintainer must
decide rather than the team (1745 hidden inputs scope, 1322 and 1735 empty
CSS declarations, 1697 freeze exemptions, 1861 sequence ids, 1978 closed
shadow DOM now that Eoghan closed 1739 in its favor). 2000 drops from Merge
now because the Vite 8 upgrade turned Tests red.

**To Discuss (9):** competing designs or format decisions: 1991 versus 1679
and 1800 (cross-origin trust model), 1951 versus 1984 (MP4 export), 1949
(snapshot format), 1917 (moot if 1480 lands), 1912 placeholder masking
(policy work), 1730 (trim branch), 960 (checkout counting), 294 versus 1023
(record window.top), 1990 (CI caching on hold for the Blacksmith trial).

**To Clean-up (15):** the author owes something specific: 1856 logo, 1814
three unapplied suggestions, 1737 and 1711 unanswered maintainer questions,
1907 and 1877 and 1483 maintainer rebases, 1839 deferred behind utils.ts
PRs, 1465 the test Justin described, 1638, 1635, 1469, 1357, 1356, 1336.

**To Reject (17):** covered by merged work (1963 by 1971, 1768 by 1762,
1879 by 1901, 1709 by 1704, 1688 by 1673, 1653 and 1302 and 1300 by 1652,
1448 by the Vite worker build), superseded (1726 by 1991), declined by a
maintainer (1616), stale maintainer drafts (1046, 1015, 1534, 1466), an
author who asked for closure (863), and a repl rewrite that drops child
frames (1722).

**Issues touched:** 1734 and 1692 (CSS crashes) move from "close against
1580/1600" to Eoghan deciding between 1735 and 1322; 1680 joins the
cross-origin discussion; 1609, 1315, 1720 and 1567 follow their PRs.

**Least-certain calls, checked against primary evidence the same day:**

- 1688, 1462, 1798 stay Reject: main's record handler drops events whose
  target is not an HTMLMediaElement and the replayer wraps play and pause in
  try/catch, so neither half of the fix is still needed.
- 1726 stays Reject: under 1991 a middle frame with collectFromOrigins and no
  emitToOrigin emits locally and collects from its children, which is the
  flag's case.
- 1413 and 1235 stay Reject in favor of 1428, which covers shadow-root and
  iframe canvases through the ShadowDomManager and addWindow, with tests.
- 1300 and 1302 stay Reject: 1652's merged description names the repeated
  pushAdd case and cites 1302 as the prior attempt. Not benchmarked.
- 1586 stays Review but the ask changed: Chrome 152 serializes
  grid-template-areas, repeat() rows and the grid-template shorthand
  correctly, so Eoghan decides whether the supported Chrome range still
  needs the workaround. Issue 1395 follows.
- 1892 moves to Review: Justin documented the options and picked no host
  peer; a second maintainer's yes or no is what is missing, not a meeting.
- 1745 stays Review: nothing new since Eoghan's 2026-10-27 scope suggestion.

---

## Since 2026-10-23

Two weeks of maintainer activity, mostly Eoghan reviewing. Six approved PRs
are waiting only for the merge button.

**Merged:** 1971 (10-24, recorder teardown, replaces 1968), 1961 (10-24,
Version Packages for 2.2.0), 1964 (10-25, blocked iframe document), 1673
(10-26, safer media play/pause), 1633 (10-26, Angular untainted prototypes),
1255 (11-04, semver bump). Maintainers also merged 2003 (BrowserStack note in
the README), which was never on the board.

**Closed without merge:** 1970 (10-23, folded into 1971), 1809 (10-23, CI
plumbing), 1739 (10-25, closed shadow DOM, replaced by 1978), 1791 (10-27,
iframe leaks, covered by 1971 and 1987), 1259 and 1238 (11-04, stale
Dependabot).

**Issues closed:** 1967 (fixed by 1971), 1959 (fixed by 1958), 1628 (iframe
leaks, fixed by 1971).

**Decisions moved by maintainer activity:**

- 1965 blocked images: Eoghan approved 2026-10-25 and labeled it privacy.
  Moved to Merge now. 1770 is also approved now; moved to Merge now.
- 1681 :hover regex: Eoghan measured no improvement and says 1480 is the fix.
  Moved to Reject. Issue 1675 is assigned to Eoghan and points at 1480.
- 1679 postMessage target origin: Justin approved, Eoghan requested a
  changeset fix and opened 1991 as the symmetric alternative. Moved from
  Reject to Discuss alongside 1800 and 1991. One trust model to pick.
- 1972 checkbox/radio masking: Eoghan requested changes with a design
  (fold into the value masking, also mask click targets). Moved from Discuss
  to Clean-up; it is now the live PR for the gap 1164 described.
- 1745 hidden inputs: Eoghan wants hidden always masked, even without
  maskAllInputs. Still Clean-up, with that ask.
- 1688 invalid media: 1673 merged, so only the record-side guard is left.
  Moved to Clean-up. 1462 and 1798 stay Reject against merged 1673.
- 1966 cross-origin re-snapshot: Eoghan asked two design questions. Moved to
  Clean-up until the author answers.
- 1963 Justin's teardown draft: 1971 took the path. Moved to Clean-up; his
  1975 is the follow-up.
- Issue 1315 autocomplete: PR 2004 adds the replay-side guard; Eoghan still
  has to say whether the record-side rename is wanted.

**New since the snapshot:** 25 PRs and no new issues. Four are approved
already (2000 Dependabot group, 1995 rrdom scroll reset, 1993 fragment CSS
urls, 1979 WebKit in Docker) and sit in Merge now. Seven went to Adopt: 2002
(replay removes written back into the event), 1988 (PostHog's shadow-root
walk-up port, Eoghan's comments addressed), 1987 (StyleSheetMirror leak),
1977 (narrowed to iframe navigation tests as Eoghan asked), and the small
maintainer items 1986, 1990, 1980, 1992. The cross-origin cluster got a
maintainer proposal, 1991, which carries 1679 and overlaps 1800; the draft
1996 (custom transport) belongs in the same discussion. 1978 revives closed
shadow DOM recording from 1739 with Eoghan's tests folded in and the author
waiting on a decision. Four community PRs from this repository's owner (2001
TouchCancel, 1982 cursor state, 1983 smooth cursor and scroll, 1984 rrvideo
MP4) all have Eoghan's review on them; 1984 overlaps Justin's draft 1951.
Justin's 1975 (per-document teardown) conflicts after 1971 and has a user
report of what 1971 left.

**Board tests:** the Node suite now picks its sample rows from the current
snapshot instead of hard-coding 1970 and 1971, so a refresh that retires
those rows no longer breaks it. Two Python checks enforce runbook rules that
had drifted: a row with an upstream assignee must name them in its next
step (14 rows were fixed), `related` may only list open items, and a
clean-up PR with changes requested upstream carries a hand-written message.

**Tooling:** the board has a **Changed** filter and badges (new or moved
since the previous snapshot, from `previous-buckets.json`), the refresh
report now quotes inline review comments and shows new PRs' assignees and
labels, a `Triage refresh` workflow opens the snapshot PR on the Thursday before
each triage Friday (scheduled from the fork's `main`; its first run on
2026-11-06 opened roggernaut/rrweb PR 18), and
`post_messages.py` posts the chosen messages after the meeting. The filter
pills sit on two rows and multi-select: buckets combine as OR, the narrowing
row (Changed, privacy, waiting, vendors, maintainer close) as AND; the choice
persists in the browser.

---

## Since 2026-09-03

The review session on 2026-09-08 cleared most of the merge-now and adopt
slice. Resolved items are off the board.

**Merged:** 1712 (09-04), 1908 (09-04), 1769, 1771, 1891, 1903, 1904, 1906,
1921 (all 09-08), 1652 (09-17), 1755 (10-22). Maintainers also merged new
work that was never on the board: 1931 (CSS crash tests), 1948 (splitCssText
fix, replacing 1920), 1928 (annotation events), 1958 (shadow DOM leaks), plus
browser-client and CI fixes.

**Closed without merge:** 1239 (in favor of 1475), 1656, 1694 (throttling
carried into 1933), 1812 (carried into 1934), 1871, 1920.

**Issues closed:** 1666, 1738, 1772, 1817, 1916.

**Decisions moved by maintainer activity:**

- 1873 attributeFilter: Eoghan is leaning wontfix and pointed the author at
  1933. Moved to Reject.
- 558 ascending timestamps: Eoghan revived it with a changeset and corpus
  analysis. Moved from Reject to Review.
- 1905 iframe srcdoc: Eoghan requested a sandbox check. Moved to Clean-up.
- 1814 untainted listeners: Justin requested minor test tweaks; still Adopt.
- 1856 logos: Justin asked for a wordmark; still Adopt.
- 1897 pseudo-classes: Justin wants an rrweb-level path before merge.
- 1954 timeline markers: Eoghan asked whether merged 1928 makes it redundant.
- 1300, 1302, 1653: 1652 merged, so these need a check against main.
- Issue 1959 is fixed by merged 1958 but still open.

**New since the snapshot:** 19 PRs and 6 issues, all bucketed on the board.
Seven community fixes went straight to Adopt (1938, 1950, 1956, 1962, 1964,
1965, 1970), each with a test and most closing a fresh issue. The
iframe/teardown cluster now has two competing maintainer PRs (Eoghan 1971,
Justin draft 1963) on top of community 1791; pick one before reviewing the
others.

**Later on 2026-10-23:** community PR 1972 (checkbox and radio masking)
joined 1164 in Discuss. Eoghan reopened the question on issue 1315: 1771
turns autocomplete off during replay, but the recorded attribute should still
become `rr_autocomplete` or go. The team started adding `privacy` labels
upstream (1609, 874, 1315), and the board now shows upstream labels and
assignees.

**Done marks:** stored in each browser under one key that no longer
changes with the snapshot. Marks made against the 2026-09-03 board carry
over on first load.

---

## How to read the buckets

| Bucket                      | Meaning                                                                                                                                | Default next action                                         |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| **Obviously adopt**         | Small, correct-looking, tests and/or changeset, low product risk.                                                                      | Rebase onto current `main`, green CI, merge.                |
| **Review individually**     | Real bugfix or focused feature. Needs a maintainer to read the code, not a strategy meeting.                                           | Assign one reviewer.                                        |
| **Discuss in team**         | API, privacy contract, security model, 2.x/3.x, plugins, large refactors, competing designs.                                           | Agenda item. Do not merge from the issue thread.            |
| **Request clean-up**        | Direction is plausible, but rebase / tests / changeset / split / conflict resolution is required before review is worth anyone’s time. | Comment template below. Close if no reply in 14 days.       |
| **Close** | Nothing left to decide on merit: superseded by merged or open work, already landed, a duplicate, a stale maintainer draft, or abandoned by its author. | Close with a pointer to what replaced it. |
| **Reject with explanation** | Declined on merit: out of scope, the wrong approach, or a maintainer leans wontfix. | Close with the reason. Offer the alternative if one exists. |

`BEHIND` / `DIRTY` in GitHub is not by itself a reject. Almost everything is
behind because intake stopped. Use the bucket for _substance_; use clean-up
when the patch cannot be evaluated until it is refreshed.

## Flag legend

Applied only where the flag is the point of the change, not where a file path
happens to mention `canvas` or `plugin`.

| Flag                    | Meaning                                                                                                                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Impacts privacy**     | Changes what gets recorded, who can receive it, or how replay executes untrusted data. Can expand collection, punch through a previous isolation boundary, or change the masking contract.                                                  |
| **Strengthens privacy** | Closes a leak, tightens masking/blocking, or reduces exfil / XSS surface.                                                                                                                                                                   |
| **Security**            | A security concern is the reason the item exists: script execution in replay, the origin boundary of cross-origin iframe recording, running under a strict CSP or Trusted Types, or a dependency with a published advisory. What gets captured is privacy, not security. |
| **Commercial value**    | Helps session-replay products, rrweb Cloud, the Chrome extension, heatmaps, assets, scale, or enterprise compliance. Privacy work is commercially valuable when it is what vendors need to ship.                                            |
| **Waiting on review**   | Non-draft PR whose GitHub `reviewDecision` is `REVIEW_REQUIRED` (or empty) and no core-maintainer approve or request-changes exists. Distinct from **changes requested**, where a maintainer already looked and the author owes a revision. |

A single item can carry more than one flag. See [Review bottleneck](#review-bottleneck) for the counts.

**Who:** Core maintainers are **Eoghan** (`eoghanmurray`), **Yun** (`YunFeng0817`), and **Justin** (`Juice10`). Everyone else is community. Their 52 open PRs are listed in [Core maintainer queue](#core-maintainer-queue-eoghan-yun-justin) and are **not** mixed into the community bucket tables. Maintainer PRs can be rebased, merged, or closed without the community clean-up template.

## Suggested comment templates

Request clean-up:

> Thanks for this — the direction looks useful. Before we can review it on
> current `main`, please rebase, add a changeset, and add a regression test
> for the reported case. If that doesn’t happen in two weeks we’ll close and
> you can reopen when it’s ready.

Reject (duplicate / superseded):

> Closing in favor of #<n>, which covers the same ground. Please move any
> extra test cases there.

Reject (out of scope):

> rrweb records and replays the DOM. Remote control, captcha evasion, and
> host-app MITM are out of scope for this repo.

---

## Do this first (recommended order)

0. **Clear the review gate**  
    Merge the two already-approved community PRs (1712, and 1656 if the
   vitest pin is still the intent). Then approve the community
   obviously-adopt list — those are `REVIEW_REQUIRED` with no human
   review.
   0b. **Maintainer queue hygiene**  
    52 of 138 open PRs are from Eoghan, Justin, or Yun. Closing stale
   own-drafts first makes the community queue easier to see: Justin 1239,
   Eoghan 1477/294/389/558/724, and any draft no longer intended
   (1046, 1015, 1874). 47 of those 52 are also `REVIEW_REQUIRED`.
1. **Team discussion (90 minutes), privacy + product only**
   - Masking API vs this repository’s privacy-at-capture policy (1257, 1164,
     1097, 1745/1610, 1912, 1642, 1581).
   - Collection expansion: closed shadow DOM (1739), assets (1475),
     heatmaps (1914), WebRTC A/V (1046), extension upload (1909).
   - Cross-origin postMessage allowlisting (1800 vs leftover 1679/1256 vs 1680).
   - Replay XSS: 1817, 1913, 1905, sandbox ADR already in this repo.
   - 2.0 / `next` channel (1671, Justin 1828/1848).
2. **Merge the community obviously-adopt slice** after rebase (list below).
   Separately, Eoghan/Justin land their own small adopt PRs (1673, 1891, 1732) once CI is green.
3. **Assign individual review** for community CSS/replay bugs. Maintainer
   review-individually PRs stay in the maintainer queue (Eoghan’s replay
   correctness cluster).
4. **Bulk-close** community stale dependabot, duplicate masking PRs, and
   out-of-scope issues with the templates.

---

## Review bottleneck

GitHub `reviewDecision` for all 138 open PRs, 2026-09-03. Branch protection
on `rrweb-io/rrweb` requires a review (`REVIEW_REQUIRED` / merge
`BLOCKED`). Almost none of the open PRs have cleared that gate.

| `reviewDecision`    |     All | Community | Maintainer (Eoghan/Yun/Justin) | What it means                                                                                              |
| ------------------- | ------: | --------: | -----------------------------: | ---------------------------------------------------------------------------------------------------------- |
| `REVIEW_REQUIRED`   | **125** |        78 |                             47 | Waiting on a core-maintainer review. Most have **no human review at all** (Copilot comments do not count). |
| `CHANGES_REQUESTED` |       9 |         6 |                              3 | A maintainer already reviewed. The author owes a revision — except maintainer-on-maintainer threads.       |
| `APPROVED`          |       2 |         2 |                              0 | Review done. Still open; merge or refresh against current `main`.                                          |
| (none)              |       2 |         0 |                              2 | Drafts / no review requested.                                                                              |

Non-draft and still `REVIEW_REQUIRED`: **109** (74 community, 35 maintainer).
Drafts: 19 (mostly maintainer WIP, not waiting on review).

107 PRs were last touched on **2026-06-08**. That is a bulk update, not 107
reviews. Treat `updatedAt` after that date as noise unless the PR is newer
than June 2026.

### Already approved — merge or refresh today

| PR      | Who approved                                   | Bucket                     | Why it is still open                                                                                                             |
| ------- | ---------------------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| PR 1712 | **Justin** and **Eoghan** both APPROVED        | Community obviously adopt  | `console.log` → `warn`. Two-line change. Ready to merge.                                                                         |
| PR 1656 | **Justin** APPROVED (Eoghan earlier dismissed) | Community request clean-up | Vitest 1.6.1 CVE pin. DIRTY vs current tree — merge if the pin is still the intent, otherwise close and bump vitest in a new PR. |

### Changes requested — we engaged; don’t re-review from scratch

| PR      | Who requested changes                         | Next                                         |
| ------- | --------------------------------------------- | -------------------------------------------- |
| PR 1875 | **Eoghan** on Justin’s CDN docs               | Justin: address or close.                    |
| PR 1784 | **Justin** on Eoghan’s postcss-from-record.js | Maintainer-on-maintainer. Finish the thread. |
| PR 1239 | **Eoghan** on Justin’s asset draft            | Close in favor of Eoghan 1475.               |
| PR 1733 | **Eoghan**                                    | Author owes the perf/implementation fix.     |
| PR 1465 | **Eoghan**                                    | Author + testcase needed.                    |
| PR 1357 | **Eoghan**                                    | Author: drop the `innerText` reflow.         |
| PR 1356 | **Justin**                                    | Author: zone.js `setTimeout`.                |
| PR 1164 | **Yun**                                       | Author: option/radio/checkbox masking.       |
| PR 768  | **Eoghan**                                    | Author: inline-style URLs. Very stale.       |

### Community adopt list — waiting on review except 1712

These are small enough for a short approve pass. Authors are not waiting to revise.

Already-approved **1712**, then 1921, 1906, 1905, 1904, 1903, 1856,
1771, 1769, 1737, 1802.

---

## Flagged items (read these even if you skip the rest)

### Strengthens privacy

These are the patches and bugs that stop rrweb from shipping user data it
already promised to mask, or that shrink replay/XSS surface.

| ID                                            | Bucket                                       | Why                                                                                                                                                                                                                              |
| --------------------------------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PR 1912                                       | Request clean-up                             | Masks `placeholder` when input masking is on. Real PII leak (`"Enter email: user@…"`). This repository’s privacy policy already treats `placeholder` as a sensitive attribute — upstream `main` does not. Add changeset, rebase. |
| PR 1745 / PR 1610 / issue 1609                | Request clean-up (pick **1745**, close 1610) | `maskAllInputs` currently omits `hidden`. Tokens, CSRF, internal IDs leak. This repository marks `input[type=hidden]` protected under the new policy; upstream still needs the `maskAllInputs` gap closed.                       |
| PR 1257 / issue 1581                          | Discuss in team                              | Generic `maskAttributesFn`. Needed by PostHog-class vendors. Overlaps privacy-at-capture `SENSITIVE_ATTRIBUTES` / `maskAttributeFn`. Do not land a second API.                                                                   |
| PR 1164                                       | Discuss in team                              | Masks option/radio/checkbox values. Correct privacy instinct; API should fold into the policy, not a one-off.                                                                                                                    |
| PR 1097 / issue 874 / issue 1385 / issue 1488 | Discuss in team                              | Text-masking should apply to inputs; `maskInputFn` skipped on full snapshot. Several reports of the same hole.                                                                                                                   |
| PR 1212                                       | Request clean-up                             | Custom mask selector / `maskTextFn` improvements. Stale, DIRTY.                                                                                                                                                                  |
| PR 1642 / issue 1644                          | Discuss in team                              | `blockElementFN` whitelist/strict blocking. Enterprise control. Conflicts with policy selectors.                                                                                                                                 |
| PR 1800                                       | Discuss in team                              | `allowedIframeOrigins` allowlist. This is the security model to decide.                                                                                                                                                          |
| PR 1679 / issue 1680                          | Reject with explanation                      | Sender-origin is not validated; narrower than 1800. Close in favor of the allowlist if that is the chosen model.                                                                                                                 |
| PR 1256                                       | Reject with explanation                      | Earlier `safeCrossOrigin` sketch. Superseded by 1800.                                                                                                                                                                            |
| PR 1766                                       | Request clean-up                             | Optional CSP on the replay iframe. Complements sandbox ADR. Needs tests and a changeset.                                                                                                                                         |
| PR 1905 / issue 1736                          | Obviously adopt                              | Omit `srcdoc` on rebuild. Fixes a race **and** stops the browser parsing attacker HTML into the iframe. rrdom already omits `srcdoc`; snapshot rebuild does not.                                                                 |
| PR 1771 / issue 1315                          | Obviously adopt                              | `autocomplete=off` during replay so the reviewer’s browser does not prompt-fill passwords into the session.                                                                                                                      |
| PR 1790 **Justin**                            | Request clean-up                             | Privacy recipe docs. Author notes they were not verified. Rewrite against the policy, then merge.                                                                                                                                |
| issue 1919                                    | Review individually                          | Blocked `<img>` still pays the full `inlineImages` encode. Block is a privacy control; encoding the bytes anyway is a leak plus a perf bug.                                                                                      |
| issue 816 / issue 423 / issue 1699            | Review individually                          | Strict CSP / no-`blob:` worker. Security of the _recorded_ app, not of replay.                                                                                                                                                   |

### Impacts privacy (collection or contract changes)

Treat as “discuss” unless the expansion is clearly opt-in and documented.

| ID                                  | Bucket                  | Why                                                                                                                                                                |
| ----------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| PR 1739 **Eoghan**                  | Discuss in team         | Records `attachShadow({mode:'closed'})`. Closed shadow was an isolation boundary; this punches through it. High replay-fidelity win, real privacy/ToS issue.       |
| PR 1914 **Eoghan**                  | Discuss in team         | Heatmap plugin. Extra semantic click payload (selector/text). PII in button labels. **Also commercial.**                                                           |
| PR 1900                             | Discuss in team         | Records `alert`/`confirm`/`prompt`. `prompt()` is often credentials or PII.                                                                                        |
| PR 1909 **Justin**                  | Discuss in team         | Extension upload to `api.rrweb.com` with a stored bearer token. Data leaves the machine. Draft. **Also commercial.**                                               |
| PR 1861 / PR 1848 **Justin**        | Discuss in team         | Cloud-bound sequence IDs / browser-client defaults (`maskAllInputs: true` already in this repository). Product + privacy defaults.                                 |
| PR 1475 **Eoghan**                  | Discuss in team         | Asset events capture image/media bytes. Retention and PII-in-images problem. **Also commercial.** Close Justin draft 1239.                                         |
| PR 1046 **Justin**                  | Discuss in team         | WebRTC streaming of `<video>`. Live biometric / meeting content. Draft, stale.                                                                                     |
| PR 1465                             | Discuss in team         | Parent forces a snapshot in a cross-origin iframe via postMessage.                                                                                                 |
| PR 1023                             | Discuss in team         | Inject recorder from another frame / custom `Window`. Changes the security origin story.                                                                           |
| PR 294 **Eoghan**                   | Reject with explanation | `window.top` / `window.top.document`. Cross-frame privilege grab. Six years stale.                                                                                 |
| PR 1873                             | Review individually     | Native `attributeFilter` on MutationObserver. Can drop sensitive attribute mutations _or_ drop the mutations masking depends on. Document the privacy implication. |
| PR 1373                             | Review individually     | Allow `maskTextClass`/`blockClass: null` to skip default class matching. Perf opt-out that disables a privacy default.                                             |
| PR 1726                             | Review individually     | `emitFromIframe` for nested iframes. More collection surface.                                                                                                      |
| PR 1534 **Eoghan**                  | Request clean-up        | Export `isBlocked`. Lets hosts implement their own policy; easy to misuse. Draft.                                                                                  |
| PR 1428                             | Request clean-up        | Canvas inside iframe/shadow. More pixels. Best of the cluster; rebase. Close 1413 and 1235.                                                                        |
| issue 1918                          | Discuss in team         | `inlineImages` encodes full natural resolution with no cap. Retention cost **and** high-res PII in screenshots.                                                    |
| issue 1913                          | Discuss in team         | `UNSAFE_replayCanvas` adds `allow-scripts`. Documented unsafe, still a footgun.                                                                                    |
| issue 1817                          | Discuss in team         | Rebuild may execute scripts. This repo already has the sandboxed-rebuild ADR; upstream issue is the public tracker for it.                                         |
| issue 1880 / issue 1659 / issue 111 | Discuss in team         | Record a subtree only. Can _strengthen_ privacy (less capture) and is commercially useful for widgets.                                                             |
| issue 1878                          | Reject with explanation | “Stealth” / captcha evasion. Do not help hide recording from the page or from the user.                                                                            |
| issue 1528                          | Discuss in team         | Sanitization vs sandbox. Same debate as the ADR.                                                                                                                   |

### Has commercial value

Session-replay vendors, Cloud, extension, and “can we sell this to a bank”
items. Privacy rows above that are also commercial are marked.

| ID                                                   | Bucket              | Why                                                                                                 |
| ---------------------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------- |
| PR 1914 **Eoghan**                                   | Discuss in team     | Heatmaps. Direct product feature.                                                                   |
| PR 1909 / PR 1908 **Justin**                         | Discuss in team     | Extension → Cloud upload and Chrome Web Store publish recovery.                                     |
| PR 1475 / PR 1848 **Eoghan / Justin**                | Discuss in team     | Asset capture. This is the fidelity gap every vendor hits (broken images, FOUC). Close Justin 1239. |
| PR 1652 **Eoghan**                                   | Discuss in team     | Large mutation-ordering refactor. Tests are good; blast radius is not a solo review.                |
| PR 1694 / issue 1547 / issue 1337                    | Review individually | Mutation throttle and snapshot perf. Smaller than 1652.                                             |
| PR 1448                                              | Request clean-up    | Worker package for canvas/off-main-thread. Stale.                                                   |
| PR 1149 **Yun** / issue 398 / issue 160 / issue 1560 | Discuss in team     | Session cutter / clip / merge events. Every hosted product needs this. Draft and huge.              |
| PR 1861 **Justin**                                   | Discuss in team     | Sequence IDs for Cloud ingest.                                                                      |
| PR 1900                                              | Discuss in team     | Dialog/prompt plugin. Completeness of “what the user saw.”                                          |
| PR 1897 / issue 1896                                 | Review individually | `:focus`/`:active` replay. Replay quality that buyers notice.                                       |
| PR 1336                                              | Review individually | Packer compression level. Storage cost.                                                             |
| issue 1918 / issue 1919                              | Review / Discuss    | Image payload size. Bandwidth and S3 bill.                                                          |
| issue 1785 / issue 1742                              | Review individually | Record bundle size.                                                                                 |
| issue 1672 / issue 1094                              | Discuss in team     | Chunked / paginated playback. Productized replay.                                                   |
| issue 419                                            | Discuss in team     | rrdom as an analytics engine. Strategic, not a bug.                                                 |
| issue 1701                                           | Review individually | Popover API. Modern UI fidelity.                                                                    |
| PR 1739 **Eoghan**                                   | Discuss in team     | Closed shadow DOM. Required for many design-system apps.                                            |
| issue 1671 / issue 1664 / issue 1778 / issue 1420    | Discuss in team     | “When is 2.0?” Trust and adoption.                                                                  |

---

## Core maintainer queue (Eoghan, Yun, Justin)

52 open PRs from core maintainers, listed separately from community
work. Default action is rebase, merge, or close. The 14-day community
clean-up template does not apply. Drafts are marked.

### Eoghan (`eoghanmurray`) — 29

Replay/record engine owner. Highest density of “this is the real product.”

| PR            | Bucket              | Notes                                                                | Flags                       |
| ------------- | ------------------- | -------------------------------------------------------------------- | --------------------------- |
| PR 1914       | Discuss in team     | Heatmap / click-track plugin.                                        | Impacts privacy, commercial |
| PR 1907       | Review individually | Replay mutation DOMException / rrdom swallow.                        |                             |
| PR 1877       | Discuss in team     | Changeset compress. Process, not product.                            |                             |
| PR 1871 draft | Discuss in team     | `inlineStylesheet` / `inlineImages` not deprecated. Ties to assets.  | Impacts privacy             |
| PR 1830       | Review individually | Canvas without `recordCanvas` must still affect layout. DIRTY.       |                             |
| PR 1784       | Review individually | Strip postcss from `record.js`. Bundle-size win.                     | Commercial                  |
| PR 1740       | Review individually | CDATA rebuild throw.                                                 |                             |
| PR 1739       | Discuss in team     | Record closed shadow DOM.                                            | Impacts privacy, commercial |
| PR 1730       | Request clean-up    | rrdom-to-html trim. Rare CLEAN status; still needs a why.            |                             |
| PR 1697       | Review individually | Video autoplay should not unfreeze the page.                         |                             |
| PR 1694       | Review individually | Mutation emission throttle.                                          | Commercial                  |
| PR 1673       | Obviously adopt     | Safer media play/pause. Pair with community 1688; close Justin 1462. |                             |
| PR 1653       | Request clean-up    | Micro perf. Fold into 1652 or drop.                                  |                             |
| PR 1652       | Discuss in team     | Mutation-ordering refactor. Strong tests, high blast radius.         | Commercial                  |
| PR 1534 draft | Request clean-up    | Export `isBlocked`.                                                  | Impacts privacy             |
| PR 1483 draft | Discuss in team     | `<link rel=stylesheet>` + mutations. Collides with 1917/1897.        |                             |
| PR 1480 draft | Discuss in team     | Hover rewrite via stylesheet mutation. Same collision.               |                             |
| PR 1477 draft | Reject              | Stale pre-commit prettier. Close; re-file repo-wide if wanted.       |                             |
| PR 1475       | Discuss in team     | Asset events. Successor to Justin 1239.                              | Impacts privacy, commercial |
| PR 1466 draft | Request clean-up    | History-change tests only. Land if they pass.                        |                             |
| PR 1322 draft | Request clean-up    | Failing CSS shorthand test. Make it an issue, not a red PR.          |                             |
| PR 1320       | Review individually | 500ms stylesheet timeout.                                            |                             |
| PR 1140       | Request clean-up    | Scrub-to-zero. Split unrelated pointer-event changes.                |                             |
| PR 1015 draft | Discuss in team     | Split monkeypatching into `rrweb-init.js`.                           | Impacts privacy             |
| PR 724        | Reject              | `__sn` / iframe id; unreproducible, mirror replaced it.              |                             |
| PR 661        | Discuss in team     | Rename `rrweb-player` → `rrweb-playback-ui`. 3.0.                    |                             |
| PR 558        | Reject              | Timestamp ordering; no reliable tests, later pipelines ate it.       |                             |
| PR 389        | Reject              | Destructor against the old snapshot repo. Redesign if still needed.  |                             |
| PR 294        | Reject              | `window.top`. Wrong isolation model.                                 | Impacts privacy             |

**Eoghan first:** merge 1673; review the replay cluster (1907, 1740, 1697, 1320, 1830, 1784, 1694); bring 1475/1739/1914/1652 to the team meeting; close 294/389/558/724/1477.

### Yun (`YunFeng0817`) — 1

| PR            | Bucket          | Notes                                                                                                                                                | Flags      |
| ------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| PR 1149 draft | Discuss in team | `@rrweb/cutter` + sync replayer. Huge, DIRTY, TODOs. Session clip is commercially real; this PR is not reviewable as-is. Split or close and re-file. | Commercial |

### Justin (`Juice10`) — 22

Cloud, extension, release plumbing, and several Codex-sized refactors.

| PR                          | Bucket           | Notes                                                                        | Flags                       |
| --------------------------- | ---------------- | ---------------------------------------------------------------------------- | --------------------------- |
| PR 1909 draft               | Discuss in team  | Extension upload to `api.rrweb.com`. Token on disk.                          | Impacts privacy, commercial |
| PR 1908                     | Discuss in team  | Chrome Web Store publish recovery. Pairs with 1909.                          | Commercial                  |
| PR 1892                     | Discuss in team  | Plugin dependency metadata / host-neutral `ReplayPlugin`. DIRTY.             |                             |
| PR 1891                     | Obviously adopt  | `master` → `main` leftover refs. Mechanical.                                 |                             |
| PR 1875                     | Request clean-up | Prefer minified CDN ESM. Docs; rebase.                                       |                             |
| PR 1874 draft               | Discuss in team  | Vite+ migration experiment. DIRTY. Close unless this is the 2.x tooling bet. |                             |
| PR 1861                     | Discuss in team  | Browser-client sequence IDs for Cloud.                                       | Impacts privacy, commercial |
| PR 1848 draft               | Discuss in team  | Browser-client next release + assets. UNSTABLE.                              | Impacts privacy, commercial |
| PR 1843                     | Discuss in team  | yarn → pnpm. 158k-line lockfile. Decide yes/no, don’t leave it open.         |                             |
| PR 1841                     | Request clean-up | Changelog backfill. DIRTY.                                                   |                             |
| PR 1839                     | Discuss in team  | Split snapshot utils. Codex-sized.                                           |                             |
| PR 1828 draft               | Discuss in team  | Next prerelease channel plan.                                                | Commercial                  |
| PR 1811 / PR 1810 / PR 1809 | Request clean-up | CI / changeset / fork-comment plumbing. One hygiene PR.                      |                             |
| PR 1792 / PR 1789           | Request clean-up | Turbo outputs / tsconfig bundler. Tiny, behind.                              |                             |
| PR 1790                     | Request clean-up | Privacy recipe docs. Author says unverified. Rewrite against the policy.     | Strengthens privacy         |
| PR 1732                     | Obviously adopt  | Long-term sponsor recognition.                                               |                             |
| PR 1462                     | Reject           | Media-target bug; superseded by Eoghan 1673 + community 1688.                |                             |
| PR 1239 draft               | Reject           | Asset events v1. Already pointed review at Eoghan 1475. Close it.            | Impacts privacy, commercial |
| PR 1046 draft               | Discuss in team  | WebRTC A/V streaming. Stale, huge. Close unless live video is a 2.x goal.    | Impacts privacy, commercial |

**Justin first:** merge 1891/1732; close 1239/1462; squash CI hygiene (1811/1810/1809/1792/1789); bring Cloud/extension/assets (1909/1908/1861/1848, plus Eoghan 1475) to the team meeting.

---

## Community PRs by bucket

The remaining ~86 PRs. Maintainer PRs live only in the section above.

### Obviously adopt (11)

Ship after rebase + CI.

| PR      | Notes                                                                        | Flags                                  |
| ------- | ---------------------------------------------------------------------------- | -------------------------------------- |
| PR 1712 | `console.log` → `warn`. **Already APPROVED by Justin and Eoghan.**           | Approved, unmerged                     |
| PR 1921 | `ignoreAttribute` tagName case. Tests + changeset. Fixes 1916.               | Waiting on review                      |
| PR 1906 | Regression tests only for CSS crash 1734/1692.                               | Waiting on review                      |
| PR 1905 | Omit iframe `srcdoc` on rebuild. Tests + changeset. rrdom already does this. | Strengthens privacy, waiting on review |
| PR 1904 | Console plugin `this` binding. Fixes Chrome extension crash 1772.            | Waiting on review                      |
| PR 1903 | `repository.directory` so npm README links resolve. Fixes 1738.              | Waiting on review                      |
| PR 1856 | “Who’s using rrweb?” logos. Verify the two names, then merge.                | Waiting on review                      |
| PR 1771 | Disable autocomplete on replay inputs.                                       | Strengthens privacy, waiting on review |
| PR 1769 | One-line: emit custom events when seeking. Fixes 1666.                       | Waiting on review                      |
| PR 1737 | `image.currentSrc` can be undefined. One line.                               | Waiting on review                      |
| PR 1802 | `querySelector` as untainted methods.                                        | Waiting on review                      |

### Review individually (29)

Worth a human read. Not a product fork.

**Correctness / CSS / replay**

| PR      | Notes                                                                           | Flags            |
| ------- | ------------------------------------------------------------------------------- | ---------------- |
| PR 1920 | Split `_cssText` on rule boundaries, not the middle of a rule. Related to 1692. |                  |
| PR 1917 | `adaptCssInTextMutations` player option. Hover rewrite on style text mutations. |                  |
| PR 1897 | More pseudo-classes on rebuild.                                                 | Commercial value |
| PR 1796 | Preserve class attribute text in `hoverElements` for `[class="…"]` selectors.   |                  |
| PR 1733 | `absolutifyURLs` edge cases. DIRTY.                                             |                  |
| PR 1718 | rrdom `oldChild` detach.                                                        |                  |
| PR 1711 | Inserting doctype.                                                              |                  |
| PR 1691 | Skip `setAttribute` when unchanged.                                             |                  |
| PR 1688 | Invalid media processing. Pair with Eoghan 1673.                                |                  |
| PR 1681 | `:hover` regex too large (1675).                                                |                  |
| PR 1641 | Preserve adopted styles when nodes are removed (virtual DOM).                   |                  |
| PR 1638 | Parent missing during record/playback.                                          |                  |
| PR 1635 | Iframes + custom elements in Chrome.                                            |                  |
| PR 1586 | Chrome `grid-template` inlining (1395).                                         |                  |
| PR 1357 | Inserted styles lost when moving elements.                                      |                  |

**Host-page hardening (untainted prototypes, leaks)**

| PR      | Notes                                                                                                               | Flags                           |
| ------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| PR 1814 | Untainted add/removeEventListener.                                                                                  |                                 |
| PR 1812 | Always use native `Proxy`.                                                                                          |                                 |
| PR 1770 | Iframe cleanup in `getUntaintedPrototype`.                                                                          |                                 |
| PR 1755 | Clear mutation buffer on iframe `pagehide`.                                                                         |                                 |
| PR 1791 | Iframe memory leaks. DIRTY. Related 1585/1628.                                                                      |                                 |
| PR 1633 | Untainted prototype access in Angular.                                                                              |                                 |
| PR 1356 | Native `setTimeout` under zone.js.                                                                                  |                                 |
| PR 1463 | Patched `toString` returns original. Detection-adjacent; still a correctness fix for apps that inspect native code. | Impacts privacy (weak: stealth) |
| PR 1873 | `attributeFilter`.                                                                                                  | Impacts privacy                 |
| PR 1373 | `null` mask/block class. Tiny and mergeable, but it is a privacy-default opt-out, so it still needs a privacy read. | Impacts privacy                 |
| PR 1726 | Nested iframe emit.                                                                                                 | Impacts privacy                 |
| PR 1336 | Compression level.                                                                                                  | Commercial value                |

### Discuss in team (8)

Community proposals that still need a product/privacy call. Maintainer
strategy PRs (assets, heatmaps, Cloud, pnpm, cutter) are in the maintainer
queue.

| PR      | Topic                                                                                 | Flags                           |
| ------- | ------------------------------------------------------------------------------------- | ------------------------------- |
| PR 1900 | Popup/dialog plugin. `prompt()` can hold PII.                                         | Impacts privacy, commercial     |
| PR 1800 | `allowedIframeOrigins`. Prefer this over 1679.                                        | Strengthens privacy             |
| PR 1642 | `blockElementFN`.                                                                     | Strengthens privacy, commercial |
| PR 1257 | `maskAttributesFn`.                                                                   | Strengthens privacy, commercial |
| PR 1164 | Option/radio/checkbox masking.                                                        | Strengthens privacy             |
| PR 1097 | Text mask → inputs.                                                                   | Strengthens privacy             |
| PR 1023 | Custom Window / inject from iframe. Preferable to Eoghan 294 if you need this at all. | Impacts privacy                 |
| PR 1465 | Force snapshot in cross-origin iframe.                                                | Impacts privacy                 |

### Request clean-up (24)

Ask for rebase + tests + changeset. Close if silent. Do **not** send this
template on maintainer PRs.

| PR                          | What to ask for                                                                                    |
| --------------------------- | -------------------------------------------------------------------------------------------------- | ------------------- |
| PR 1912                     | Placeholder masking. Tests are good; add a changeset and rebase.                                   | Strengthens privacy |
| PR 1745                     | Hidden-input masking. Fresher copy of 1610; add changeset and rebase.                              | Strengthens privacy |
| PR 1766                     | Replay iframe CSP. Add tests, changeset, browser-support note.                                     | Strengthens privacy |
| PR 1686                     | `stringifyRule` fallback. Needs a failing CSS-import test.                                         |
| PR 1681                     | `:hover` regex overflow. Tests exist; add changeset.                                               |
| PR 1638                     | Parent-missing recovery. Untested; needs an explanation.                                           |
| PR 1635                     | Chrome custom-element iframe. Needs a browser regression test.                                     |
| PR 1357                     | Moved styles. Isolate the fix; drop the `innerText` reflow cost.                                   |
| PR 1313                     | `hookSetter` recursion. Add a reproduction.                                                        |
| PR 1879                     | Svelte browser runtime. Likely superseded by merged 1901 — confirm, then close or rebase leftover. |
| PR 1768                     | Copilot timeout math. 27 files; needs a human to strip noise.                                      |
| PR 1748 / PR 1744 / PR 1709 | Broken docs links / guide wording. DIRTY. One docs PR can replace all three.                       |
| PR 1722                     | REPL script “security.” Chinese-only, no tests. Rewrite in English with tests or close.            |
| PR 1676                     | “Handle frames.” Labeled testcase needed.                                                          |
| PR 1656                     | Vitest CVE bump. DIRTY; refresh against current vitest rather than merging 1.6.1.                  |
| PR 1624                     | Iframe parent workaround. Needs a failing test.                                                    |
| PR 1616                     | Merge events. Draft. Needs design (see issue 1560).                                                |
| PR 1448                     | `rrweb-worker`. Rebase or extract the canvas-worker bugfix only.                                   | Commercial          |
| PR 1439                     | Smooth-scroll Y lag. Needs a test.                                                                 |
| PR 1428                     | Canvas in iframe/shadow. Best of the cluster; rebase. Close 1413 and 1235.                         | Impacts privacy     |
| PR 1392                     | Protocol URL regex. DIRTY, tiny.                                                                   |
| PR 1212                     | Mask selector/fn. Rebase onto privacy discussion.                                                  | Strengthens privacy |
| PR 815                      | `skipActivity` on `setConfig`. Testcase needed.                                                    |
| PR 1302 / PR 1300           | addList perf. Drafts. Fold into Eoghan 1652.                                                       |
| PR 1290                     | rrvideo Chrome launch options.                                                                     |
| PR 960                      | Custom event in checkout count. Draft, 4 lines, 2022.                                              |
| PR 863                      | Save/view snapshot scripts. Better as a recipe than a package dump.                                |
| PR 768                      | Dynamic inline-style URLs. Rebase onto current transform utilities.                                |

### Reject with explanation (14)

| PR                          | Reason to close                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------ |
| PR 1610                     | Exact older duplicate of 1745.                                                             | Strengthens privacy (the bug remains; keep 1745) |
| PR 1798                     | Weaker duplicate of 1688.                                                                  |
| PR 1735                     | Crash already handled by merged 1580 / 1600. Keep regression-only 1906.                    |
| PR 1679                     | Narrower than 1800 and does not validate senders.                                          | Strengthens privacy (keep 1800)                  |
| PR 1256                     | Superseded by 1800.                                                                        |
| PR 1413 / PR 1235           | Superseded by 1428. 1235 also mixes unrelated player changes.                              |
| PR 1259 / PR 1255 / PR 1238 | Dependabot against an ancient lockfile. Refresh in a new PR if the advisory still applies. |
| PR 1416                     | waiting-for-more-info, no author follow-up.                                                |
| PR 549                      | No info since 2021.                                                                        |

Try clean-up once on 1722 / 1768, then reject if silent.

---

## Duplicate / overlapping PR clusters

Resolve the cluster, don’t review every member.

| Cluster                     | Keep                                                                   | Close or fold                                                         |
| --------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Hidden input masking        | 1745 (after changeset)                                                 | 1610                                                                  |
| Cross-origin iframe origins | 1800                                                                   | 1679, 1256                                                            |
| Canvas in iframe/shadow     | 1428                                                                   | 1413, 1235                                                            |
| Asset capture               | Eoghan 1475 (and Justin 1848 if Cloud needs it)                        | Justin 1239                                                           |
| Invalid media targets       | community 1688 + Eoghan 1673                                           | Justin 1462, community 1798                                           |
| CSS crash “Unclosed string” | Regression tests 1906 (+ split-point fix 1920 if still needed)         | 1735 (already fixed on main)                                          |
| Hover / pseudo-class replay | Team picks 1897 / 1917 / 1480                                          | don’t land all three                                                  |
| Masking API                 | Privacy-at-capture policy in this repository, or a single upstream API | 1257, 1164, 1097, 1212, 1912 as separate knobs                        |
| Mutation perf               | 1652                                                                   | 1653, 1300, 1302                                                      |
| Docs link rot               | One new PR                                                             | 1748, 1744, 1709, 1903 (keep 1903 — it is package.json, not markdown) |

---

## Issues by bucket

289 issues cannot all be individually reviewed in a first pass. Bucket the ones
that change the product or the privacy story; apply a bulk rule to the rest.

### Obviously adopt (issue → known PR or trivial)

| Issue                   | Action                                                                   |
| ----------------------- | ------------------------------------------------------------------------ | ------------------- |
| issue 1916              | Merge PR 1921.                                                           |
| issue 1772              | Merge PR 1904.                                                           |
| issue 1738              | Merge PR 1903.                                                           |
| issue 1736              | Merge PR 1905.                                                           |
| issue 1666              | Merge PR 1769.                                                           |
| issue 1609              | Merge PR 1745 (not 1610).                                                | Strengthens privacy |
| issue 1315              | Merge PR 1771.                                                           | Strengthens privacy |
| issue 1680              | Land 1800’s allowlist (not 1679).                                        | Strengthens privacy |
| issue 1675              | Merge PR 1681 after changeset.                                           |
| issue 1734 / issue 1692 | Close against merged 1580/1600; keep tests 1906 and split-point PR 1920. |
| issue 874               | Has PR 1097; don’t close until the masking discussion lands.             | Strengthens privacy |

### Review individually (issues)

Repro-able bugs and small features with a clear owner.

| Issue                   | Notes                                                                     | Flags                                     |
| ----------------------- | ------------------------------------------------------------------------- | ----------------------------------------- |
| issue 1919              | Blocked images still inline-encoded.                                      | Strengthens privacy, commercial           |
| issue 1881              | Canvas mutations in same-origin iframes.                                  | Impacts privacy (more pixels), commercial |
| issue 1816              | `<select>` wrong during forward play, right on seek.                      |                                           |
| issue 1786              | UMD global inconsistency.                                                 | Commercial                                |
| issue 1785 / issue 1742 | Record bundle size.                                                       | Commercial                                |
| issue 1724              | Web-extension broken.                                                     | Commercial                                |
| issue 1720              | Cross-origin iframe blanks after parent fullSnapshot.                     |                                           |
| issue 1707              | Memory/CPU on `rel=preload` links.                                        |                                           |
| issue 1701              | Popover API.                                                              | Commercial                                |
| issue 1690              | Mobile DOM order.                                                         |                                           |
| issue 1667              | `background` shorthand expands empty. Related CSSOM bugs.                 |                                           |
| issue 1628 / issue 1585 | Stop-recording / iframe leaks. Pair with PR 1791/1770.                    |                                           |
| issue 1626 / issue 1567 | Adopted stylesheets missing from first full snapshot.                     |                                           |
| issue 1577 / issue 1590 | Duplicate cross-origin message listeners.                                 | Impacts privacy (duplicate recording)     |
| issue 1564              | Table alignment in replay.                                                |                                           |
| issue 1505              | `all: unset` expansion.                                                   |                                           |
| issue 1488 / issue 1385 | `maskInputFn` skipped.                                                    | Strengthens privacy                       |
| issue 1395              | Grid template areas. PR 1586.                                             |                                           |
| issue 816               | Strict CSP vs style mutation. 34 comments, still open.                    | Strengthens privacy                       |
| issue 423 / issue 1699  | Inline/blob workers vs CSP.                                               | Strengthens privacy                       |
| issue 88                | `removeChild` DOMException. Ancient, 17 comments; may already be PR 1907. |                                           |

### Discuss in team (issues)

| Issue                                             | Topic                                                                      | Flags                                        |
| ------------------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------- |
| issue 1918                                        | Cap `inlineImages` resolution.                                             | Impacts privacy, commercial                  |
| issue 1913                                        | `UNSAFE_replayCanvas` + `allow-scripts`.                                   | Impacts privacy                              |
| issue 1899                                        | Replay pre-process plugins.                                                | Commercial                                   |
| issue 1896                                        | More pseudo-classes. PR 1897.                                              | Commercial                                   |
| issue 1880 / issue 1659 / issue 111               | Record a subtree.                                                          | Impacts privacy (can strengthen), commercial |
| issue 1817                                        | Script execution on rebuild. Sandbox ADR.                                  | Impacts privacy                              |
| issue 1773 / issue 987                            | Remote control / MITM. **Recommend reject**, but confirm the product line. | Commercial, impacts privacy                  |
| issue 1671 / issue 1664 / issue 1778 / issue 1420 | 2.0 schedule. Write a public status, don’t leave four copies.              | Commercial                                   |
| issue 1644                                        | Fine-grained blocking. PR 1642.                                            | Strengthens privacy, commercial              |
| issue 1581                                        | Mask attributes. PR 1257.                                                  | Strengthens privacy, commercial              |
| issue 1563                                        | `maskAllText` flag.                                                        | Strengthens privacy                          |
| issue 1560 / issue 398 / issue 160                | Cut / merge / clip sessions.                                               | Commercial                                   |
| issue 1528                                        | Sanitize vs sandbox.                                                       | Impacts privacy                              |
| issue 1491                                        | CSS animation `currentTime`.                                               | Commercial                                   |
| issue 1337                                        | Full snapshot perf.                                                        | Commercial                                   |
| issue 1143                                        | Web Animations API.                                                        | Commercial                                   |
| issue 419                                         | rrdom as analytics.                                                        | Commercial                                   |
| issue 860                                         | Deferred / asset events. The assets PRs.                                   | Impacts privacy, commercial                  |

### Request clean-up (issues)

Need a reproduction, English summary, or a reduced test case. Use the issue
template; close after 14 days of silence.

Typical members (not exhaustive): 1824, 1727, 1713, 1650, 1608, 1595,
1558, 1514, 1473, 1232, 1192, 1075, 951, 377, 1658 (extension
“obfuscated code” complaint — ask for the exact file/build), 1622 (turbo on
M1), 1723 (`pauseAnimation` docs question).

Label `reproduction needed` already exists. Use it.

### Reject with explanation (issues)

| Issue                                                  | Close reason                                                                                                          |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- | --------------- |
| issue 1878                                             | Captcha/stealth evasion is out of scope and hostile to end users.                                                     | Impacts privacy |
| issue 1773 / issue 987                                 | Remote control / MITM is a different product. Point at cobrowsing research, don’t take the issue.                     | Impacts privacy |
| issue 1801                                             | WeChat mini programs / React Native are not DOM.                                                                      |
| issue 1606                                             | Recording JS execution is a profiler, not rrweb.                                                                      |
| issue 1048                                             | IE11.                                                                                                                 |
| Anything 2019–2021 with no repro and no recent comment | “Stale, please reopen with a reproduction on 2.0.0-alpha.18+.” Keep 88/816/419 until the matching discussion happens. |

### Bulk hygiene for the other ~180 issues

1. Auto-close **questions** that are really Slack/Discord (“how do I splice
   10s chunks”, “how to use in Vue”) with a link to the guide.
2. One **2.0 status** comment, then close the duplicates as “answered in 1671”.
3. One **privacy roadmap** comment pointing at the policy work, then close
   duplicate mask-attribute / mask-all-text / hidden-input threads once the
   chosen PRs merge.
4. Do not spend review time on Chinese-only reports with no HTML fixture.
   Ask for a reduced case; that’s request-clean-up, not a translation project.

---

## Overlap with privacy-at-capture in this repository

This working tree already contains privacy-at-capture:

- `packages/rrweb-snapshot/src/privacy.ts` — `placeholder` is a sensitive
  attribute; `input[type=hidden]` is protected; versioned policy; opt-in
  detectors moved to a plugin.
- `@rrweb/browser-client` defaults `maskAllInputs: true`.
- Sandboxed-rebuild ADR under `docs/adr/`.

Consequences for upstream intake:

- **1912, 1745, 1257, 1164, 1097, 1212, 1642** must be re-evaluated
  against the policy API, not merged as parallel knobs.
- **1790** privacy docs should be rewritten to the policy language, not the
  old `maskAllInputs` laundry list.
- **1817 / 1913** should be answered with the sandbox ADR, then either
  closed or turned into “implement the ADR on upstream `main`.”
- If privacy-at-capture is meant to become upstream `main`, land that
  first, then cherry-pick only the non-overlapping obviously-adopt PRs.

---

## PostHog fork review (posthog-js 3765 / 3766, as of 2026-07-15)

Read-only check of PostHog’s two trackers. 3766 is contribute-back (their
divergences → us). 3765 is downstream pull-in (our open PRs → their
vendored `packages/rrweb`). They last re-verified the fork grep on
2026-07-11 and merged four adoption PRs on 2026-07-15.

PostHog’s own rule: they do **line-by-line review, not blind cherry-pick**.
“Already in our fork” means the patch is in production posthog-js, not
that the git blob is identical.

### Follow-up after they shipped (checked 2026-09-04)

No second adoption batch. Tracker 3765 has no comments after 2026-07-11.
No later posthog-js PR cites 4128–4131 as a regression. What they did
change:

| After                        | Relates to                    | What they found                                                                                                                                                                         | What we should take                                                                                                                                         |
| ---------------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4129 review (same day)       | 1873                          | Shadow roots were not filtered (`bypassOptions`). Empty `[]` would observe no attributes.                                                                                               | Fold both into 1873 if it lands. No later attributeFilter bugfix.                                                                                           |
| 4131 review (Codex)          | 1697                          | Skipping unfreeze on autoplay still lets `checkoutEveryNth` / `checkoutEveryNms` take a full snapshot and unfreeze. Paul: PostHog does not use those options.                           | Real for vanilla rrweb. Guard checkout as well, or document the hole.                                                                                       |
| 4130 review                  | 1302                          | They almost diverged to `Set.delete`; reverted to upstream’s `has` → `delete` → `add` so re-syncs stay clean. Reorder is shallow (children stay put; emit deferral fixes parent/child). | Keep Eoghan/upstream shape. Comment that it is shallow.                                                                                                     |
| posthog-js 4325 (2026-07-30) | 1854                          | Safari-only UA was too narrow. iOS Chrome / WKWebView are WebKit and drop detached-iframe observers the same way.                                                                       | 1854 is already on `main`. If we touch keepalive, key off WebKit, not Safari. They still keep the iframe for page lifetime (their stop/restart divergence). |
| posthog-js 4697 (2026-08-31) | same `MutationBuffer` as 1302 | Empty-payload early return skips `addedSet` / `droppedSet` reset (add+remove in one task leaks DOM nodes). Not filed as a 1302 regression; still present in this tree.                  | If 1302 lands, take this reset-before-return as well.                                                                                                       |

Later rrweb hardening in posthog-js (4157 adoptedStyleSheets `NotAllowedError`, 4209 input-setter `Illegal invocation`, 4390 callback `errorHandler`, 4523 observer-init teardown, 4612 CSSOM/shadow/canvas) is separate work, not a walk-back of the July ports.

Batch 2 (1812, 1313, 1737, 1463, 558) was never executed. Those still sit as “already in fork” or “planned,” with no later production write-up.

### Already in their fork — still open upstream — adopt on that review

These are the ones we can treat as pre-reviewed. Promote to obviously
adopt (rebase + CI) unless a row below says otherwise.

| PR   | Author       | Our previous bucket                | Why PostHog’s review is enough                                                                          |
| ---- | ------------ | ---------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 1712 | pauldambra   | Obviously adopt (already APPROVED) | Their own two-line warn fix. Merge.                                                                     |
| 1802 | juliecheng   | Obviously adopt                    | In their fork. Untainted `querySelector`.                                                               |
| 1688 | juliecheng   | Review individually                | In their fork. Pair with Eoghan 1673; close Justin 1462.                                                |
| 1691 | juliecheng   | Review individually                | In their fork. Skip unchanged `setAttribute`.                                                           |
| 1711 | JonaszJestem | Review individually                | In their fork. Doctype insert.                                                                          |
| 1770 | heathdutton  | Review individually                | In their fork. Iframe cleanup in `getUntaintedPrototype`.                                               |
| 1769 | heathdutton  | Obviously adopt                    | High-trust; they listed it as PostHog-adjacent. One line.                                               |
| 1771 | heathdutton  | Obviously adopt                    | Same. Replay `autocomplete=off`.                                                                        |
| 1737 | QuentinLowe  | Obviously adopt                    | On their planned batch-2 stability list. One-line guard.                                                |
| 1812 | juliecheng   | Review individually                | Next on their batch-2 list after the July ports. Native `Proxy`.                                        |
| 1697 | eoghanmurray | Review individually (maintainer)   | Shipped in posthog-js 4131. Take the Set hoist. CheckoutEveryNth can still unfreeze; they skipped that. |
| 1633 | pauldambra   | Review individually                | Their own Angular untainted-prototype PR. Nudge/merge.                                                  |
| 1814 | megboehlert  | Review individually                | Their own. Untainted add/removeEventListener.                                                           |

### Shipped in posthog-js after a real review — not verbatim

| PR   | posthog-js PR | Verdict for us                                                                                                                                                 |
| ---- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1854 | 4128 (merged) | Already on upstream `main`. They diverged (page-lifetime keepalive) and later widened Safari → WebKit (4325).                                                  |
| 1302 | 4130 (merged) | 7-line `addedSet` order fix. Still a **draft** here. If it lands, also take the empty-payload buffer reset (their 4697; this tree still returns before reset). |
| 1873 | 4129 (merged) | Still needs a privacy review. Two bugs at port time: shadow roots; empty array. No later follow-up.                                                            |
| 1697 | 4131 (merged) | Near-verbatim plus a Set hoist. Checkout timers can still unfreeze; they ignored that because PostHog does not use checkout.                                   |

### In their fork — do not adopt from that fact

| PR                 | Why not                                                                                                                                                            |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 724                | We already reject (`__sn` / iframe id). Stale.                                                                                                                     |
| 1413               | Superseded by 1428.                                                                                                                                                |
| 1462               | Superseded by 1673 + 1688.                                                                                                                                         |
| 1791               | They **solved it differently**. Not their code.                                                                                                                    |
| 1825 / 1826 / 1806 | Closed unmerged upstream (2026-06-17). 1826 superseded by merged 1854. 1806’s backward-skip fix exists only on the closed branch; they may vendor that themselves. |

### Their own open PRs — nudge, but not a free merge

Need tests or are part of a cluster: 1635 (Chrome custom-element iframes),
1641 (adopted styles), 1686 (`stringifyRule`), 1755 (iframe `pagehide` —
they want this folded into a combined iframe-lifecycle PR with 1791).
1469 (bitmap errors) was on 3765 adopt-high; confirm it is still open.

### They explicitly declined (do not promote on their review)

1694 (mutation throttle — they already have SDK `MutationThrottler`;
upstream wraps the same `emit()` checkout uses). 1373 (`null` mask/block
class — unreachable under their hard-coded classes). 1356 (zone.js
`setTimeout` — CHANGES_REQUESTED, they have their own Zone path).

---

## Suggested first merges (upstream `main`, no strategy meeting required)

**Community**

1. **1712** (already approved by Justin + Eoghan). Decide 1656 the same day.
2. Approve+merge 1921, 1905, 1904, 1903, 1906 — all `REVIEW_REQUIRED`, no human review.
3. 1771, 1769, 1737, 1802, 1856 — same review state, authors are not waiting to revise.
4. **Already running in PostHog’s fork (posthog-js 3765):** 1688, 1691, 1711, 1770, 1812, 1633, 1814.
5. Stop. Hidden-input / placeholder masking (1745, 1912) need a changeset
   and a decision against privacy-at-capture. Cross-origin allowlisting is
   1800, not 1679. Invalid-media leftover 1798 should be closed. 1873 still
   needs a privacy review even though PostHog shipped a port.

**Maintainers, same day**

- Eoghan: merge 1673 and 1697 (PostHog already runs 1697); close 294/389/558/724/1477
- Justin: merge 1891/1732; close 1239/1462
- Yun: decide whether 1149 is split or closed
- Optional: land the 7-line 1302 `addedSet` fix instead of waiting on 1652, and take the empty-payload buffer reset PostHog shipped later

Then the team meeting (assets, heatmaps, Cloud/extension, closed shadow, 2.0).

---

## Other vendor forks (checked 2026-09-05)

The first evidence pass used PostHog’s public pull-in tracker. A second
pass walked **every still-open PR** against public production forks and
their own PRs. Vendor URLs below are the proof; upstream IDs are plain
numbers so this file does not create more cross-references.

Forks scanned: Mixpanel, Amplitude, Grafana (`@grafana/rrweb`, Faro
replay), New Relic, Sprig/UserLeap, LaunchDarkly (Highlight successor),
Highlight, Sentry, Datadog, Bugsee, browser-replay, Hanzo, rrweb-cloud.

| Upstream           | Vendor evidence                                                                                                                                                                            | What it proves                                                                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1688 / 1798        | [mixpanel/rrweb#10](https://github.com/mixpanel/rrweb/pull/10)                                                                                                                             | Mixpanel shipped the MediaInteraction `isSupportedMediaElement` guard. Their write-up cites 1798 (the weaker duplicate). Prefer 1688 + 1673.                         |
| 1691               | [grafana/rrweb#31](https://github.com/grafana/rrweb/pull/31)                                                                                                                               | Grafana independently re-implemented skip-unchanged `setAttribute` in rrdom `diffProps` (plus SVG NS + iframe `src` coverage). Open on their fork.                   |
| 1791               | [mixpanel/rrweb#8](https://github.com/mixpanel/rrweb/pull/8), [mixpanel/rrweb#12](https://github.com/mixpanel/rrweb/pull/12), [grafana/rrweb#41](https://github.com/grafana/rrweb/pull/41) | Mixpanel explicitly ported 1791 and then recursed iframe `contentDocument` so the mirror does not pin GC. Grafana has the same leak class (`IframeManager.reset()`). |
| 1755               | [grafana/rrweb#32](https://github.com/grafana/rrweb/pull/32)                                                                                                                               | Same stop-path: reset every `MutationBuffer` and empty the `mutationBuffers` registry.                                                                               |
| 1633               | [newrelic-forks/rrweb#8](https://github.com/newrelic-forks/rrweb/pull/8) (plus Amplitude 61 already listed)                                                                                | New Relic shipped a Safari-only port; the full patch froze their Angular app in Chrome.                                                                              |
| 1912               | [newrelic-forks/rrweb#19](https://github.com/newrelic-forks/rrweb/pull/19) (plus Mixpanel 18 / Datadog 1660)                                                                               | New Relic opened the same `maskInputValue` placeholder path. Closed unmerged.                                                                                        |
| 1739               | [amplitude/rrweb#102](https://github.com/amplitude/rrweb/pull/102), [highlight/rrweb#118](https://github.com/highlight/rrweb/pull/118)                                                     | Amplitude: closed-mode shadow mutations (`element.shadowRoot` is null). Highlight: Salesforce LWC / closed shadow. Same product need; 102 unmerged.                  |
| 1586 / 1395        | [amplitude/rrweb#126](https://github.com/amplitude/rrweb/pull/126)                                                                                                                         | Amplitude serializes `grid-template-areas` to fix mobile replay overlap. Unmerged.                                                                                   |
| 1641 / 1626 / 1567 | [amplitude/rrweb#101](https://github.com/amplitude/rrweb/pull/101), [amplitude/rrweb#133](https://github.com/amplitude/rrweb/pull/133)                                                     | Amplitude shipped inline `adoptedStyleSheets` in the full snapshot; 133 inlines them on mutation add too.                                                            |
| 1766               | [launchdarkly/rrweb#36](https://github.com/launchdarkly/rrweb/pull/36)                                                                                                                     | LaunchDarkly shipped optional replayer CSP (`cspContent` → meta). Same need, different API than this PR’s iframe CSP.                                                |
| 1707               | [PostHog/posthog-js#3667](https://github.com/PostHog/posthog-js/pull/3667), [UserLeap/rrweb#2](https://github.com/UserLeap/rrweb/pull/2)                                                   | Endless `rel=preload as=style` poll. PostHog shipped; Sprig/UserLeap ported that fix and cites this issue.                                                           |

Checked, no new 1:1 port of a still-open PR:

- Sentry `getsentry/rrweb` 2.43.2 — last documented upstream merge is older; `ignoreAttribute` is still exact lowercase (1921 not present).
- New Relic default branch does **not** contain 1921, 1737’s `currentSrc?.startsWith`, or 1802’s querySelector move. Their Angular work cites 1633 (above) and an older merged video path, not open 1688.
- Grafana 22 / 23 / 24 are cherry-picks of **already-merged** upstream 1865 / 1864 / 1854, not of the open queue.
- LaunchDarkly 36’s tag-casing work is SVG `tagMap` during rebuild, not 1921’s `ignoreAttribute`.
- OpenReplay / HyperDX / Zipy / Smartlook do not publish an rrweb fork that maps 1:1 onto this queue.
- Fingerprint hits on `isSupportedMediaElement`, `hoverElements`, `stringifyRule`, `callbackWrapper`, and `hookSetter` are upstream-main APIs, not ports of still-open PRs.

The board’s **Other vendors** pre-filter is this non-PostHog set.
