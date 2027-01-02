#!/usr/bin/env python3
"""Build the self-contained intake triage board from the newest snapshot.

    python3 docs/triage/build_board.py                 # writes index.html
    python3 docs/triage/build_board.py --artifact OUT  # also writes the claude.ai artifact page
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
# Checked-in upstream state, written by refresh.py. Exactly one is kept.
SNAPSHOT = max(ROOT.glob("snapshot-*.json"))
OUT_HTML = ROOT / "index.html"
# Buckets of the board as it stood at the last refresh, written by refresh.py.
# Rows that are new or in a different bucket get a badge and the Changed filter.
PREVIOUS = ROOT / "previous-buckets.json"

MAINTAINERS = {
    "eoghanmurray": "Eoghan",
    "Juice10": "Justin",
    "YunFeng0817": "Yun",
}

TRIAGE_RANK = {
    "merge-now": 0,
    "adopt": 1,
    "review": 2,
    "discuss": 3,
    "cleanup": 4,
    "close": 5,
    "reject": 6,
    "bulk": 7,
}

TRIAGE_LABEL = {
    "merge-now": "Merge now",
    "adopt": "Adopt",
    "review": "Review individually",
    "discuss": "Discuss in team",
    "cleanup": "Request clean-up",
    "close": "Close",
    "reject": "Reject",
    "bulk": "Bulk hygiene",
}

# Semantic overlay. Computed tags (who, draft, review state, GitHub labels)
# are added in assemble().
# Fields: triage, reason, notes, next, tags, downstream, related
PR = {}


def pr(
    number: int,
    triage: str,
    *,
    reason: str,
    next_step: str,
    notes: str = "",
    tags: tuple[str, ...] = (),
    downstream: str = "",
    related: tuple[int, ...] = (),
    message: str = "",
) -> None:
    PR[number] = {
        "triage": triage,
        "reason": reason,
        "notes": notes,
        "next": next_step,
        "tags": list(tags),
        "downstream": downstream,
        "related": list(related),
        "message": message,
    }


# --- Merge now: approved upstream, only the merge button is left --------
pr(1744, "close", reason="Fixed six broken relative links in docs/recipes. Justin approved on 2025-10-14, but GitHub now shows no changed files against main: the same link fixes are already there.", next_step="kevinvandijk: close with thanks; the links are fixed on main.", message="Thanks for this, and sorry it sat. The same link fixes are on `main` now, so this branch has no changes left to merge. Closing.")

# --- Adopt: small, correct, tested; one review and it can merge ----------
pr(1988, "cleanup", reason="Shadow DOM nodes queued before their host were dropped or recorded before it. Ported from PostHog at Eoghan's request on top of 1652, and everything Eoghan asked for is done. Checked on 2027-01-02: the fix works, but when comments or scripts are left out of the recording it loses some new shadow siblings that main records. The new tests also pass without the fix, and the format check fails.", next_step="roggernaut: post the review; then the author corrects the sibling lookup, adds tests that fail without the fix and runs Prettier.", notes="Moved from Adopt to Request clean-up on 2027-01-02. Privacy: in one order of steps, the PR records a new node and its text inside a blocked element with a shadow root, where main does not. In another, text in a shadow root under a masked element is recorded in clear. Main already leaks in nearby cases of both, so they need their own fix. A partial fix for the blocking exists, none yet for the masking. Eoghan's changes-requested review still blocks the merge.", tags=('posthog-backed',), downstream="Ported from PostHog/posthog-js 5244, where Eoghan asked the author to upstream the jump and the tests on top of 1652.", message="The fix works. One case still needs a change: when comments or scripts are left out of the recording, some new shadow siblings are lost. Could you correct the sibling lookup and add tests that fail without the fix?")
pr(1980, "cleanup", reason="Eoghan adds shared guidance for coding agents in AGENTS.md and a one-line CLAUDE.md that imports it. Docs only. Checked on 2027-01-02 with the real tools: the new root CLAUDE.md stops Claude Code from loading packages/rrweb-player/AGENTS.md, which 2083 added to main. The gh search command also finds no upstream PRs in a clone whose only remote is a fork.", next_step="roggernaut: post the review; then Eoghan updates from main, adds packages/rrweb-player/CLAUDE.md with @AGENTS.md and fixes the gh command.", notes="Moved from Adopt to Request clean-up on 2027-01-02. Both fixes were tested. Any later nested AGENTS.md needs its own one-line CLAUDE.md while a root CLAUDE.md exists. Small wording points: the file sends only human contributors to CONTRIBUTING.md, so agents may skip changesets and tests, and the low-to-zero comments rule has no exception for eslint-disable, @ts-ignore or @deprecated. No duplicate PR found.", message="Useful guidance to have. Since main now has packages/rrweb-player/AGENTS.md, could you update the branch, add a one-line CLAUDE.md next to it so its instructions still load, and make the gh search work from a fork clone?")
pr(1962, "cleanup", reason="Keeps status and timing for network rows without Resource Timing data and fixes issue 1942. Checked in Chrome on 2027-01-02: the basic fix works. Two things still need a fix: it rounds times, which 2033 removed elsewhere, and it reads XHR values at least 2.75 seconds late, so a reused or aborted XHR gets the wrong status and times.", next_step="roggernaut: post the review; then sean0407 stops rounding and copies the XHR values when the request finishes.", notes="Moved from Adopt to Request clean-up on 2027-01-02. It merges with main without a conflict, so nothing warns about the rounding. A tested patch for both points is available and works in Chrome 115 and 159. The author has not been active here since October 2026, so a maintainer may have to finish it. Safari and Firefox were not checked.", related=(1942,), message="The basic fix works in Chrome. Two things are left: the times are still rounded, which main stopped doing in #2033, and a reused XHR gets the status and times of its second request. There is a tested patch for both if you want it.")
pr(1950, "adopt", reason="In Firefox extension content scripts, hookSetter's setter-only descriptor made input values and checkbox state read undefined while recording and after stop(). The PR also passes the original getter and configurable: true. Checked on 2027-01-02 in a Firefox 151 content script: values read correctly again and stop() restores the native ones. Firefox page scripts and Chromium behave as before. Tests and a changeset are included.", next_step="Justin: give the final review and merge.", notes="Nothing to ask the author. Older bugs on main now also show in Firefox content scripts, where every value used to be undefined. Privacy, no open PR found: selecting a radio button records the values of blocked or ignored radios with the same name; a quick stop and restart with masking on can send one unmasked value to the new recorder (also in the 2086 notes). Privacy, open PRs exist: maskAllInputs leaves file names (2097) and checkbox and radio values (1972) in clear. Not privacy: a double quote in a radio name throws in the input handler. 1313 edits the same function for another bug and merges cleanly.", tags=('commercial',), related=(2086, 2097, 1972, 1313))
pr(1938, "cleanup", reason="The srcset backup branch in rebuild.ts did not check the attribute name, so an inlined img with srcset lost its other attributes (issue 1937, open). main still has the bug. Comes with a test that fails without the fix. Checked on 2027-01-02: it works, but in Safari images with a data: placeholder in src now replay as the placeholder.", next_step="SaintPepsi: send both src and srcset through the backup branch, as in the 2027-01-02 review.", notes="Moved from Adopt to Request clean-up on 2027-01-02. Reproduced in WebKit: a 76x96 image replays as the 1x1 placeholder. Chrome and Firefox are fine, and one extra condition fixes all three. The red CI run looks flaky and is too old to rerun, so check CI after the next push. Merge before 1475, which keeps the same bug. Seeking past a change that adds an inlined image already loses that change on main; 1737 stops that error.", related=(1937, 1475, 1737), message="The fix works. One case still needs a change: in Safari, an image with a data: placeholder in src now replays as the placeholder. Could src go through the backup branch too?")
pr(1810, "cleanup", reason="Justin's one-line CI change sets fail-on-error: false on the ESLint annotate step, so lint errors no longer fail the privileged workflow. Checked on 2027-01-02: the setting works, but the ESLint Report Analysis check that should still show the errors is posted on main's commit, so the PR shows nothing. Every red run checked has at least 587 errors from packages/cli, which has its own linter.", next_step="roggernaut: post the review; then Justin leaves packages/cli out of lint:report and keeps fail-on-error at its default.", notes="Moved from Adopt to Request clean-up on 2027-01-02. Leaving packages/cli out removes all 587 errors. The PR merges cleanly with main, so no rebase is needed. 44 of the 52 checks on main's commit 437e348c failed, all with at least 587 errors. web-extension, rrvideo and the plugins have no lint script, so their errors only show in this report; one run had 54 in web-extension. 2112 merges cleanly with this one.", related=(2112,), message="The setting works, but the check it relies on lands on main's commit and never on the PR. Most of the noise is 587 ESLint errors from packages/cli, which has its own linter. Could you leave that package out of lint:report instead?")
pr(1802, "adopt", reason="Moves querySelector and querySelectorAll from testableAccessors to testableMethods in @rrweb/utils. They are methods, so the accessor check always failed. Checked on 2027-01-02: on a clean page main creates two hidden iframes when a recording starts, and with this PR none. The median start time went from 10.9 to 7.7 ms. Nine lines with a changeset, no test yet.", next_step="juliecheng: merge main and add the test from the 2027-01-02 review.", notes="Correction: the iframes are created once per bundled copy of the utils, not on every call. Main's Safari path also leaves two of them in the page (tested with a Safari user agent, not real Safari). Rare regressions: a querySelector getter that throws can break the recording, and a Proxy around the shadowRoot getter can hide shadow content. No library is known to do this. CI has not run, and maintainers cannot push to the branch. 1934 and 1814 merge cleanly with it.", tags=('posthog-backed',), downstream="Already in PostHog's vendored rrweb.", related=(1934, 1814))
pr(1796, "cleanup", reason="Hover simulation in the replayer used classList, which drops repeated class names and breaks selectors like [class*=\"center aligned\"]. The PR edits the class text directly, and that works. Checked on 2027-01-02: its removal step also cuts :hover out of other class names, so md:hover:opacity-50 stays md:opacity-50 after one hover.", next_step="alailsonko: remove only the :hover that the replayer added, as in the 2027-01-02 review.", notes="Moved from Adopt to Request clean-up on 2027-01-02. Confirmed in Chromium; main does not have this problem. A one-line change fixes it. The removal test never hovers the grid, so it passes without the fix. The changeset is missing; a maintainer can add it. Goes well with 2060, which fixes the matching Tailwind selectors, in either order. 1480 is an older draft with another approach.", related=(2060, 1480), message="The fix for repeated class names works. One thing still needs a change: removing :hover also changes Tailwind classes such as md:hover:opacity-50. Could it remove only the :hover that the replayer added?")
pr(1732, "cleanup", reason="Justin's docs-only PR adding Sentry, StatCounter and Recordonce sponsor logos to the README and the 22 package READMEs. No code, empty changeset. Eoghan commented on 2026-12-04 that Statcounter was never a gold sponsor to his knowledge and that the list, written in 2025, needs a review. 2108 rewrites the same README.", next_step="Justin: check the sponsor list and tiers against Eoghan's 2026-12-04 comment, update, and land it after 2108.")
pr(1691, "cleanup", reason="rrdom diffProps skips setAttribute when the attribute already has that value, because Chrome drops insertRule rules when type=text/css is re-set on a style element. Comes with a rrdom unit test, a replayer test and a changeset. Eoghan reviewed on 2026-12-06: the idea is good, but the skip has to be narrowed to the style element's type attribute, because setting the same value is not always a no-op (re-setting a canvas width wipes the canvas). He opened pendo-io/rrweb#117 against this branch with that change and requested changes on 2026-12-07 pointing at it.", next_step="Author: merge pendo-io/rrweb#117 into the branch; Eoghan then merges this.", tags=("posthog-backed",), downstream="Already in PostHog's fork. Grafana independently re-implemented the same skip-unchanged setAttribute in rrdom (grafana/rrweb 31).", message="Eoghan's 2026-12-06 review: this is good, it just needs narrowing to the style element's type attribute, since re-setting some attributes is not a no-op (a canvas width wipes the canvas). He opened https://github.com/pendo-io/rrweb/pull/117 against your branch with that change. If you merge it, this can land.")
pr(1686, "cleanup", reason="stringifyRule read rule.styleSheet.href on an @import that had no stylesheet yet, which threw, so the CSS of an added style element was lost; main still has this in Chromium. Checked on 2027-01-02 with a recording and replay: the one-line fix works. But for a style element already on the page, an import that is still loading can now point to the wrong site or be ignored. There is no test.", next_step="roggernaut: post the review; then megboehlert keeps imports with full URLs while one is still loading and adds tests.", notes="Moved from Adopt to Request clean-up on 2027-01-02. A tested change exists and costs about 0.3 ms on a sheet of 5,000 rules. Chromium is the only tested browser where this PR changes recordings. Firefox still loses the CSS of a style element added with text while its import loads, and Safari was not checked. Separate bug on main: a loaded import in a subfolder whose sheet is empty or unreadable gets that folder twice in its URL. 1839 moves this line and needs the fix too.", tags=('posthog-nudge',), downstream="On PostHog's own open-PR nudge list.", related=(1839,), message="The fix works for added style elements. One case still needs a change: on a style element already on the page, an import that is still loading can now lose its full URL or its place. Could you keep imports as imports with full URLs while one is loading, and add a test?")
pr(1463, "cleanup", reason="While rrweb records, the native attachShadow check in older Stencil builds fails, and this three-line change makes it pass again. Checked on 2027-01-02 in Chromium on current main, without a real Stencil app: the fix works. The PR conflicts because patch() moved to packages/utils/src/index.ts, and it has no test.", next_step="colingm: move the change to patch() in packages/utils/src/index.ts and add a test, as in the 2027-01-02 review.", notes="Moved from Adopt to Request clean-up on 2027-01-02. On pages that freeze Function.prototype, the plain assignment makes rrweb lose its patch() hooks in the ES module build, so changes in some shadow roots are missed. Defining toString next to __rrweb_original__ avoids that. Stencil dropped its check in 4.19.0, so this helps sites on older builds. It does not solve 1878: Function.prototype.toString.call still shows the wrapper. If the author declines, a maintainer can port it with credit.", downstream="On PostHog planned batch-2 list; never executed.", related=(1878,), message="The fix still works on current main. patch() has moved to packages/utils/src/index.ts, so could you move the change there and add a small test? If you would rather not pick it up again, we can port it with credit to you.")
pr(1392, "cleanup", reason="Keeps chrome-extension:// and similar URLs in recorded CSS as they are; main puts the page address in front of them, which breaks them (issue 1391). Checked on 2027-01-02 in Chrome on current main: the one-character fix is right. The PR conflicts because the pattern moved to rrweb-snapshot/src/utils.ts, and it has no test.", next_step="navaneethsdk: move the change to URL_PROTOCOL_MATCH in rrweb-snapshot/src/utils.ts and add the test from the 2027-01-02 review.", notes="Moved from Adopt to Request clean-up on 2027-01-02. The cost is negligible and the default rrweb-snapshot suite passes with it on main. The PR is from January 2024 and maintainers can edit the branch. Small conflict with 2104, which changes the line right above. Merges cleanly with 2026. Protocols with a digit or dot, such as s3://, still get the page address in front, as before. Firefox and Safari were not checked.", related=(1391, 2104, 2026), message="The fix is right and the bug is still on main. The pattern has moved to packages/rrweb-snapshot/src/utils.ts, so could you move the change there and add a small test?")
pr(1290, "discuss", reason="Lets the rrvideo config file set browser launch options (issue 1289). Checked on 2027-01-02: the options reach the browser once the PR is rebased. The --no-sandbox crash in 1289 came from the old Puppeteer version and should be gone since rrvideo moved to Playwright. headless in the config file still does nothing on main, and Justin's draft 1951 adds that too. This PR conflicts with main and has no test.", next_step="Justin: choose between a general launchOptions and the separate options in 1951.", notes="Moved from Adopt to Discuss on 2027-01-02. Suggestion: let 1951 cover this and close 1290 with credit when it lands. If a general launchOptions is wanted, this PR needs a rebase, a test and one fix: it deletes launchOptions.headless from the caller's object, so a second call with the same options runs headless. Not tested as root on Linux. 1984 conflicts with it in cli.ts and index.ts.", related=(1289, 1951, 1984))

# --- Review individually ------------------------------------------------
pr(1984, "review", reason="rrvideo renders .mp4 frame by frame on a virtual clock through ffmpeg, with idle stretches rendered once after Eoghan's 2026-10-26 concern, and fixes the rrwebPlayer constructor bug that produced blank videos. Nine files, test, changeset, CI installs ffmpeg, MERGEABLE, checks green. Overlaps Justin's draft 1951.", next_step="Eoghan: re-review after the 2026-10-27 idle-frame commit and merge, unless the team picks 1951 instead.", related=(1951,))
pr(1982, "review", reason="Adds an opt-in cursor: { mode: 'state' } replayer option that draws the element's actual cursor (hand, I-beam, resize) from computed style, a built-in SVG pack, a CursorChange event, and fixes touch sessions hiding the cursor; includes tests, guide docs and a changeset. Eoghan requested changes on 2026-10-29 (plain SVGs instead of base64, changeset packages, extra setTimeout); the author answered all three with commits on 2026-11-04. Eoghan owes the re-review. Updated again on 2027-01-01 and mergeable.", next_step="Eoghan: re-review.", related=(1983, 2050))
pr(1978, "review", reason="Records and replays closed shadow roots by keeping the root from the attachShadow hook in a WeakMap, and adds record.registerShadowRoot for roots created earlier. Eoghan closed his own 1739 on 2026-10-25 in favor of this, contributed integration tests on 2026-10-26, and the author rebased over the 1971 teardown changes on 2026-10-28 and asked what else is needed. 20 files, MERGEABLE, checks green.", next_step="Eoghan: review the observer and shadow-dom-manager changes and the registerShadowRoot API, then merge.", tags=("impacts-privacy", "commercial"), downstream="Amplitude opened a closed-shadow mutation port (amplitude/rrweb 102, unmerged). Highlight has a Salesforce LWC / closed-shadow PR (highlight/rrweb 118).")
pr(1972, "cleanup", reason="Omits checked state for checkbox and radio inputs when input masking is on, in snapshots, mutations and input events, with tests. Eoghan requested changes on 2026-10-25 (also hide click and key targets on the input and its label) and on 2026-10-27 flagged the .svelte-kit files; drakonen pushed fixes that afternoon. Eoghan left one more note on mutation.ts on 2026-12-04. The branch now conflicts with main, two checks fail, the diff still deletes the committed packages/rrweb-player/.svelte-kit files, and there is no changeset.", next_step="drakonen: rebase onto main, move the .svelte-kit deletions to their own PR and add a changeset; then Eoghan re-reviews.", tags=("strengthens-privacy",), related=(1164,), message="To get this over the line: rebase onto main (it conflicts since 2.4.0), move the packages/rrweb-player/.svelte-kit deletions into their own PR, and add a changeset. Eoghan's 2026-10-25 request to also hide click and key targets on the input and its label, and his 2026-12-04 note on mutation.ts, are the open review points.")
pr(1966, "review", reason="Re-requests cross-origin iframe snapshots after the parent's full snapshot so the iframe does not go blank (#1720); four regression tests, changeset, mergeable. Eoghan left three questions on 2026-10-25 at 17:29; the author pushed a rework at 17:40 moving the request into IframeManager.addIframe but did not reply in the thread. Same approach as 1465, which has changes requested and no tests, so this is the better one.", next_step="Eoghan: re-review the 2026-10-25 rework; author replies to the double-snapshot question.", related=(1720, 1465))
pr(1934, "review", reason="Justin's rewrite of 1812 (closed): recover a native Proxy constructor via the shared iframe lookup so libraries that overwrite window.Proxy do not break stylesheet observers. Chromium and WebKit tests, changeset. Only Copilot comments so far (bound-function toString check, Safari iframe retention). It touches getUntaintedPrototype, which 1770 changed when it merged on 2026-12-05.", next_step="Justin: rebase onto main now that 1770 is in; then Eoghan reviews.", tags=("posthog-backed",), downstream="PostHog listed 1812 on their batch-2 list; this carries that fix forward.")
pr(1933, "review", reason="Eoghan's change stops emitting repeated text and attribute mutations for the same node while throttled or frozen, and reimplements the per-element mutation throttling from closed 1694. 14 files with changesets, docs and new tests, commits through 2026-10-27, MERGEABLE, checks green, no reviewer yet.", next_step="Justin: review the mutation.ts rewrite and merge.")
pr(1927, "review", reason="Justin's draft observes canvas APIs on same-origin iframe windows and serializes drawImage image arguments across realms, with a regression test (issue 1881). Still draft, never reviewed, and now conflicts after the 2.2.0 teardown rewrite. 1428 covers similar ground for canvas in iframes and shadow DOM.", next_step="Justin: rebase on the 1971 iframe observer structure, mark ready, and reconcile with 1428.", related=(1881, 1428))
pr(1897, "review", reason="Adds an opt-in hackCssPseudoClasses option to rebuild so :active, :focus, :focus-visible and :focus-within are mirrored as classes like :hover (issue 1896, open). Defaults keep current behaviour, has css and integration tests plus a changeset, rebased 2026-09-16. The author asked which option shape the maintainers prefer; no maintainer has answered.", next_step="Eoghan: review and answer the option-shape question (separate option vs extending hackCss).", related=(1896,))
pr(1875, "review", reason="Justin's docs change points CDN ESM examples at .min.js assets. Eoghan requested changes on 2026-06-12 (packages/record/README.md did not exist; remove the pinned-version note after the CDN backfill). Justin replied 'fixed' on 2026-06-18 and the README now exists on main, so the re-review is owed. The text assumes the .min.js backfill for older versions is done.", next_step="Eoghan: re-review and confirm the CDN backfill is complete before merging.")
pr(1830, "review", reason="Eoghan's fix so a <canvas> recorded without recordCanvas still carries its width and height at replay, otherwise it can collapse and break layout (lazysizes case). Comes with an rrweb-snapshot integration test, an image snapshot and a changeset. Main's rebuild.ts has no such dimension handling, so nothing merged covers it.", next_step="Justin: review and merge.")
pr(1748, "review", reason="Rewrites eight relative links in the root README to absolute github.com URLs so they work on npm. Justin replied on 2025-11-19 that every package README has the same problem and suggested fixing the npm repository link instead; the author asked on 2025-12-02 whether to do that here or in a new PR and has had no answer.", next_step="Justin: answer the author; either merge this root README fix or ask for the package.json repository link change instead.")
pr(1745, "close", reason="Adds hidden inputs to the maskAllInputs defaults so their values are masked (issue 1609, open, labelled bug and privacy), with a form fixture and updated snapshots. It is a byte-for-byte re-submission of 1610 to get fresh CI, so 1745 is the one to take. Eoghan commented on 2026-10-27 that hidden inputs should probably be masked even without maskAllInputs, like password fields; that scope call is still open and there is no changeset. 2097 now covers hidden and file inputs with tests and a changeset, and credits this PR.", next_step="drakonen: close in favour of 2097.", tags=("strengthens-privacy",), related=(2097, 1609))
pr(1740, "review", reason="Eoghan's fix for #1702: CDATA sections now record their textContent and rebuild as text nodes, because createCDATASection throws in HTML documents. Includes an SVG fixture test and is mergeable. main still records CDATA as empty and calls createCDATASection. The changeset has empty frontmatter and needs an rrweb-snapshot patch entry.", next_step="Justin: review and merge; Eoghan fills in the changeset.")
pr(1735, "review", reason="Strips empty declarations like 'border-top-style: ;' from rule.cssText so replay no longer throws CssSyntaxError Unclosed string (issue 1734). Has a changeset and a unit test. Eoghan assigned himself on 2026-11-06 and wrote on the issue (2025-09-15) that his 1322 proposal would fix the same thing. The changeset names @rrweb/record although the change is in rrweb-snapshot.", next_step="Eoghan: decide between this regex and the 1322 approach; if this one, have the author point the changeset at rrweb-snapshot.", related=(1322, 1734))
pr(1733, "close", reason="Fixes absolutifyURLs resolving relative url() paths against a hash-router base URL by stripping the fragment first. The same source change, split('#')[0], reached main through 1865 on 2026-06-05, and all 22 absolutifyURLs tests from this PR pass on main. The branch conflicts with main. kevinvandijk was assigned on 2026-12-04.", next_step="kevinvandijk: close with a pointer to 1865.", notes="Moved from Review to Close on 2027-01-02. The one extra left here is running the whole test group with a hash address, while main has a single test for it.", message="Thanks for this fix. The same change is now on main through #1865, and the tests from this PR pass there, so this one can be closed.")
pr(1718, "review", reason="In rrdom diffChildren, a mismatched node type replaced the old child and lost its nextSibling, so the loop ended early and dropped later siblings and styles. The PR inserts the new node before the old child instead and keeps the loop going, with a diff test. Eoghan asked for the real-world scenario on 2025-09-05 and the author answered the same day (Dark Reader extension). Has a changeset.", next_step="Eoghan: re-review now that the motivating scenario is explained.")
pr(1697, "review", reason="Eoghan's small recorder change with a changeset: when the page is frozen, MediaInteraction, StyleSheetRule, CanvasMutation, Font, Log, StyleDeclaration and AdoptedStyleSheet events no longer count as user activity that unfreezes it, so a looping background video cannot defeat freezing. Main still only exempts Mutation, so the merged 1673 (replay-side media safety) does not cover this. No test.", next_step="Justin: review the new exempt list and merge; ask for a test if the freeze semantics worry you.", tags=("posthog-backed", "posthog-shipped"), downstream="Shipped in posthog-js 4131 (near-verbatim plus a Set hoist). Checkout timers can still unfreeze.")
pr(1641, "review", reason="With virtual DOM, node removals run before adopted stylesheets are applied, so styles owned by a removed node are never stored and a later node that adopts them is unstyled. The PR caches the missed styles in a styleMap and applies them when a styleId is requested. Has a changeset, an event fixture and a replayer test; the types change is only a type alias extraction. Never reviewed.", next_step="Yun: review the replayer styleMap logic.", tags=("posthog-nudge",), downstream="PostHog wants tests. Amplitude shipped inline adoptedStyleSheets in the full snapshot (101) and has a mutation-add follow-up open (133).")
pr(1586, "review", reason="Adds replaceChromeGridTemplateAreas to rebuild grid-template-areas from rule.style when Chrome's cssText drops rows (Chromium bug 40227336). Replaces the closed regex PR 1396, has a changeset and unit tests, and has never been reviewed. main has no grid handling, so nothing merged covers it. Whether the Chromium bug is still live was not checked. Verified 2026-11-06: Chrome 152 serializes grid-template-areas, repeat() rows and the grid-template shorthand correctly, so the bug this works around is fixed in current Chrome; the value depends on how old a Chrome the team still supports.", next_step="Eoghan: decide whether the supported Chrome range still needs the workaround; close if not, otherwise review.", downstream="Amplitude rrweb 126 (unmerged) serializes grid-template-areas faithfully.")
pr(1373, "review", reason="Lets maskTextClass and blockClass be null so class matching is skipped for a perf win when only selectors are used. Eoghan called it great on 2024-04-13 and asked for a rebase; the author rebased on 2024-05-01 and nobody looked again. Two-line change with a changeset, MERGEABLE, but the TypeScript types were not widened to accept null.", next_step="Eoghan: re-review; ask for the option types to accept null before merging.", tags=("posthog-declined",), downstream="PostHog declined: unreachable under their hard-coded classes.")
pr(1322, "review", reason="Eoghan's draft holds only a failing test showing that CSSOM serializes a shorthand set from a CSS variable as empty longhands (w3c csswg-drafts 2515). 2052 now implements a fix for <style> elements; Eoghan wrote on 2026-12-01 that the work is being iterated there and pointed at this draft's <link> tests and regex.", next_step="Eoghan: close this draft once 2052 lands and its <link> test has moved there.", related=(2052, 1735))
pr(1320, "review", reason="Eoghan's replay fix: queueToResolveTrees puts a root tree first when another root depends on it, avoiding cascading requeues that hit the 500ms timeout on large table inserts. JonasBa flagged the O(n^2) unshift on 2023-10-09 and accepted the reasoning. Running at Statcounter since Oct 2023 (comment 2026-06-11), rebased 2026-06-26, but has no regression test and is not on main.", next_step="Justin: review and merge; ask Eoghan for a small fixture test if cheap.")
pr(558, "review", reason="Eoghan's 2021 PR that keeps event timestamps weakly ascending when mouse-move batching is interrupted. He rebased it onto 2.x on 2026-10-25, added record tests, a changeset and a quantitative note (2026-09-24) on the extra mouse-move events it produces, and fixed a rebase mistake on 2026-10-27. No maintainer has reviewed the 2026 version.", next_step="Justin: review the rebased PR and merge.", downstream="On PostHog planned batch-2.", related=(1475,), message="Eoghan's corpus analysis answers the open question from 2021: about 54% more mousemove events, same positions, negligible extra bytes. Needs a second maintainer review, then it can merge.")

# --- Discuss in team ---------------------------------------------------
pr(1996, "discuss", reason="Draft adding a crossOriginIframeTransport option (send and subscribe hooks) so an embedder can route recorder messages off window.postMessage. It changes who can carry cross-origin recording traffic and sits in the same area as Eoghan's 1991 origin-scoped iframe recording. No maintainer has commented since 2026-11-03, and most of the description is unrelated Electron PDF diagnostics.", next_step="Team meeting: decide whether a pluggable iframe transport belongs in core alongside 1991; ask the author to trim the description.", tags=("impacts-privacy", "security"), related=(1991,))
pr(1991, "discuss", reason="Eoghan's alternative to 1679: replaces recordCrossOriginIframes with origin-scoped collectFromOrigins (parent) and emitToOrigin (child), with docs and tests. Justin commented on the trust guidance on 2026-10-29, Eoghan noted minor versus patch on 2026-10-28 and asked on 2026-11-06 whether emitToOrigin should stop top-level emission. Competing designs and a security model question.", next_step="Team meeting: pick 1991 or 1679 as the cross-origin trust model and settle the version bump.", tags=("strengthens-privacy", "security"), related=(1679, 1800, 1256, 1726, 1996))
pr(1989, "discuss", reason="Draft that makes @rrweb/browser-client default maskInputFn to a bucketMasker so masked inputs no longer reveal exact length. roggernaut argued on 2026-10-29 that bucketing hides only one to two bits and proposed a constant placeholder plus inputKinds instead. This is a new masking default that overlaps the privacy policy work. drakonen is the assignee.", next_step="drakonen: take the bucketing versus placeholder question into the privacy policy discussion before continuing.", tags=("privacy-overlap", "strengthens-privacy"))
pr(1985, "discuss", reason="Justin's draft adds an agent takeover skill under .agents, .claude and .codex plus a CI job that tests it. No rrweb runtime change. Whether agent skill directories and their CI belong in the repo is a process decision for the team.", next_step="Team meeting: decide whether agent skills live in the repo; then Justin marks it ready.")
pr(1951, "discuss", reason="Justin's draft adds ffmpeg frame capture and an experimental compositor backend to rrvideo, 37 files with benchmarks and a new workflow. The smaller 1984 from a community author implements the same virtual-clock MP4 export, is ready for review, and Eoghan engaged with it on 2026-10-26. Two designs for one feature.", next_step="Justin: decide whether to close 1951 in favor of 1984 or rebase the compositor backend on top of it.", related=(1984,))
pr(1949, "discuss", reason="Makes rrweb-snapshot capture document and shadow-root adoptedStyleSheets into a new adoptedStyleSheets field on serializedNode and rebuild them, for direct rrweb-snapshot users (issue 1567, open since 2024). It changes the shared snapshot format in @rrweb/types and duplicates the AdoptedStyleSheet incremental path rrweb already uses, which Eoghan's 1987 (merged 2026-12-04) and 1641 also touch. Format changes need the team.", next_step="Team meeting: decide whether constructed stylesheets belong in the full snapshot format or stay on the incremental path.", related=(1567, 1641))
pr(1936, "discuss", reason="Justin's draft stops the web extension from recording inside cross-origin frames and sets recordCrossOriginIframes false, so frame content is not posted to window.parent where the host page can read it. Eoghan asked on 2026-09-08 whether each frame then becomes its own recording, and on 2026-11-06 whether frames could post straight to the extension instead of dropping child content. Both unanswered.", next_step="Justin: answer Eoghan on posting frame events directly to the extension, then take the draft out of draft or close it.", tags=("strengthens-privacy", "commercial", "security"))
pr(1917, "discuss", reason="Adds an opt-in adaptCssInTextMutations replayer option so consumers who pre-process recordings can skip the postcss :hover rewrite on style text mutations, with benchmarks showing a 9 second first-apply stall, a test and a changeset. Eoghan's open 1480 replaces the postcss rewrite with stylesheet mutation, which would remove the cost this knob works around, so the team should decide which lands.", next_step="Team meeting: decide whether 1480 lands first; if it does, close this, otherwise Eoghan reviews it.", related=(1480,))
pr(1914, "discuss", reason="Eoghan's new record-only click-track plugin for heatmaps, built on his external semantic-selector library. Justin reviewed on 2026-09-07 asking for the event types to move to @rrweb/types and for rrweb to be listed as a dependency; Eoghan has not answered. A new plugin package with a new third-party dependency is a team call, and the diff drags in .svelte-kit generated files and yarn.lock.", next_step="Eoghan: answer Justin's 2026-09-07 comments and drop the stray .svelte-kit files; team decides on taking the semantic-selector dependency.", tags=("commercial",))
pr(1912, "discuss", reason="Masks input and textarea placeholder attributes through maskInputValue when maskAllInputs or maskInputOptions is set, in snapshot and in attribute mutations, with an integration test. It extends the masking contract and overlaps the privacy policy work and 1257's attribute masking. No changeset, no maintainer comment.", next_step="Team meeting: decide placeholder handling inside privacy-at-capture together with 1257.", tags=("privacy-overlap", "strengthens-privacy"), downstream="Mixpanel shipped this. New Relic opened the same mask-placeholder change (closed unmerged). Datadog hides placeholders in their own recorder.", related=(1257,))
pr(1909, "discuss", reason="Justin's draft adds manual session uploads from the web extension to api.rrweb.com with a configurable base URL and bearer token stored locally; +3156 lines across 18 files with tests. Asked Eoghan for review on 2026-07-22 with no response. It sends recordings off the device, so the consent and endpoint design needs the team.", next_step="Team meeting: agree the extension upload and consent design, then Justin marks it ready for Eoghan's review.", tags=("commercial", "impacts-privacy"))
pr(1900, "discuss", reason="Adds two new plugin packages (popup-record and popup-replay) that record window.alert, confirm and prompt calls and the user's response, with tests, README, recipe and changeset. The author pinged Justin on 2026-09-16 with no reply. Adding plugins to the monorepo and the shape of the events are plugin-direction questions for the team.", next_step="Team meeting: decide whether new interaction plugins live in the monorepo; Justin answers the author either way.")
pr(1892, "review", reason="Justin moves plugins off a hard rrweb peer dependency: adds a host-neutral ReplayPlugin type to @rrweb/types, declares real runtime deps in each plugin's package.json, documents compatible hosts and adds a packed-package smoke test. The body lays out the options and picks no host peer. Copilot noted the smoke test still installs the monolithic host. No maintainer review. Justin documented the options and picked no host peer; no second maintainer has weighed in, so this is one maintainer's yes or no rather than a meeting.", next_step="Eoghan: agree or object to the no-host-peer contract Justin chose; if agreed, review the smoke test's dependency list and merge.")
pr(1874, "discuss", reason="Justin's draft experiment migrates formatting, linting and Vitest to Vite+ across 47 files, replacing Prettier and the legacy ESLint config and bumping the yarn packageManager. Eoghan asked on 2026-06-23 whether this is the alternative to Biome and Justin confirmed. It is a tooling direction choice for the team, not something a reviewer can decide.", next_step="Team meeting: choose between Vite+ and Biome for formatting and lint; Justin then finishes or closes the experiment.", tags=("maintainer-close",))
pr(1843, "discuss", reason="Justin's codex-generated migration from Yarn to pnpm across 46 files, plus CI browser install changes. Eoghan asked 'Is this a 2.0 PR?' on 2026-05-31 with no answer, and Justin's own review notes flag a webgl test that tests the wrong thing. main is still on yarn 1 and the branch conflicts. A package manager switch is a team decision.", next_step="Team meeting: decide whether to move to pnpm and when; Justin then regenerates the PR on current main.")
pr(1800, "discuss", reason="Adds an allowedIframeOrigins option so cross-origin iframe events are only accepted from and posted to listed origins instead of '*'. Copilot flagged a fail-open on empty allowlists and postMessage DOMExceptions when the parent origin is not listed; the author pushed once on 2026-03-16. Eoghan opened 1991 as an alternative with per-relationship collectFromOrigins and emitToOrigin and asked on 2026-11-06 for that to be reviewed instead.", next_step="Team meeting: pick between 1800's single allowlist and 1991's origin-scoped options, then close the other.", tags=("strengthens-privacy", "security"), related=(1991,))
pr(1730, "discuss", reason="Eoghan adds an rrdom-to-HTML serializer (document.ts, escape.ts) so a FullSnapshot plus mutations can be rendered statically without puppeteer, and wires it into packages/rrweb-cutter. The PR is based on the trim branch, not main, and the cutter package does not exist on main. No changeset, no review.", next_step="Eoghan: decide whether the trim/cutter branch lands in 2.x; if the rrdom toHTML method is wanted on its own, retarget it at main with a changeset.", tags=("commercial",), related=(1149,))
pr(1679, "discuss", reason="Adds a config option so cross-origin child frames postMessage to a specific parent origin instead of '*'. Justin approved on 2026-10-23 after rebasing it; Eoghan requested changes on 2026-10-28 only to flag 1991, his alternative that scopes both the send and receive side (collectFromOrigins / emitToOrigin), and to make the changeset a patch. Two competing designs for the same security hole.", next_step="Team meeting: pick 1679 (single parent-origin option) or 1991 (origin-scoped both ways); Eoghan drives.", tags=("strengthens-privacy", "security"), related=(1991,), message="Thanks for this. It is approved on the send side, and Eoghan opened #1991 to cover the receive side with the same shape (it carries your commits). We will decide between the two as one cross-origin trust model and come back here.")
pr(1642, "discuss", reason="Adds a blockElementFn callback so consumers can whitelist or block elements by arbitrary logic, with a changeset and tests. Labeled privacy. Eoghan asked on 2026-11-06 for a concrete use case and production evidence because the callback cannot be optimized like a selector. Branch is CONFLICTING.", next_step="Author: answer Eoghan's 2026-11-06 use-case question; team folds the callback idea into the privacy policy API.", tags=("privacy-overlap",))
pr(1480, "discuss", reason="Eoghan's draft replaces regex rewriting of :hover selectors in rebuilt CSS with programmatic mutation of the stylesheet after insertion, removing the postcss dependency on the replay side. It is an alternative to the postcss route and, per Eoghan's 2026-10-23 comment, a candidate fix for #1675 (regex too large) that 1681 patches narrowly. The checklist (eslint, virtual DOM path, caching, perf) is still open.", next_step="Team meeting: choose between the CSSOM approach here and 1681's selector filtering for #1675, then either finish this draft or close it.", related=(1681, 1675))
pr(1475, "discuss", reason="The assets and stylesheet-assets feature (new Asset event, captureAssets config, async stylesheet processing, replay asset manager), 106 files, labeled 2.1. Last review activity Eoghan 2025-02-20 and commits to 2026-06-18; CONFLICTING since. The parallel implementation on the next branch (1848) was closed on 2026-12-25, which leaves this as the only asset line.", next_step="Team meeting: decide whether assets ship in 2.x; if so Eoghan rebases this, if not close it.", tags=("commercial", "impacts-privacy"))
pr(1257, "discuss", reason="Sentry's billyvg adds a maskAttributeFn callback to rrweb-snapshot and the mutation observer so attributes such as placeholder can be masked. It is a new masking knob that overlaps the privacy policy API, and 1912 covers the placeholder case with a narrower change. Eoghan asked on 2026-11-06 whether it fixes #1581 (open, labelled privacy).", next_step="Team meeting: fold attribute masking into the privacy-at-capture design together with 1912 and #1581, then tell billyvg whether the callback shape survives.", tags=("privacy-overlap", "strengthens-privacy"), related=(1581, 1912))
pr(1164, "discuss", reason="Extends maskAllInputs to mask option text and the value attribute of option, radio and checkbox inputs. Yun requested changes on 2023-03-05 and said on 2023-03-19 he would merge once a radio leak in input mutations was fixed; the author fixed it on 2023-03-20 and rebased on 2023-07-07, then nothing until Eoghan added the privacy label and requested a review from drakonen on 2026-11-06. It changes the masking contract and overlaps the privacy policy work and drakonen's 1972, which omits checked state for masked checkbox and radio inputs.", next_step="Eoghan: fold this into the privacy-at-capture design together with 1972, and decide whether the author should rebase the 2023 branch.", tags=("privacy-overlap", "strengthens-privacy"), related=(1972, 1989, 1912))
pr(1149, "discuss", reason="Yun's draft adding a new @rrweb/cutter package (session cutting, branch pruning) and a SyncReplayer inside rrweb, about 8.8k lines across 48 files. Last merge from upstream 2025-09-16, still draft with open TODOs for tests, docs and interface tweaks. Whether a new package and a second replayer belong in the 2.x monorepo is a team decision, and the diff carries stray .svelte-kit generated files and yarn.lock changes.", next_step="Team meeting: decide whether @rrweb/cutter and SyncReplayer ship in 2.x; if yes Yun splits SyncReplayer into its own PR first.", tags=("commercial",))
pr(1097, "discuss", reason="Makes maskTextClass and maskTextSelector apply to input values and passes maskInputFn to the initial snapshot; cut down on 2023-12-08 to fix #874 only after a long review with Justin, Yun and billyvg. The last ping (2024-05-01) got no maintainer answer. It changes the masking precedence contract between text and input options, so it belongs with the privacy-at-capture design.", next_step="Team meeting: decide in the privacy policy design whether text masking rules apply to inputs, then ask the author to rebase or close.", tags=("privacy-overlap",), related=(874, 1096))
pr(1023, "discuss", reason="Adds a record() option to pass a custom Window (window.top, parent, or an iframe's contentWindow) so a third-party tag injected in an iframe can record the host page. Competes with 294 (always use window.top). Eoghan said in 2023-01 the core team should decide which model to adopt; nothing since. Branch conflicts.", next_step="Eoghan: bring 1023 and 294 to the team and pick one window model, then ask the author to rebase or close.", tags=("impacts-privacy",), related=(294,))
pr(960, "discuss", reason="Four-line draft from 2022 by former maintainer Yuyz0112 that counts Custom events toward checkoutEveryNth. The author opened it as a question (count all event types or only custom?); Yun preferred counting all events and Justin wanted it in 2.0 (2022-08-18). Nothing since, and the linked issues 958 and 763 are still open.", next_step="Team meeting: decide whether checkoutEveryNth and checkoutEveryNms count non-incremental events (issues 958, 763), then finish or close this draft.", related=(958, 763))
pr(661, "discuss", reason="Eoghan's 2021 PR renames packages/rrweb-player to rrweb-playback-ui across 29 files. It carries the upstream 3.0 label, Eoghan parked it in 2021 and called it a nice-to-have in 2025, and Justin proposed a different target (packages/playback-ui, @rrweb/playback-ui) on 2026-05-13. The current diff cannot land; the open question is the package name for the 3.0 layout.", next_step="Team meeting: pick the player package name for 3.0; Eoghan then closes this and opens a fresh rename.")
pr(294, "discuss", reason="Eoghan's 2020 PR makes rrweb record window.top when loaded inside a same-origin iframe. The design question (default to the top window, or let the caller pick a window as 1023 proposes) was raised in 2022 and Eoghan said in 2023 both would be good; nobody decided. Branch is CONFLICTING and a user asked for a decision on 2026-06-10.", next_step="Team meeting: pick between 294 (default to top) and 1023 (caller-supplied window), then Eoghan rebases the winner.", tags=("impacts-privacy",), related=(1023,))

# --- Request clean-up: the author owes something before review ----------
pr(1983, "review", reason="roggernaut's opt-in smoothCursor for the replayer (per-frame interpolation of the recorded cursor path). Eoghan requested changes on 2026-11-05: smooth.ts was too tightly coupled to play(), it should hook replayer events, and scroll should be its own PR. The smoothing now lives in a class that subscribes to replayer events, and smoothScroll moved to 2123 on 2027-01-01. +1203/-25 in 8 files, mergeable. Eoghan owes the re-review; the author's 2026-11-06 question about live mode is open.", next_step="Eoghan: answer the live-mode question from 2026-11-06 and re-review.", related=(2123, 1982))
pr(1975, "review", reason="Justin's follow-up to 1971 scopes recorder teardown per document and per recording: iframe unload cleanup, idempotent stop handlers, Safari constructor leases, cancellation of deferred iframe loads, canvas loop cancellation and shadow root rebinding. Rebased onto main and no longer conflicting; +1595/-174 in 14 files. A user measured on 2026-10-29 that 2.2.0 still grows with every iframe navigation and this branch keeps it flat. Assigned to Eoghan, no review on the new revision.", next_step="Eoghan: review the rebased branch.", tags=("commercial",))
pr(1954, "cleanup", reason="Public external timeline-marker API for rrweb-player. It now targets 2041's branch, so it sits on top of the player series and Svelte 5 (2058) and cannot land before them; the diff GitHub shows includes the whole stack. Eoghan requested changes on 2026-11-24 (ship it in a canary build first) and again on 2026-12-14, asking why timeline-index.ts guards against the same replay event appearing twice when he is de-duplicating events on the way in. 2073 stacks marker editing on this branch.", next_step="Justin: answer Eoghan's 2026-12-14 question on timeline-index.ts and publish the canary build; the merge itself waits on the player series decision.", tags=("commercial",), related=(2041, 2073, 2058), message="Two open points from Eoghan: his 2026-12-14 question on timeline-index.ts (is there a use case for the same replay event appearing twice, now that events are de-duplicated on the way in?), and his 2026-11-24 request to put this out in a canary build first.")
pr(1905, "cleanup", reason="Skips setting srcdoc when rebuilding an iframe so the browser's own load does not race rrweb's reconstruction (issue 1736). Eoghan requested changes on 2026-09-08 after the author's last push: when a sandboxed iframe has no contentDocument, srcdoc is the only content we have and dropping it loses the frame. No reply. Also carries two duplicate changesets. 2103 (merged 2026-12-23) stopped recording srcdoc when the iframe document is recorded, so this only matters for older recordings.", next_step="Author: keep srcdoc when the iframe has no recorded child document, drop the duplicate changeset, and reply to Eoghan.", related=(1736,), message="Thanks for picking this up. Eoghan's note above is the blocker: a sandboxed iframe without `allow-same-origin` has no `contentDocument`, so `srcdoc` is the only copy we have. Could you only drop `srcdoc` when `sandbox` is absent or includes `allow-same-origin`? Blanking it at record time, as Eoghan suggests, would also save storing the document twice.")
pr(1877, "cleanup", reason="Eoghan's docs-only PR collapses repeated empty dependency-bump entries in eight CHANGELOGs. The 2.2.0 release on 2026-10-24 rewrote those files, so the branch is CONFLICTING, and Eoghan's own body says the clean-up is not important after the fact.", next_step="Eoghan: rebase if still wanted, otherwise close.", tags=("maintainer-close",))
pr(1856, "cleanup", reason="Adds tracelane and peek to the README user list. Justin applied a suggestion on 2026-09-08 and asked for a logo mark with the name, sized like the others; the author applied the suggestion but has not answered the logo request.", next_step="Author: replace the square logos with wordmarks sized like the others.", message="Hi @harry-harish, Justin asked on 2026-09-08 for a logo mark with the project name on it, sized like the other logos in the list (the square one shows very large). Could you update the images? Then this can go in.")
pr(1839, "cleanup", reason="Justin's codex refactor splitting rrweb-snapshot utils.ts into shared, snapshot and rebuild modules with a compatibility shim. On 2026-05-20 Justin and Eoghan decided to defer it until the backlog of PRs touching utils.ts is cleared; Eoghan's 2026-06-05 checklist still has nine open PRs on that file. Copilot also flagged that the CSSImportRule type stops being exported.", next_step="Justin: rebase once the utils.ts PRs in Eoghan's 2026-06-05 list are merged or closed, and keep the CSSImportRule export.", related=(1735, 1733, 1686, 1586, 1483, 1475, 1356, 1164, 1097))
pr(1814, "cleanup", reason="Routes rrweb's on() helper through untainted EventTarget add/removeEventListener so monkey-patched frameworks cannot intercept it; main's utils still lack EventTarget support. Justin requested changes on 2026-09-08 and the author addressed them on 2026-10-02, but Justin's prettier suggestions (2026-10-23) and Eoghan's changeset fix (2026-11-06) are unapplied and Format Check fails.", next_step="Author: apply the three pending suggestions so Format Check passes; then Justin merges.", tags=("posthog-backed",), downstream="PostHog's own PR. In their fork.", message="This is close. Three suggestions are still unapplied: Justin's two prettier fixes from 2026-10-23 and Eoghan's changeset fix from 2026-11-06, and Format Check fails on them. Once those are in, Justin can merge.")
pr(1811, "cleanup", reason="Justin's CI change runs changeset status in the eslint and release workflows and bumps @changesets/cli. main already has @changesets/cli ^2.31.0, so the lockfile part is stale and the branch conflicts. The workflow fetches origin master, but the default branch is now main and on fork PRs origin is the fork (Copilot flagged this on 2026-06-01).", next_step="Justin: rebase, drop the lockfile bump, and fetch main from the upstream repo before running changeset status.")
pr(1766, "cleanup", reason="Adds a csp player option that sets the csp attribute on the replay iframe. That attribute is Chrome-only and gives a false sense of security elsewhere. Justin asked on 2026-01-02 for documentation of the limitation and guide entries; no reply in ten months. No test, and the branch conflicts.", next_step="Author: document browser support in guide.md and the player readme, add a test, and rebase; otherwise close.", downstream="LaunchDarkly rrweb 36 shipped cspContent as a meta CSP on rebuild — same product need, not this PR’s iframe attribute.", tags=("security",))
pr(1737, "cleanup", reason="One-line optional chaining on image.currentSrc in rebuild, which is undefined in virtual DOM mode and still crashes on main. Eoghan asked on 2025-09-17 for a test reproducing the scenario; the author only replied that virtual DOM mode triggers it (2025-09-30) and added no test.", next_step="Author: add the virtual-DOM rebuild test Eoghan asked for on 2025-09-17; then Eoghan merges.", tags=("posthog-backed",), downstream="On PostHog planned batch-2 stability list. Never executed as a later port.", message="Thanks for the fix. Could you add a test that rebuilds an img with rr_dataURL in virtual DOM mode (useVirtualDom) so the undefined currentSrc case is covered? With that, this can go in.")
pr(1711, "cleanup", reason="Makes rebuild insert a DocumentType node before an existing root element instead of appending it, with a unit test and changeset, to avoid HierarchyRequestError during replay. Eoghan asked on 2025-07-04 whether the out-of-order doctype in the test is a real recording or synthetic, since the real fix might belong at record time; the author never answered.", next_step="Author: answer Eoghan's 2025-07-04 question with a real recording or the record-time cause.", tags=("posthog-backed",), downstream="Already in PostHog's fork.")
pr(1676, "cleanup", reason="No description. The diff bundles four unrelated changes: treating <frame> like <iframe> in snapshot, mutation and replay; a new public replayEvent(index) API plus a FlushEnd emitter event; skipping the sandbox attribute when rebuilding iframes; and the 1624 document-append workaround. Labelled testcase needed; Eoghan asked for tests on 2025-09-17 and the author has not answered.", next_step="Author: split into one PR per change with a test and changeset each, starting with <frame> support.", related=(1624, 1720))
pr(1638, "cleanup", reason="Changes movedSet handling in the recorder so a moved node whose parent is in addedSet is not skipped, and makes the replayer keep resolve trees whose parent id is about to be added in the same batch. The title says tests will be added later and none were; the replay helper recomputes the full id set once per tree inside the loop. 1652 (merged 2026-09-17) and 1988 rework the same addedSet code, so the recorder change needs re-checking on main.", next_step="Author: rebase onto main, add a test that reproduces the missing-parent case, and compute the id set once per batch.", related=(1988,))
pr(1635, "cleanup", reason="Changes the Chrome blank-frame check in onceIframeLoaded so iframes whose custom elements are defined in the body get serialised; main still has the old condition. The 10-line change also drops the src === '' branch and gates on readyState, with only videos as evidence and no test. Changeset marks rrweb-snapshot as minor for a fix.", next_step="Author: add a snapshot test for an iframe that defines a custom element in its body, explain the dropped src === '' case, and make the changeset a patch.", tags=("posthog-nudge",), downstream="On PostHog's own open-PR nudge list.", message="Thanks for the fix. Could you add a test (an iframe that defines a custom element in its body) so we can see the case it fixes, note why the src === '' branch can go, and change the changeset to a patch?")
pr(1624, "cleanup", reason="Replayer workaround that skips appending a #document node to a parent that is not an iframe, which otherwise throws and blanks the replay (#1414, #1619). Yun said on 2025-01-15 the workaround looked fine and asked for a changeset (added) and the underlying scenario. Eoghan asked on 2025-02-04 for a recording that reproduces it, since the PR may hide a wrong parent id. No reply since. The same author re-includes this change in 1676.", next_step="Author: share a recording that reproduces the crash so Eoghan can judge whether the parent id is wrong on the record side.", related=(1414, 1619, 1676))
pr(1483, "cleanup", reason="Eoghan's 2024 draft generalising link rel=stylesheet mutation handling and fixing stylesheet href updates, built on 1437 (merged 2024-08-06). No commits since 2024-05-22, still draft, and it is one of the PRs Eoghan listed on 2026-06-05 as touching rrweb-snapshot utils.ts and blocking 1839. It needs a rebase onto 2.2 before anyone can review it.", next_step="Eoghan: rebase onto main and mark ready, or close it in favour of 1475.", related=(1475, 1839))
pr(1469, "cleanup", reason="Wraps createImageBitmap in callbackWrapper so a throwing bitmap goes to errorHandler instead of an unhandled rejection. Eoghan asked on 2024-05-03 whether the CI failure was related; no answer in two years. main still awaits createImageBitmap bare, so the fix is still relevant.", next_step="Author: rebase, confirm the test failure is unrelated, and add a changeset.", tags=("posthog-nudge",), downstream="On PostHog 3765 adopt-high; confirm still open and still wanted.")
pr(1465, "cleanup", reason="Parent frame posts a message to cross-origin child iframes so they take a full snapshot whenever the parent does. Eoghan requested changes on 2024-05-09 (duplicate snapshot risk, needs tests), Justin asked for a test on 2024-07-25, and the author said on 2024-08-01 the tests were still to be written. Labelled testcase needed; nothing since.", next_step="Author: add the cross-origin iframe test Justin described on 2024-07-25 and re-request review.", message="Eoghan's 2024-05-09 review and Justin's 2024-07-25 note still stand: this needs a test for a cross-origin child iframe re-snapshotting when the parent does, and a guard against double snapshots. If you can add that we will pick the review back up; otherwise we will close it and you can reopen with the test.")
pr(1439, "cleanup", reason="Changes throttle() to shallow-copy event args and clear a one-shot timeout, claiming scroll targets are lost on mobile smooth scrolling. Eoghan asked three times (2024-04-09 and 04-11) why the transformation is needed when the closure already holds args; the last question was never answered. The spread copies an Event into a plain object, which drops its prototype, and there is no test.", next_step="Author: explain the failing scenario with a reproduction and a test, or close.")
pr(1428, "cleanup", reason="Records canvas elements inside same-origin iframes and shadow DOM, with sampling all mode, ShadowDomManager integration and tests; resolves open issues 1081 and 1412 and is the most complete of three attempts (1413 and 1235 are the others). Only a community approval (okejminja, 2024-09-05); Justin is assigned but has not reviewed, users asked for progress in November 2024, and the author has been silent since April 2024. The 2.2.0 canvas manager rewrite and Justin's draft 1927 (iframe canvas drawImage) mean it needs a rebase before review.", next_step="Justin: decide whether to rebase 1428 onto the 2.2.0 canvas manager yourself or ask the author, and close 1413 and 1235 in its favour.", related=(1413, 1235, 1927, 1081, 1412))
pr(1357, "cleanup", reason="Fixes CSSStyleSheet.insertRule() styles being lost when the rrdom diff moves a style element (issue 1344). Eoghan requested changes on 2024-05-08: the branch picked up unrelated commits and eslint fails. The author promised a clean branch but never pushed it, and billyvg reported a differ perf regression from innerText reflow (2025-01-06). Yun was asked to judge the rrdom approach and has not.", next_step="Author: push a clean branch with only the insertBefore fix, switch innerText to textContent, then ask Yun to review the rrdom approach.", related=(1344,), message="Thanks for sticking with this. To get it reviewable: push a branch with only the insertBefore fix (Eoghan's 2024-05-08 request), switch innerText to textContent so the differ does not reflow (billyvg's 2025-01-06 regression), and then Yun can look at the rrdom approach.")
pr(1356, "cleanup", reason="Routes setTimeout, addEventListener and requestAnimationFrame in record code to the pre-zone.js natives so Angular change detection does not loop at 100 percent CPU. Justin requested changes on 2023-12-01 asking for a guard against future accidental use of the patched setTimeout; the author answered on 2023-12-05 with renames and fixes but no guard, and added an rAF commit in May 2024. Since then 1328 removed the rAF loop, 1971 rewrote observer.ts and the managers, and 1633 (merged 2026-10-26) added a Zone.__symbol__ helper in @rrweb/utils that this should reuse, so the branch needs a rebuild before a re-review is useful.", next_step="Author: rebase onto 2.2.0, drop the rAF commit, and build on the angularZoneUnpatchedAlternative helper from 1633.", tags=("posthog-declined",), downstream="PostHog declined: they have their own Zone path.", message="Justin's 2023-12-01 request for a guard against accidental use of the patched setTimeout is still open. Since then #1633 landed an angularZoneUnpatchedAlternative helper; please rebase onto 2.2.0, drop the rAF commit, and build on that helper so the two approaches do not diverge.")
pr(1336, "cleanup", reason="Lets callers pass fflate ZlibOptions to pack() to control compression level (issue 1335, open), with a test. The patch targets packages/rrweb/src/packer, but the packer now lives in packages/packer and PackFn is exported from @rrweb/types, so the PR has to be redone against the new layout and needs a changeset.", next_step="Author: redo the change against packages/packer and the PackFn type in @rrweb/types, add a changeset.", related=(1335,), message="Thanks, the idea is fine. The packer moved to packages/packer and PackFn now lives in @rrweb/types, so could you redo the change there, keep the test, and add a changeset?")
pr(1313, "cleanup", reason="Guards hookSetter against re-hooking the same property with a __hooked__ marker, for open issue 731 (too much recursion). Eoghan asked on 2023-10-06 to use an rrweb-branded marker name like __rrHooked and the author never replied. Main's hookSetter is unchanged, so the fix is still relevant and the branch is MERGEABLE.", next_step="Author: rename the marker as Eoghan asked on 2023-10-06, restore the deleted comment, add a changeset; then Eoghan reviews.", downstream="PostHog batch-2 candidate; no later production write-up.", related=(731,))
pr(1212, "cleanup", reason="Adds customMaskTextRule, an array of selector plus maskFn pairs that takes priority over maskTextSelector and maskTextFn. Eoghan asked on 2023-10-13 whether merged 1310 (maskTextFn receives the element) already covers the need; no reply in three years. It is also a new masking knob that overlaps the privacy policy work. Branch conflicts.", next_step="Author: say whether 1310 covers the use case; otherwise fold the request into the privacy policy discussion and close this.", tags=("privacy-overlap",))
pr(1140, "cleanup", reason="Eoghan's 2023 replayer change to render the full snapshot synchronously when scrubbing to time zero, with three changesets. Justin said on 2023-03-03 it looked good once tests pass; Eoghan's last push on 2023-04-13 adjusted expected event counts and asked whether that was right. No activity since and the branch is three years behind main.", next_step="Eoghan: rebase onto main and settle the replayer test expectations, or close if the scrub-to-zero behaviour is no longer wanted.")
pr(815, "cleanup", reason="Makes setConfig({skipInactive: true}) start fast-forwarding immediately instead of waiting for the next incremental event. Labelled testcase needed; Justin asked on 2022-03-13 for a failing test and the author never answered. main's setConfig still lacks this, so the idea is alive but the PR owes a test and a rebase.", next_step="Author: add a failing-then-passing test and rebase, or the team closes it.", message="Hi @troglotit, Justin asked in March 2022 for a test that fails before this change and passes after it. If you still want this in, could you add that test and rebase onto main? Otherwise we will close it.")
pr(768, "cleanup", reason="Absolutifies url() values inside per-property style mutations (the styleDiff path), which main still emits raw. Eoghan requested changes on 2022-02-22 (call absoluteToStylesheet directly, drop the binary test images) and the author never answered. Assigned to Eoghan; branch is CONFLICTING against the rewritten mutation.ts.", next_step="Author: rebase onto main, apply Eoghan's 2022-02-22 review (absoluteToStylesheet on newValue, remove the PNG fixtures), then Eoghan re-reviews.", message="Eoghan's review still stands and the branch is years behind main. If you want to keep this, please rebase it onto the current transform utilities; otherwise we will close it and you can open a fresh PR.")

# --- Close (superseded, landed, stale) or reject (declined on merit) -----
pr(1879, "close", reason="Fixes the rrweb-player dist bundling Svelte SSR stubs (#1872). That issue was closed on 2026-07-16 by 1901 (vite config change), so this is superseded.", next_step="Justin: close as superseded by 1901.")
pr(1873, "reject", reason="Adds an attributeFilter record option passed straight to MutationObserver.observe to skip style attribute churn. Eoghan said on 2026-09-21 he is leaning wontfix because a filter hides newly added attributes and is hard to document safely, and pointed to 1933 (collapsing throttled style mutations, open) as the fix for the underlying cost. No wontfix label yet and the author has not replied.", next_step="Eoghan: close as wontfix pointing at 1933, or label it so.", tags=("posthog-shipped",), downstream="Shipped posthog-js 4129. At port time: shadow roots were not filtered; empty [] observed no attributes. No later attributeFilter bugfix.", related=(1933,), message="Thanks for the detailed numbers. We're leaning towards not adding attributeFilter as a record option: any filter stops us seeing newly added attributes, and that gap is hard to document safely. Could you try #1933's per-element throttling on your noisiest site and share CPU numbers? If that covers your case we'll close this one.")
pr(1798, "close", reason="Guards MediaInteraction replay against non AUDIO/VIDEO targets (lottie player pause). Duplicate of Justin's 1462 and covered by 1673, merged 2026-10-26, which wraps play/pause in try/catch so the replay no longer throws. Verified 2026-11-06: main's record handler drops non-media targets and the replayer catches play/pause errors, so this guard would only change a warning into a debug message.", next_step="Justin: close pointing at 1673.", downstream="Mixpanel rrweb 10 cites this PR as the upstream they shipped.", related=(1462,), message="Closing: #1673 merged on 2026-10-26 and makes the replayer safe against play/pause on a non-media target, and #1688 carries the record-side guard. Thanks for the report and the patch.")
pr(1726, "close", reason="Adds an emitFromIframe flag so a middle iframe can emit locally while collecting from child iframes. Proof of concept with no tests; pauldambra and Justin (2025-09-05) asked for tests and were unsure about the flag and naming. 1991 replaces the single switch with collectFromOrigins and emitToOrigin, which covers this nested case with origin scoping. Verified 2026-11-06: under 1991 a middle frame that sets collectFromOrigins without emitToOrigin emits locally and collects from its children, which is exactly this flag's case.", next_step="Justin: close pointing the author to 1991 and ask them to confirm it covers the host-without-rrweb case.", related=(1991,))
pr(1722, "reject", reason="Rewrites the dev-only repl.js injection with a single debounced timer across all frames, a fixed one-second sleep, and adds --disable-web-security to the repl browser. The shared debounce drops injection into child frames, which the script exists to record, and the description is Chinese-only with no motivating bug. No maintainer response since 2025-08.", next_step="Eoghan: close; invite a narrower PR if a specific repl failure can be shown.")
pr(1709, "close", reason="Renames the guide's install sections to Option 1/2 and tells readers to fall back to the rrweb@1.1.3 CDN build because the 2.x links did not work. Eoghan noted on 2025-06-26 that the guide would be fixed by 1704 (umd folder), which merged 2026-02-13 and restored the CDN paths, so the fallback advice is now wrong.", next_step="Eoghan: close with a note that 1704 fixed the CDN links.")
pr(1688, "close", reason="Guards MediaInteraction replay against non-media targets and skips blocked media elements. Eoghan said on 2026-10-26 that 1673 covers the replay crash and 1673 merged the same day with try/catch around pause and play in the media manager. He routed the remaining idea (not emitting media events for blocked elements) to the blockClass/blockSelector work. Verified 2026-11-06: main's record handler already drops events whose target is not an HTMLMediaElement, and the replayer wraps play and pause in try/catch, so both halves are covered.", next_step="Eoghan: close with thanks, pointing to merged 1673 and the blocking work for the blocked-media case.", tags=("posthog-backed",), downstream="Already in PostHog's fork. Mixpanel shipped the same MediaInteraction guard (their write-up cites 1798).")
pr(1681, "reject", reason="Rewrites the postcss-hover-classes plugin to prefilter :hover selectors and use a WeakSet, claiming to fix the regex-too-large error in issue 1675. Eoghan reviewed on 2026-10-25, could not reproduce any improvement on the included test or the 1675 example, said 1480 is the better fix because it avoids postcss and regex entirely, and said he will close; the author acknowledged on 2026-10-26. The WeakSet half landed through 2084 on 2026-12-18.", next_step="Eoghan: close as announced, pointing to 1480.", related=(1480, 1675), message="As Eoghan noted on 2026-10-25, we could not reproduce an improvement with this change on either test case, and #1480 removes the regex path entirely. Closing unless you can share a reproducible example where this helps.")
pr(1653, "close", reason="Eoghan's bridging refactor between 1543 and 1652 that drops isParentRemoved in favour of direct Set lookups. 1652 merged 2026-09-17 and main already does removesSubTreeCache.has(parentNode) directly, so nothing is left.", next_step="Eoghan: close.", tags=("maintainer-close",))
pr(1616, "reject", reason="Draft utility to merge events within a time window for #1560. Eoghan said on 2025-02-06 that it does not solve #1560 and that he plans a record-time mutation rate limit instead. No author reply since.", next_step="Eoghan: close with a pointer to the rate-limit plan.", related=(1560,))
pr(1610, "close", reason="Adds hidden: true to the maskAllInputs preset and a hidden key to MaskInputOptions, for issue 1609 (labeled bug and privacy). No maintainer has commented. The change is one line each in snapshot and record plus stale 2024 snapshot files, no changeset, and no test asserting the value is masked. Whether maskAllInputs should cover hidden inputs by default belongs with the privacy policy work.", next_step="Close in favour of 2097, which covers hidden and file inputs with tests.", tags=("strengthens-privacy",), related=(2097, 1609))
pr(1534, "close", reason="Eoghan's 2024 speculative draft wraps record in packages/record to remember the options and exports a public isBlocked(node) built on them. The diff calls utils.isBlocked without importing utils, so it does not compile as-is, and Eoghan himself questioned whether record.utils should be exposed at all. Whether and how to expose a blocking predicate belongs to the privacy policy API design.", next_step="Eoghan: close the draft and carry the public isBlocked requirement into the privacy-at-capture API discussion.", tags=("privacy-overlap", "maintainer-close"))
pr(1477, "close", reason="Draft adding a husky pre-commit hook that runs prettier on staged files, plus an unrelated yarn.lock change. Justin asked on 2024-05-16 why not lint-staged and Eoghan said on 2024-05-20 to try that first. Nothing since; main has no husky hook at all.", next_step="Eoghan: close; Justin's 2072 is the replacement.", tags=("maintainer-close",))
pr(1466, "close", reason="Eoghan's 2024 draft adds one integration test showing absoluteToDoc follows history.replaceState, and exports absoluteToDoc from rrweb-snapshot only so the test can call it. It was prompted by a suspected bug that could not be reproduced, Eoghan said there is no rush, and nothing has moved since 2024-05-02. A public export added for a test of a non-bug is not worth carrying.", next_step="Eoghan: close the draft.", tags=("maintainer-close",))
pr(1462, "close", reason="Justin's guard in MediaManager.mediaMutation to skip non AUDIO/VIDEO targets ('pause is not a function'). 1673 merged 2026-10-26 wraps play/pause in try/catch in the same manager, so the replay no longer throws for this case. Also duplicated by 1798. Verified 2026-11-06: main guards the record side (instanceof HTMLMediaElement) and the replay side (try/catch).", next_step="Justin: close as covered by 1673.", tags=("maintainer-close", "posthog-in-fork"), downstream="In PostHog fork — do not adopt from that fact.", related=(1798,), message="Closing: #1673 merged on 2026-10-26 and covers this.")
pr(1448, "close", reason="Adds an rrweb-worker package to escape rollup-plugin-web-worker-loader bugs. The build moved to Vite and the canvas worker is now imported with ?worker&inline (PR 1762, merged 2026-02-06), so the rollup loader this works around is gone. Branch is CONFLICTING.", next_step="Eoghan: close as superseded by the Vite worker build (1762); close issue 1377 with it.", related=(1377,))
pr(1416, "close", reason="Adds a playerClassName prop and height:100% styles to rrweb-player. Yun asked on 2024-02-26 for the use case, docs and a changeset; the author never answered. Labelled waiting-for-more-info.", next_step="Close. Yun's 2024-02-26 questions went unanswered for two years.")
pr(1413, "close", reason="Fixes open issue #1412: the canvas manager's rAF snapshotter only finds canvases with document.querySelectorAll, so canvases inside shadow roots are never captured. The PR walks every element's shadowRoot recursively. Main still has the document-only lookup, so nothing merged covers it. No test, no changeset, and the querySelectorAll('*') walk runs on every snapshot tick. Verified 2026-11-06: 1428 finds shadow-root canvases through the ShadowDomManager and iframe canvases through addWindow, with tests; this PR walks every element each tick and has no test.", next_step="Close in favor of 1428, which covers canvases in iframes and shadow roots together.", tags=("posthog-in-fork",), downstream="In PostHog fork — do not adopt from that fact.", related=(1428, 1235))
pr(1302, "close", reason="Re-inserts nodes into addedSet to fix emit order for shuffled addLists. mdellanoce showed a performance regression on jstree-style mutations (2023-10-27) and the author moved it to draft saying the approach is not optimal (2023-10-30). The linear-time alternative lives in 1300, which the thread treats as the follow-up. Eoghan's 2025-02-04 question about 1277 went unanswered. Verified 2026-11-06: 1652's merged description names this PR as the prior attempt at the case it solves.", next_step="Eoghan: close; 1652 (merged 2026-09-17) covers the ordering case and 1300 closes with it.", tags=("posthog-shipped",), downstream="Shipped posthog-js 4130. They almost diverged to Set.delete; reverted to upstream has→delete→add. Later 4697: empty-payload early return skips addedSet/droppedSet reset — still present here.", message="Closing: #1652 merged on 2026-09-17 and reworked addedSet iteration for exactly these shuffled addList cases, and this branch had a measured regression on jstree-style mutations. Thanks for pushing on it; the benchmark fixtures would still be welcome as a separate PR if they show a gap on 2.2.x.")
pr(1300, "close", reason="Draft from 2023 that adds two mutation benchmarks and a naive extra pass over addList to fix N squared worst-case recording cost for shuffled node insertions. Eoghan's 1652, merged 2026-09-17, refactored addedSet iteration specifically to solve those pathological addList cases and cites 1302 as a prior attempt. The fix here is superseded; the benchmark HTML fixtures may still be worth having on their own. Verified 2026-11-06: 1652's merged description names the repeated pushAdd onto the secondary addList as the pathological case it solves and lists 1302 as the prior attempt.", next_step="Eoghan: close with a pointer to 1652; invite the author to resubmit just the two benchmark fixtures if they still show a gap.", message="Closing: #1652 merged on 2026-09-17 and solves the pathological addList ordering this targeted. If the two benchmark fixtures still show a gap on 2.2.x, please resubmit just those.")
pr(1256, "close", reason="Adds recordSafeCrossOrigin as the postMessage target origin for child iframes (#1190). Yun left doc suggestions on 2023-08-04 and nothing since. 1679 does the same thing and 1991 goes further with origin scoping on both send and receive sides, so this is superseded.", next_step="Eoghan: close pointing at 1991 (or 1679) once the team picks one.", tags=("strengthens-privacy", "security"), related=(1991, 1679, 1190))
pr(1235, "close", reason="Bundles three unrelated changes: canvas capture inside iframe shadow DOM (tracking roots with WeakRef), a mouseCursor replayer option, and rrweb-player width/height props. No tests, no changeset, tsconfig lib edits, and the branch is CONFLICTING since 2023. Main's canvas manager still has no shadow DOM or iframe awareness, so the first part may still be a real gap. Verified 2026-11-06: 1428 covers both the iframe and the shadow DOM canvas cases with tests.", next_step="Close in favor of 1428. The shadow DOM canvas part is covered there; the player and cursor changes do not belong in this PR.", related=(1428, 1413))
pr(1046, "close", reason="Justin's 2022 draft streams video elements (blob: and srcObject) over WebRTC via the canvas-webrtc plugin. Most of its commits (cross-origin iframe recording) merged separately long ago; what is left is a 41-file CONFLICTING draft untouched since 2024-04-08, when Justin said it is still wanted for live-stream bandwidth.", next_step="Justin: close this draft, and if video streaming is still wanted restart it as a small change to rrweb-plugin-canvas-webrtc.", tags=("impacts-privacy", "commercial", "maintainer-close"))
pr(1015, "close", reason="Eoghan's 2022 draft splits window monkeypatching (canvas and webgl hooks) into an early-loading rrweb-init.js that talks to rrweb over postMessage, for extension injection at document_start. It patches packages/rrweb/rollup.config.js, which no longer exists since the Vite migration, and the canvas manager was rewritten in 2.2.0. The last discussion was in January 2023 with open design questions on the communication layer and node addressing.", next_step="Eoghan: close the draft and file an issue for the extension early-injection design if it is still wanted.", tags=("maintainer-close", "commercial"))
pr(863, "close", reason="2022 PR adding puppeteer scripts to rrweb-snapshot for saving and viewing snapshots. Justin and Yuyz0112 asked for repl-style packaging in 2022; on 2024-04-18 the author said they no longer use rrweb, will not continue, and the team is free to close.", next_step="Justin: close with thanks; nobody picked the scripts up.")
pr(724, "close", reason="Eoghan's 2021 PR passes the iframe id through onIframeLoad because the __sn DOM attribute was vanishing. rrweb no longer stores ids on the DOM, the original scenario is gone, and Justin proposed closing it until it recurs with a test (2024-04-08). Eoghan agreed the cause is unknown (2024-04-05).", next_step="Eoghan: close; reopen with a test case if the iframe id ever goes missing again.", tags=("maintainer-close", "posthog-in-fork"), downstream="In PostHog fork — do not adopt from that fact. We already reject.")
pr(549, "close", reason="2021 PR adding a setMetaDataSubscriber hook to the replayer so live-mode addEvent callers can watch totalTime change. It targets the pre-monorepo src/ layout. Eoghan asked on 2024-04-05 whether the use case still stands and whether liveMode covers it; the author never replied and the PR carries the waiting-for-more-info label.", next_step="Eoghan: close; callers can re-read getMetaData() after addEvent, and the branch cannot be rebased onto the monorepo.")
pr(389, "close", reason="2020 PR against the pre-monorepo src/record/index.ts that adds record.stop(cleanup) to wipe the mirror. Justin approved it on 2021-07-07 and then noted on 2022-08-19 that the mirror refactor broke it. The file no longer exists and the 2.2.0 teardown rewrite (1971, merged) covers recorder cleanup.", next_step="Eoghan: close.", tags=("maintainer-close",))


# --- New since the 2026-11-06 morning snapshot ----------------------------

# --- New since 2026-11-06 ----------------------------------------------
pr(2060, "adopt", reason="The replayer rewrote an escaped \\:hover inside a class name, so hover styles for stacked Tailwind classes such as dark:hover:bg-blue were missing on replay. +27/-1 with a test, checks green. Checked on 2027-01-02: the fix works in Chrome and both new tests fail without it. Eoghan's changeset suggestion is already in.", next_step="kevinvandijk: give the final approval and merge before 1897.", notes="Nothing to ask the author. Classes with an escaped :hover now share a few rare bugs that other classes already have, such as a style split over several text nodes being cut in the wrong place. They fit one follow-up in rrweb-snapshot. 1897 edits the same line, so it must keep this fix when it is rebased. 1681 looks superseded by 2084. Speed is unchanged within a few milliseconds on 30,000 rules.", related=(1897,))
pr(2059, "merge-now", reason="Eoghan's phase 1 of moving long-recording inactivity handling onto freezePage: while frozen, a user interaction (mouse, touch, scroll, input, drag, selection, viewport) is the only thing that resumes recording, with the source list centralised in a new record/freeze.ts. +415/-22 across 12 files. drakonen approved on 2026-12-08, checks pass and the branch is MERGEABLE. On 2026-12-18 Justin tested it and found the frozen event queue has no size limit, so a long freeze on a busy page grows memory; Eoghan plans a hibernate follow-up that discards the queue, and Justin agreed to leave the limit to it.", next_step="Eoghan: merge, and open the hibernate follow-up that bounds the queue.", tags=("commercial",))
pr(2058, "discuss", reason="roggernaut's move of rrweb-player from Svelte 4 to Svelte 5, keeping the constructor, methods, events and published types; it also makes the player load on pages that enforce Trusted Types. +665/-1121 in 32 files. Marked ready on 2026-12-04 and now the base of the player series: 2039 targets this branch and 2040 to 2043, 1954 and 2073 stack above it. Rebased onto main on 2027-01-01 and mergeable, not reviewed. Dependabot's 2107 proposes the same bump blindly.", next_step="Team meeting: decide the Svelte 5 move first, since the whole player series now waits on it; then name a reviewer.", related=(2039, 2107))
pr(2057, "review", reason="Snyk bump of react-router-dom from 6.23.1 to 7.18.3 in packages/web-extension, one line, for a high-severity ReDoS advisory (SNYK-JS-REACTROUTER-23184466). Justin noted on 2026-12-02 that the merge risk is high: v7 is a major version with a different model. The branch was updated on 2026-12-25 and still conflicts with main.", next_step="Justin: decide whether the extension takes the v7 major now or this is closed and the vulnerability handled another way.", tags=("security",))
pr(2055, "merge-now", reason="With recordCanvas on, one canvas tainted by a cross-origin image made the snapshot throw a SecurityError from getImageData and recording stopped (issue 2054). The blank-canvas check now treats an unreadable canvas as blank. +79/-25 in 3 files with tests. Justin approved on 2026-12-04 and asked the author to run Prettier; the author has not pushed in four weeks, and the Format Check is the only failing check.", next_step="Justin: push the Prettier fix to the branch yourself and merge.", related=(2054,))
pr(2053, "merge-now", reason="On a canvas blocked by blockClass or blockSelector, drawing calls were skipped but property setters such as ctx.fillStyle and ctx.font were still recorded with their values; the 2d and WebGL setter hooks had no isBlocked check. Fixes issue 2007, which the pre-release privacy suite reported on all three engines. +193/-17 with tests. Justin approved on 2026-12-04, four weeks ago, checks pass and the branch is MERGEABLE.", next_step="Justin: merge.", tags=("strengthens-privacy",), related=(2007,))
pr(2052, "cleanup", reason="roggernaut's fix for var() shorthands that CSSOM serializes as empty longhands (VitePress icons replay as solid squares): when a serialized <style> sheet contains an empty declaration it falls back to the source text. Eoghan requested changes on 2026-11-30 (reference the csswg bug, pass the text into stringifyStylesheet so <link> sheets can follow). The author then asked to hold the merge because the fallback can replay a stale mask after a CSSOM edit, and pushed the failing test Eoghan asked for on 2026-12-02.", next_step="Author: fix the stale-mask case the 2026-12-02 test reproduces and answer Eoghan's regex question; then Eoghan re-reviews.", related=(1322, 1735), message="The failing test for the stale mask after a CSSOM edit is in. Still open before a re-review: a fix for that case, a reference to csswg-drafts 2515 in the comment, the source text passed into stringifyStylesheet so <link> sheets can use it later, and whether the regex from #1322 was considered.")
pr(2050, "review", reason="Opt-in cursor: { click: 'ripple' } for the replayer: a black and white ripple at each recorded click that stays visible on any background; the default click indicator is unchanged. Now stacked on 1982's branch (the element cursor in the replayer), which leaves +326/-8 in 7 files. Not reviewed.", next_step="Justin: review the option shape and the rendering cost, after 1982.", related=(1982,))
pr(2049, "review", reason="Adds a captionStyle option to rrweb-player for caption annotations: position on a three by three grid, font size, colors and an outline. +748/-21 across 15 files. Not reviewed.", next_step="Justin: review.")
pr(2048, "review", reason="Justin's draft copies the published Browser Client guide into docs/cloud/browser-client.md as a one-page pilot so contributors can propose edits to the rrweb Cloud docs in this repo. Draft since 2026-11-26.", next_step="Justin: mark it ready or close it once the pilot is decided.", tags=("commercial",))
pr(2045, "cleanup", reason="Opt-in adaptiveSkip (skip speed from the length of each gap, one to three seconds per gap) in the replayer and a skip indicator in rrweb-player. It targets 2037's branch and was built on 2044, which Eoghan's 2074 is meant to replace, and it still conflicts with that branch. +2309/-531 in 28 files. Not reviewed.", next_step="roggernaut: rebase onto 2037's branch with 2074 in place of 2044; then Eoghan reviews.", related=(2037, 2074, 2044))
pr(2044, "close", reason="Made inactivity skipping land exactly on the next interaction and fixed the three cases from the 2026-11-26 review of 2037. Eoghan has since fixed those review points in 2037 itself and opened 2074 on 2026-12-07 as a much smaller way to land a skip exactly (+272/-8 against +1339/-66 here), stating it is intended to replace this PR. This one now conflicts with 2037's branch. roggernaut agreed on 2026-12-24 to go with 2074.", next_step="roggernaut: close; the one missing case is reported on 2074.", related=(2074, 2037, 2045), message="#2074 lands a skip exactly with a much smaller change, and the review fixes from this PR are already in #2037. Unless a case tested here is not covered there, this can be closed in favour of #2074; any test that #2074 is missing is welcome as a follow-up on it.")
pr(2039, "discuss", reason="First feature PR of roggernaut's player series, since 2026-12-04 stacked on the Svelte 5 move (2058): opt-in Left/Right jump shortcuts, Space to play or pause, jump controls and click-to-play, all off by default, under a new features option. +2623/-101 across 17 files. 2040, 2041 and 2043 stack on it. Not reviewed; the Format Check fails.", next_step="Team meeting: agree on the features option namespace and whether the series ships through a canary build as Eoghan asked for 1954; then name a reviewer for this base PR.", tags=("commercial",), related=(2040, 2041, 2042, 2043, 2058))
pr(2040, "discuss", reason="Player series, second: opt-in compact toolbar (features.toolbar) with speed and settings panels and an opt-in Download menu; the classic controls stay the default. Builds on 2039. 2119 stacks an iPhone fill-the-window mode on it.", next_step="Team meeting: decide with 2039; review after it.", tags=("commercial",), related=(2039, 2119))
pr(2041, "discuss", reason="Player series, third: features.timeline with compressed inactive periods and a seek preview, both opt-in. Builds on 2040.", next_step="Team meeting: decide with 2039; review after 2040.", tags=("commercial",), related=(2039, 2040))
pr(2042, "discuss", reason="Player series: opt-in activity graph on the timeline (input, scroll and pointer bands plus a click lane). Built on 2041, but back in draft since the series moved onto Svelte 5: it still targets main and conflicts.", next_step="Team meeting: decide with 2039; roggernaut restacks it on 2041 before anyone reviews.", tags=("commercial",), related=(2039, 2041))
pr(2043, "discuss", reason="Player series: opt-in zoom up to four times the fitted size, following the recorded cursor while zoomed. Builds on 2040.", next_step="Team meeting: decide with 2039; review after 2040.", tags=("commercial",), related=(2039, 2040))
pr(2037, "review", reason="Eoghan drops the player's disabled state so Skip Inactive works while playing or after jumping into an inactive stretch. He has folded the three points from roggernaut's 2026-11-26 review (index lookup for simultaneous clicks, skips starting at t=0, batched actions) into this branch, and 2074 stacks the exact-landing fix on top. +555/-114 in 11 files, one check failing, no maintainer review yet.", next_step="Justin: review this together with 2074.", related=(2074, 2044, 2045))
pr(2035, "merge-now", reason="Canvas mutations decode their arguments asynchronously and were fired without awaiting, so after a seek a slow frame could draw over later ones and leave the canvas stale. Mutations are now chained per target canvas. +104/-9 with a test. Justin approved on 2026-12-04 and nothing has moved since. Two loose ends, both a maintainer can push: Eoghan's 2026-11-25 changeset suggestion (add @rrweb/replay) and a failing Format Check.", next_step="Justin: apply the changeset suggestion and Prettier on the branch, then merge.")
pr(2034, "review", reason="With recordCanvas and sampling.canvas set, a WebGPU canvas was never recorded because its texture expires after presentation and createImageBitmap returns a transparent bitmap. The fix captures inside the frame. +215/-46 in 4 files. Not reviewed.", next_step="Eoghan: review the capture timing.")
pr(2030, "review", reason="drakonen adds a browser playground in docs/playground for trying recorder options against a sample form and a mutating page, inspecting events and replaying them. It loads the recorder and player from the canary CDN. +1491 in 3 files. Not reviewed.", next_step="Justin: review and decide where the playground is published.")
pr(2026, "cleanup", reason="absolutifyURLs popped the host when .. crossed the root and read a / in the base URL's query as a path segment, producing broken urls. Fixes issue 2025. +62/-11 with tests. Eoghan reviewed on 2026-12-21 and requested changes on 2026-12-22: simplify the minLength guard, say when href would lack a protocol or reject that case, drop the unexplained #fragment handling, and name @rrweb/record in the changeset. The author answered in the threads on 2026-12-21. 1733 edits the same function for hash-router bases.", next_step="Author: push the changes from Eoghan's 2026-12-22 review; kevinvandijk then merges and settles 1733 against the result.", message="Eoghan's 2026-12-22 review has the open points: the simpler `minLength` guard, whether an `href` without a protocol can happen at all, the `#fragment` handling that needs a reason or can go, and `@rrweb/record` in the changeset. With those pushed this can land.", related=(2025, 1733))
pr(2019, "review", reason="drakonen adds recordOptions.privacy: strong masking replaces every nonempty input value with eight stars capped by maxlength so length no longer leaks, per-character keeps one star per character, and input focus is recorded. +918/-264 across 16 files. Eoghan commented on 2026-11-13 (the fixed size should be tied to a setting; focus fields on a mouse interaction event feel wrong) and on 2026-12-01 (keep the interaction list in sync with replay). drakonen is the assignee. This is the privacy policy work itself and supersedes the bucketMasker draft 1989.", next_step="drakonen: answer Eoghan's 2026-12-01 comments, then Eoghan re-reviews.", tags=("strengthens-privacy",), related=(1989, 1972))
pr(2017, "discuss", reason="roggernaut adds an optional rrweb Cloud mode to the web extension: a recording uploads when stopped, connected from the dashboard; offline recording is unchanged. +10463/-1197 across 80 files. Eoghan called it a real improvement on 2026-11-18 because the blanket all-sites permission goes, but it drops multi-page navigation; he proposed prompting for the active tab's origins instead.", next_step="Team meeting: settle the permission model from Eoghan's 2026-11-18 comment (per-tab origins versus no multi-page navigation), then assign the review.", tags=("commercial", "impacts-privacy"), related=(1936,))
pr(2014, "adopt", reason="Removes canvas preloading code that no longer affects replay. +6/-37. Checked on 2027-01-02: canvas events in the old and current formats replay the same with and without it. The author asks whether the unused event parameter should stay; it can go, because the function is internal.", next_step="Eoghan: give the final approval and merge.", notes="No difference in 40 replay comparisons on 2D canvases; WebGL was checked in the source only. Older problem: recordings from rrweb 0.9.1 to 1.1.3 that draw one canvas onto another already fail to replay that draw. Merges cleanly with 2035, which fixes canvas frames drawn out of order.")
pr(2013, "adopt", reason="Removes the polyfill() helper that patched forEach onto NodeList and DOMTokenList, which supported browsers do not need, so rrweb no longer touches built-in prototypes on the recorded page. +5/-21. Checked on 2027-01-02: the code is right and the full rrweb suite passes. The changeset lacks the @rrweb/record and @rrweb/replay lines that CI on main now checks for (1974).", next_step="Author: apply the changeset suggestion from the 2027-01-02 review; then Eoghan merges it after 2110.", notes="To decide: this removes the public export utils.polyfill in a patch release. Nothing in the repo or docs tells anyone to call it, so a patch seems fine. CI is green but older than the changeset check, so the next run fails. Rare regression: if a page deletes NodeList.prototype.forEach before recording starts, added and removed nodes are no longer recorded. No real page is known to do this. Merge 2110 first, since it fixes a crash and conflicts in record/index.ts.", related=(2110,))
pr(2008, "discuss", reason="roggernaut adds @rrweb/rrweb-plugin-keydown-record: Enter, Tab, Escape, arrows and shortcuts as plugin events with the focused node id, so a recording can be turned into an end-to-end test. Printable keys are off by default and never recorded in masked or password fields; nothing is recorded on blocked elements. +570 across 15 files. A new plugin and a new class of recorded data.", next_step="Team meeting: decide whether a keydown plugin belongs in the repo and whether its masking defaults are strict enough.", tags=("impacts-privacy", "commercial"))

# --- New since 2026-12-04 ---
pr(2086, "adopt", reason="rrweb hooks the option.selected setter, but initInputObserver read the tag name before walking up to the parent, so the event was dropped as an OPTION, and options inside an optgroup stopped one level short of the select. It now resolves option.closest('select') first, so a controlled select in React 19 records its change (issue 1816). +50/-8 in 3 files with tests. Eoghan requested changes on 2026-12-18 (drop the select multiple case, which Justin's 2087 takes on with replayer support); the author did that the same day and is waiting. roggernaut reviewed it on 2027-01-02 and it looks good.", next_step="Eoghan: re-review the 2026-12-18 push and merge before 2087.", notes="Checked on 2027-01-02: looks good and does what was asked on 2026-12-18. Two things to weigh. A user's later pick can be missed after the page sets option.selected and then resets the select, because lastInputValueMap keeps the old value. Setting select.value already has this bug on main. Setting selected on all 10,000 options in a loop takes 690 ms (20 ms on main). Reading selectedOptions brings it to 26 ms. 1,000 options take 6 ms. Merge before 2087, which conflicts in observer.ts. CI has not run on this head. Older privacy gaps in how select values are recorded, which option.selected can now trigger too: the value of a blocked or text-masked option is recorded in clear; a detached select, or one in a blocked shadow host, still sends its value; after stopping and restarting with masking on, a waiting timer can record one unmasked value. They deserve one follow-up fix for all input setters. A fourth, blockClass with the g flag, is fixed by 2106.", related=(1816, 2087, 2106))
pr(2085, "adopt", reason="The Replayer remembers the first FullSnapshot it builds as a poster and skips rebuilding it when cast. Building a different FullSnapshot never cleared that marker, so in a recording with two page loads, playing page two to the end and then pausing back into page one applied page one's events to page two's document. The marker is now cleared whenever another FullSnapshot is built. +113/-9 with a two-page-load test, checks green. Eoghan was assigned on 2026-12-18. roggernaut reviewed it on 2027-01-02 and it looks good.", next_step="Eoghan: review and merge.", notes="Checked on 2027-01-02: looks good. The fix is correct and the normal poster path stays as fast. Optional: the test and fixture can be much shorter. Still broken afterwards: pause(0) after finishing on page two keeps showing page two, which also needs the seek change from 1140. 2124 merges cleanly with this PR.")
pr(2078, "discuss", reason="Justin's draft makes the browser client send recording metadata to rrweb Cloud: with includePii on, the user agent, client-hint brands, platform, mobile flag, touch points and primary pointer type; and webdriver: true on automated sessions even with includePii off. +902/-24 in 9 files; the branch also carries an unrelated workflow file. roggernaut asked on 2026-12-11 for the webdriver flag (now in) and for high-entropy client hints (model, platform version, architecture). New data leaving the page, and which of it counts as PII, is a policy call.", next_step="Team meeting: agree which fields sit behind includePii and whether high-entropy hints are collected; then Justin marks it ready.", tags=("impacts-privacy", "commercial"))
pr(2077, "review", reason="drakonen masks text inputs that carry a password autocomplete hint (current-password, new-password) and remembers password input names during the snapshot, so a show-password toggle that swaps in a text input with the same name stays masked. +272/-19 in 8 files with an integration test. Eoghan asked on 2026-12-10 whether the id should be remembered too; drakonen added that on 2026-12-17. The branch now conflicts with main.", next_step="drakonen: rebase onto main; then Eoghan re-reviews the 2026-12-17 push.", tags=("strengthens-privacy",), related=(2019,))
pr(2075, "review", reason="A regression still in the current release, 2.4.2: since the protected-rebuild guard (1834), every full-snapshot rebuild throws in Firefox 140 ESR, so replay does not work there. Firefox replaces an iframe's initial about:blank document after insertion, and the guard had registered the old document. The fix keys the guard on the sandboxed iframe element instead. +47/-4 in 3 files with a test. Eoghan left two suggestions on 2026-12-09 (name rrweb and @rrweb/replay in the changeset, drop a comment); the author asked Justin, who wrote the guard, to judge the trade-off.", next_step="Justin: confirm that keying the guard on the iframe element keeps the script-execution protection, then merge with Eoghan's two suggestions applied.", tags=("security",))
pr(2074, "review", reason="Eoghan's replacement for 2044, stacked on 2037's branch: the replay timer advanced a whole frame before running due actions, so at skip speed (one 16 ms frame is 5.76 s of recording at 360x) the playhead overshot the interaction that ends a gap. This stops the playhead exactly where the skip ends. +272/-8 in 4 files with tests, checks green. roggernaut agreed on 2026-12-24 to take it over 2044 and reported one bug: pausing just after a skip lands on a mouse movement and pressing play starts skipping again; a test in 2044 covers it.", next_step="Eoghan: fix the pause-after-skip bug and take the test from 2044; then Justin reviews it with 2037.", related=(2037, 2044, 2045))
pr(2073, "discuss", reason="roggernaut's draft adds viewer editing of timeline markers as a second opt-in player module (drag range ends, rename, remove, a selection lane). +5967/-1232 in 33 files. It targets the branch of 1954, which itself sits on the player series and Svelte 5, and it conflicts with that branch.", next_step="Team meeting: decide with the player series (2039) and 1954; nothing to review until 1954 settles.", tags=("commercial",), related=(1954, 2039))
pr(2072, "review", reason="Justin adds a pre-commit hook, installed by yarn install into Git's own hooks directory, that runs Prettier on staged .ts and .md files through git-format-staged; an existing hook or core.hooksPath is left alone. +84/-1 in 4 files. It needs Python 3 on PATH. Two approved PRs (2055, 2035) are held up by the Format Check today, which is the problem this removes. Replaces the 2024 husky draft 1477.", next_step="Eoghan: review, mainly the Python 3 requirement and the install-on-yarn-install behaviour; then close 1477.", related=(1477,))
pr(2068, "review", reason="When Chrome's accessibility support is on (VoiceOver, any app using the system accessibility APIs), the replayer's focus() on a recorded field opens the viewer's own saved addresses over the replay, and the viewer's key presses reach the focused field. The Replayer now makes the field read-only during the recorded focus call and keeps viewer keys out. +411/-3 in 4 files with tests, checks green. Not reviewed.", next_step="Eoghan: review the read-only window around focus() and merge.")
pr(2067, "review", reason="Reduces getWindowScroll to document.scrollingElement with window.scrollX/scrollY as the fallback, dropping a chain of old-browser fallbacks. +2/-16 in one file, no test and no changeset. The claim that behaviour is unchanged (quirks mode included) is the thing to check.", next_step="Eoghan: confirm no supported browser needs the removed fallbacks, ask for a changeset, then merge.")
pr(2062, "merge-now", reason="The selection observer registered selectionchange without a target, so it always listened on the top-level document: selections inside same-origin iframes were never recorded, and every selection in the main page ran each iframe's handler. It now passes the observed document, as the other observers do. +41/-1 in 3 files with a test that fails without the fix. Eoghan approved on 2026-12-18, the author applied the changeset suggestion on 2026-12-28, checks pass and the branch is MERGEABLE.", next_step="Eoghan: merge.")

# --- New since 2026-12-18 ---
pr(2125, "adopt", reason="When a media event carries no loop or muted value, the replayer falls back to the element's attributes, and both checks were inverted, so a video without loop was treated as looping. Affects videos added after the full snapshot in recordings from before 2.0.0-alpha.13. +61/-2 in 3 files with a test, checks green. roggernaut reviewed it positively on 2027-01-02; a core maintainer has the final say.", next_step="Eoghan: give the final approval and merge.", notes="Checked again on 2027-01-02: looks good, with nothing to ask the author. Side effects, in old recordings only: loop added or removed after the first media event can be undone by a later media event, pause or seek (before 2.0.0-alpha.13), and a later-added video without the muted attribute now has sound (before 1.1.0), which a browser may block. Separate older bug: after a seek past its Play event, a later-added video keeps playing while the replay is paused. It needs its own fix. 2126 is a different bug and merges cleanly.")
pr(2124, "review", reason="Two cases where the replayer leaves events out: pause(totalTime) stops one event short of the end, and a pause from inside an event handler drops the rest of that moment's events. +434/-5 in 4 files with tests, checks green. Not reviewed.", next_step="Eoghan: review the end-of-replay and pause-in-handler changes.")
pr(2123, "review", reason="Opt-in smoothScroll for the replayer, so the page keeps up during fast scrolling. Split out of 1983 on 2027-01-01, as Eoghan asked on 2026-11-05, and can merge in either order with it. +2500/-5 in 7 files, mostly test fixtures. Not reviewed.", next_step="Eoghan: review; this is the split he asked for on 1983.", related=(1983,))
pr(2122, "discuss", reason="Eoghan records the visitor's CSS media features (color scheme, pointer, hover, display mode) in the Meta event and replays the page in the recorded color scheme, so a page recorded in dark mode no longer replays as light. +511/-3 in 14 files with tests. It adds a field to the event format and records more about the visitor's device by default. Not reviewed.", next_step="Team meeting: agree on the mediaFeatures field and whether it is on by default; then Justin reviews.", tags=("impacts-privacy", "commercial"))
pr(2121, "review", reason="Anyone with a share link can watch the recording, and the CLI could print a link's token in error output or CI logs when its shape was unusual. It now collects the exact tokens it was given or created and hides those. +115/-5 in 5 files with tests. roggernaut's 2027-01-01 review agrees with the approach and found edge cases: a slow scan on long arguments, a link wrapped before its path, and whole messages replaced with [REDACTED].", next_step="Eoghan: work in the 2027-01-01 review findings; then Justin reviews.", tags=("security", "strengthens-privacy"), related=(2120,))
pr(2120, "cleanup", reason="Sends the CLI version as the User-Agent on every rrweb Cloud request and stops failing when a response gains a field. +245/-39 in 16 files with tests. roggernaut requested changes on 2027-01-01: bundling @rrweb/cli/verification now crashes on import. The other comments are small, and roggernaut offered to push the fixes.", next_step="Eoghan: fix the import crash, or accept the offered fixes; then Justin reviews.", tags=("commercial",), related=(2121,), message="The open blocker from the 2027-01-01 review: bundling `@rrweb/cli/verification` crashes on import, because the version lookup runs at load. The remaining comments there are small, and fixes with tests are ready to push if you want them.")
pr(2119, "discuss", reason="Player series: on iPhones, where Safari only allows fullscreen for videos, the compact toolbar's fullscreen button now makes the player fill the window. One commit on top of 2040; GitHub shows the whole stack in the diff.", next_step="Team meeting: decide with 2039; review after 2040.", tags=("commercial",), related=(2040, 2039))
pr(2117, "review", reason="Justin keeps an element's parsed inline style between changes in rrdom instead of parsing and rewriting the attribute every time, which makes a jump through many inline style changes up to 3.9 times faster. +449/-55 in 12 files with tests. Stacked on 2113.", next_step="Eoghan: merge 2113 first, then review this.", related=(2113,))
pr(2116, "review", reason="After a seek, the replay could miss the :hover highlight or keep it on an older element when the last click was on an element added during that seek, because the target was looked up in the real page before the virtual DOM was flushed. +284/-24 in 3 files with tests, checks green. Not reviewed.", next_step="Eoghan: review and merge.")
pr(2115, "adopt", reason="Two replay fixes by Justin. Changes to a constructed stylesheet were lost when one seek passed both its creation and the change, and body could be moved behind the elements that follow it, such as ones added by browser extensions. +131/-13 in 6 files with tests, checks green. Checked on 2027-01-02: it looks good, with one small fix to suggest.", next_step="Eoghan: review and merge.", notes="In a test with 250 random seeks over stylesheet events, 67 replayed wrongly on main and none do with this PR. Rare regression: if a shadow host that adopted the page's stylesheet moves into an iframe within one seek, the seek throws as on main, but the page now also loses or repeats rules. Catching errors per event fixes both. Seeking past 10,000 rule changes takes about 8 ms, up from 4. After the merge, 2092, 2090 and 2068 each need one import block merged in replayer.test.ts. 1641 fixes a related bug that this PR leaves open.", related=(1641,))
pr(2114, "cleanup", reason="Fixes issue 2109 in browser-client: events over the 1 MB WebSocket limit are now measured in UTF-8 bytes and sent over HTTP, failures are retried, and recording-meta stays with the first snapshot. +761/-83 in 4 files with tests, checks green. Checked on 2027-01-02: it fixes the issue, but three cases can lose data that main delivers.", next_step="Author: fix the three cases from the 2027-01-02 review.", notes="Moved from Review to Request clean-up on 2027-01-02. The three cases: stop() cancels a running upload, slow uploads are cancelled after 30 seconds, and a full 10 MB queue drops an event but still sends later ones. Smaller points: with recordDOM off, a refused first event stops the recording; quick temporary failures use up all three attempts in about 15 seconds; custom events after the automatic stop pile up. Conflicts with 2078 in index.ts and reconnect.test.ts. Merge this one first, because it stops lost recordings.", tags=('commercial',), related=(2109, 2078), message="The retry for the first snapshot works. Three cases can still lose data that main delivers: stop() during an upload, slow connections and a full queue. Could you take a look at those?")
pr(2113, "cleanup", reason="Changing one inline style property during fast-forward rewrote the whole style attribute and mangled other names in it: -webkit-line-clamp lost its dash and --myColor became --my-color. +87/-10 in 4 files with tests, checks green. Checked in Chrome on 2027-01-02: it fixes this, but an old -webkit-transform can now override a later change to transform, which main gets right.", next_step="roggernaut: post the review; then Justin also drops -webkit-transform when transform is set or removed.", notes="Moved from Adopt to Request clean-up on 2027-01-02. The browser lists -webkit-transform as transform, so the recorder writes only transform and the prefixed one stays behind. Deleting the prefixed name fixes it in Chrome, but only for true aliases: Safari keeps -webkit-box-shadow separate from box-shadow. Removed prefixed shorthands such as -webkit-transition stay behind too. A few rare regressions come from capitals in names, or from custom properties with capitals whose value contains a semicolon. 2117 builds on this one, goes second and needs the same change.", related=(2117,), message="This fixes a very visible problem. One case still needs a change: an old -webkit-transform can now override a later change to transform during fast-forward. Could the prefixed name be dropped when the plain one is set or removed?")
pr(2112, "adopt", reason="Forks that enable Actions run package previews, RelativeCI uploads and releases that are set up for rrweb-io/rrweb. In a public fork the previews and uploads fail, and a release run tried to publish to npm. Eoghan skips them outside rrweb-io/rrweb, with the same check as security-advisory-teams.yml. +3/-1 in 3 workflow files. Checked on 2027-01-02: it looks good, and pull requests from forks still get previews.", next_step="Justin: review and merge.", notes="Nothing to ask the author for. A fork with its own release setup, preview app or RelativeCI keys has those skipped without an error until it edits the repository name. Two older problems could be follow-ups. Most workflows use Blacksmith runners, so forks without Blacksmith wait for a runner; one job was cancelled after 24 hours. And pr-checks-privileged.yml puts a pull request's ESLint report on the latest main commit, so main collects the failed checks; 1810 edits that step.", related=(1810,))
pr(2110, "adopt", reason="With checkoutEveryNms set, an event before the first full snapshot threw on an undefined timestamp and nothing useful was recorded (also issue 898). Checked again on 2027-01-02 at df3c0d37: LuggaPugga added both guards from the review, and each new test fails without its guard. Looks good.", next_step="Eoghan: review and merge, before 2013.", notes="Moved back to Adopt on 2027-01-02. No checkout can now start during another full snapshot or before the first one. The first guard also fixes an older loop on main with checkoutEveryNth: 1. Merge before 2013, which conflicts in record/index.ts. Older bug, same on main: when checkoutEveryNth is no higher than the number of shadow hosts with adopted stylesheets, checkouts never stop; LuggaPugga plans a separate PR.", related=(898, 2013))
pr(2108, "discuss", reason="roggernaut's rewrite of the README: a short recording, a quick start, a section on protecting private data and an updated roadmap. It drops the XHR, fetch and GraphQL plugins from the roadmap and adds roggernaut to the core team. +302/-121. Not reviewed.", next_step="Team meeting: confirm the roadmap and the core team list; then Eoghan merges.", related=(1732,))
pr(2107, "close", reason="Dependabot bump of seven packages, the successor to 2036 (closed 2026-12-25): turbo, svelte 4 to 5, @babel/core, form-data, lodash, ws and yaml. Two checks fail. 2058 is the Svelte 5 migration, and the major bump is what breaks the group.", next_step="Eoghan: close once 2058 lands, so Dependabot reopens the group without svelte; take the lodash, ws and form-data patches from that.", tags=("security",), related=(2058,), message="Closing: the Svelte 5 migration is done deliberately in #2058, and this group fails CI because of it. Dependabot will open a new group with the remaining updates.")
pr(2106, "cleanup", reason="With a g or y flag on blockClass or maskTextClass, such as /private/g, the regex kept its position between elements and some matching elements were recorded in clear. It is now reset before each check, in one shared helper. +22/-7 in 3 files with a test, checks green. Checked in Chrome on 2027-01-02: the fix works, but with a class option set to null, elements without a class that match blockSelector or maskTextSelector are now recorded in clear.", next_step="roggernaut: move the lastIndex reset into the loop, only for g and y, and add tests for masking and for null.", notes="Moved from Adopt to Request clean-up on 2027-01-02. A tested patch is ready. Before this PR those elements were hidden; the types do not allow null, but 1373 asks for it. The current test only covers blocking, so a version with masking still broken passes it. No measurable slowdown. Merge this before 1373, which will conflict in snapshot.ts. Firefox and Safari were not checked.", tags=('strengthens-privacy',), related=(1373,))
pr(2104, "adopt", reason="CSS function names are case-insensitive, but absolutifyURLs only matched lower-case url(, so URL(img/a.png) stayed relative and resolved against the player's page. +17/-1 in 3 files with a test, checks green. Same function as 2026 and 1733. roggernaut reviewed it on 2027-01-02 and it looks good.", next_step="Eoghan: review and merge.", notes="Checked on 2027-01-02: looks good. The fix is correct and its test fails without it. It can merge with 2026. Side effects to know: upper-case URL( now shares the existing lower-case bugs, such as rewriting URL( inside attribute selectors and content text. Older bug that deserves its own issue: a style change can be recorded with a relative URL, so the image is lost on replay. The source change in 1733 is already on main through 1865.", related=(2026, 1733))
pr(2102, "review", reason="With recordCrossOriginIframes on, a blocked cross-origin iframe was still recorded: the parent saved a placeholder but kept accepting the iframe's events. They are now dropped, also when the block comes later. +83/-6 in 4 files with tests. Justin asked on 2026-12-23 for an allowlist of event types that still pass, and for those to be documented in the privacy docs; no answer yet.", next_step="roggernaut: switch to an allowlist and document what still passes; then Justin re-reviews.", tags=("strengthens-privacy",))
pr(2101, "review", reason="With select masking on, the snapshot dropped the selected option even when maskInputFn returned the value unchanged, so a select set to Name replayed as Price. The choice is now kept when maskInputFn leaves every value of the select alone. +56/-2 in 3 files with tests, checks green. It loosens what masking hides in one case, so the condition is the thing to check. Not reviewed.", next_step="Eoghan: review the condition for keeping the selected option.", tags=("impacts-privacy",))
pr(2100, "review", reason="The scroll position of an overflowing input follows the width of its text, so recording it for a masked input gave something away about the value. It is now left out of events and snapshots for masked fields. +210/-6 in 7 files with tests, checks green. Not reviewed.", next_step="Eoghan: review.", tags=("strengthens-privacy",))
pr(2099, "review", reason="Selecting masked text recorded the start and end offsets. A selection that touches masked or blocked text now stops at the edge of that section, and one entirely inside it is recorded as empty. +113/-10 in 3 files with tests, checks green. Not reviewed.", next_step="Eoghan: review.", tags=("strengthens-privacy",))
pr(2098, "adopt", reason="maskTextClass and maskTextSelector masked text but not HTML comments, so comments inside a masked element were recorded in clear. In snapshots and added elements they are now recorded empty. +30/-1 in 3 files with a test, checks green. Checked in Chrome on 2027-01-02: it works and merges cleanly with main. Comments edited during the recording are still masked like text, not emptied.", next_step="roggernaut: record edited comments empty too, or narrow the description and changeset.", notes="A 3-line patch with a test is ready for edited comments: default masking now records stars for them and a custom maskTextFn gets their text. Older privacy gaps found on the way, for separate work: text added or edited in shadow roots under a masked element is recorded in clear; a maskTextClass with a colon, such as md:private, does not mask added nodes; the console plugin records the outerHTML of logged elements, masked text included; masked text that is edited, removed and has its parent blocked in one batch is recorded in clear. 2106 also affects comments and combines cleanly.", tags=('strengthens-privacy',), related=(2106,))
pr(2097, "review", reason="With maskAllInputs on, hidden input values and the names of chosen files were still recorded in clear. Both are now masked and available in maskInputOptions. Fixes issue 1609 and supersedes 1745 and 1610. +62 in 8 files with tests and docs, checks green. Eoghan's 2026-10-27 question on 1745 is still open: should hidden inputs be masked even without maskAllInputs?", next_step="Eoghan: settle the default for hidden inputs, then review and merge.", tags=("strengthens-privacy",), related=(1609, 1745, 1610))
pr(2096, "cleanup", reason="Mouse positions, touches and drags were recorded over blocked elements. The move observer now makes the same isBlocked check as the click, scroll and input observers. +93/-1 in 3 files with tests, checks green. Checked in Chrome on 2027-01-02: mouse moves work, but with default sampling a gesture with one finger on a blocked element and one outside recorded no moves at all.", next_step="roggernaut: check for blocked elements before the sampling limit, with a test.", notes="Moved from Adopt to Request clean-up on 2027-01-02. A tested patch is ready (+10/-5). The current tests miss this because they turn sampling off. Merge 2106 first: a blockClass RegExp with a g or y flag can miss matches, and checking moves adds a new way to trigger that. Older privacy gaps: blocking stops at a shadow root, so moves, clicks, typed text and added elements inside a blocked web component are still recorded, and a same-origin iframe keeps recording after it becomes blocked. Known limit: touches and drags that start outside are still recorded while over a blocked element. Firefox, Safari and real touch devices were not checked.", tags=('strengthens-privacy',), related=(2106,))
pr(2095, "review", reason="Justin drains the replay timer queue with a cursor instead of Array.shift(), which moved the rest of the queue for every action in a long replay. +161/-8 in 3 files with tests, checks green. Eoghan asked on 2026-12-22 about the new accessor and a non-null assertion; the branch was updated on 2026-12-26.", next_step="Eoghan: check the 2026-12-26 update against the questions and merge.")
pr(2093, "adopt", reason="Clearing a list with replaceChildren() made the recorder walk the same ancestors for every removed child. This applies the idea of 1652 to removals and drains the removal list without shift(). +125/-14 in 6 files with tests. roggernaut reviewed it on 2027-01-02 and it looks good.", next_step="Eoghan: approve the CI run, review and merge before 1975.", notes="Moved from Review to Adopt on 2027-01-02. The author's benchmark went from 148 to 42 ms and no tested case got slower. Optional: add a test that removing a list and then its children records only the list. Merge before 1975, which conflicts in the same loop. CI has not run on this head. Older Safari bug, now hit in different cases: rrweb's own helper iframe can make the recorder drop a newly added node such as a footer. It needs its own fix.", related=(1975,))
pr(2092, "adopt", reason="During fast-forward, every insertion collected all siblings, which made 12,002 text nodes in one cell quadratic. Siblings are now collected only for textarea and style, as suggested in 1417. +106/-6 in 4 files with a test. roggernaut reviewed it on 2027-01-02 and it looks good.", next_step="Eoghan: approve the CI run, review and merge.", notes="Moved from Review to Adopt on 2027-01-02. The fast-forward benchmark went from 2,202 to 1,236 ms and replay results did not change. Optional: one redundant style check can go and the tests can be shorter. CI has never run on this head, so a maintainer has to approve the workflows first. A WebGL screenshot test failed once in three local runs without a proven cause. 2115, 2090 and 2068 will each need one import line merged in replayer.test.ts.")
pr(2091, "merge-now", reason="Marks recordings made by the replay proof skill and the CLI with their own jsEntrypoint, so they can be told apart from SDK recordings. +121/-12 in 7 files with tests. Eoghan approved on 2027-01-01, checks pass and the branch is MERGEABLE.", next_step="Justin: read the two small comments from 2027-01-01 and merge.", tags=("commercial",))
pr(2090, "discuss", reason="Adds createCssRewriteCache({ maxBytes }), a caller-owned cache that replayers can share so identical stylesheets are rewritten once. +241/-22 in 13 files with docs and tests, checks green. It is new public API on a path that Eoghan's 1480 would replace. roggernaut reviewed it on 2027-01-02 and suggested accepting a Map from the caller instead.", next_step="Team meeting: decide with 1480 whether hover rewriting keeps postcss; if it does, Eoghan reviews the API.", notes="Checked on 2027-01-02: needs changes if the team wants the option. A budget that is too small makes repeat seeks slower than today (0.5 to 40 ms with 862 KB of CSS). A Map passed in by the caller gives the same speedup with 9 added source lines where the PR has 103, but has no size limit. The gain starts at the second player: 7 to 40 ms less main-thread work each. Decide on 1480 first, because it could replace this option. 1917 and 1897 solve other cases.", related=(1480, 1917, 1897))
pr(2089, "cleanup", reason="A small reorder in a large document head could make rrdom move every stylesheet, which rebuilds them and drops CSSOM rules. It now keeps children that are already in order attached, using a longest increasing subsequence. +306/-1 in 3 files with tests. roggernaut reviewed it on 2027-01-02 and asked for two fixes: a style that the page really moved can keep rules it should lose, and removing the first child still moves every style.", next_step="Author: fix the two cases from the 2027-01-02 review.", notes="Moved from Review to Request clean-up on 2027-01-02. The gain is real: 512 to 1.7 ms with 1,200 styles. A version with 48 added source lines (the PR has 177) handles all tested cases and is available if the author wants it. Known limits of the PR: a style nested in a meta loses its rules when the meta moves, and repeated ids can give the wrong order. 1357 works on the same lost rules with another method and also covers the body.", related=(1357,), message="The two fixes asked for in the 2027-01-02 review are still open: a moved style that keeps rules it should lose, and the case where removing the first child still moves every style. Could you take a look at those?")
pr(2087, "review", reason="Justin records and replays each option of a select multiple, which the format could not express before: assigning select.value cleared the other selections. Reuses the Input event with the option's id. +1509/-68 in 12 files with tests. The author of 2086 reported on 2026-12-18 that the three single-select cases from 2086 still reproduce on this branch.", next_step="Justin: rebase on 2086 once it merges so the single-select cases pass; then Eoghan reviews.", notes="Privacy check when combining this with 2086: in a trial merge, adding a selected attribute to an rr-mask option recorded its text in clear. Neither PR does that alone, so the rebase needs a test for it.", related=(2086,))


ISSUE: dict[int, dict] = {}


def issue(
    number: int,
    triage: str,
    *,
    reason: str,
    next_step: str,
    notes: str = "",
    tags: tuple[str, ...] = (),
    downstream: str = "",
    related: tuple[int, ...] = (),
    message: str = "",
) -> None:
    ISSUE[number] = {
        "triage": triage,
        "reason": reason,
        "notes": notes,
        "next": next_step,
        "tags": list(tags),
        "downstream": downstream,
        "related": list(related),
        "message": message,
    }


issue(1736, "adopt", reason="2103 (merged 2026-12-23) stops recording srcdoc next to the recorded document, which removes the race for new recordings; PR 1905 covers old ones once Eoghan's sandbox change is in.", next_step="Ask the reporter to retest on 2.4.2; close if fixed, or when 1905 merges.", tags=("strengthens-privacy",), related=(1905,))
issue(1609, "adopt", reason="Hidden-input leak, labeled bug and privacy. PR 2097 masks hidden and file inputs under maskAllInputs, superseding 1745 and 1610. Eoghan (2026-10-27) would mask hidden inputs even without maskAllInputs.", next_step="drakonen: land 2097 once Eoghan settles the scope, then close this with 1745 and 1610.", tags=("strengthens-privacy",), related=(2097, 1745, 1610))
issue(1680, "discuss", reason="Cross-origin iframe origins. Eoghan's 1991 and community 1800 both add the parent-side allowlist; 1679 covers only the child side. One trust model to pick.", next_step="Team meeting: pick 1991, 1800 or 1679, land it, then close.", tags=("strengthens-privacy", "security"), related=(1991, 1800, 1679))
issue(1675, "review", reason=":hover regex overflow. Eoghan took it on 2026-10-25: 1681 did not improve either test case, and his draft 1480 avoids the regex entirely.", next_step="Eoghan: finish 1480, then close this and 1681.", related=(1480, 1681), message="Eoghan is on this. #1681 did not reproduce an improvement in his tests; #1480 removes the regex path and is the planned fix.")
issue(1734, "review", reason="Empty CSS declarations (border-top-style: ;) still break replay with CssSyntaxError. PR 1735 strips them with a regex; Eoghan (2025-09-15) says his 1322 approach fixes the same thing.", next_step="Eoghan: pick 1735 or the 1322 approach, land it, then close.", related=(1735, 1322))
issue(874, "adopt", reason="Has PR 1097. Same masking hole as 1488.", next_step="drakonen: keep open until the masking discussion lands.", tags=("strengthens-privacy",), related=(1097, 1488))

issue(1942, "adopt", reason="Network fallback drops status and timing. PR 1962.", next_step="Merge PR 1962, then close.", related=(1962,))
issue(1937, "adopt", reason="rebuild() strips attributes from <img> with srcset. PR 1938. Justin expects the 1475 image rework to cover it too.", next_step="Merge PR 1938, then close.", related=(1938, 1475))
issue(1925, "review", reason="Justin's plan for browser-ready preview assets on preview.cdn.rrweb.com. 1926 already ships npm previews via pkg.pr.new.", next_step="Justin owns it. No intake action.", tags=("maintainer",), message="Tracking issue for preview assets. Justin owns it; no intake action needed.")

issue(1881, "review", reason="Canvas mutations in same-origin iframes. Justin has draft PR 1927.", next_step="Close when 1927 merges.", related=(1927,), tags=("impacts-privacy", "commercial"))
issue(1816, "adopt", reason="A controlled <select> shows the wrong value during forward play and the right one on seek: the option.selected setter hook dropped the event before reaching the select. PR 2086.", next_step="Merge PR 2086, then close.", related=(2086,))
issue(1786, "review", reason="UMD global inconsistency.", next_step="Assign an owner.", tags=("commercial",))
issue(1724, "review", reason="Web-extension broken.", next_step="Assign an owner.", tags=("commercial",))
issue(1720, "review", reason="Cross-origin iframe blanks after parent fullSnapshot. PR 1966 fixes it with four tests; the author reworked it after Eoghan's 2026-10-25 questions.", next_step="Eoghan: re-review 1966, merge, then close.", related=(1966,))
issue(1707, "review", reason="Memory/CPU on rel=preload links.", next_step="Assign an owner. PostHog and Sprig already shipped a production fix for the endless preload-as-style poll.", downstream="PostHog posthog-js 3667 shipped. Sprig/UserLeap rrweb 2 cites this issue and that port.")
issue(1701, "review", reason="Popover API. Modern UI fidelity.", next_step="Assign an owner.", tags=("commercial",))
issue(1690, "review", reason="Mobile DOM order.", next_step="Assign an owner.")
issue(1667, "review", reason="background shorthand expands empty. Related CSSOM bugs.", next_step="Assign an owner.")
issue(1585, "review", reason="Same-origin iframe leaks. 1755, 1958 and 1971 merged; sibling 1628 closed 2026-10-24. Justin's 1975 covers what 1971 left; Eoghan's 1987 merged on 2026-12-04.", next_step="Ask the reporter to re-test on the next release, then close.", related=(1975,), message="#1971 merged on 2026-10-24 and releases the iframe observers and buffers on teardown (2.2.1). Could you re-test on that release? #1975 and #1987 cover two remaining leaks if you still see growth.")
issue(1626, "review", reason="Adopted stylesheets missing from first full snapshot.", next_step="Assign an owner. Amplitude already ships the full-snapshot inline.", related=(1567,), downstream="Amplitude rrweb 101.")
issue(1567, "review", reason="Adopted stylesheets missing from first full snapshot. PR 1949 adds them to the snapshot format for direct rrweb-snapshot users, which is a format decision.", next_step="Decide 1949 in the team meeting. Amplitude already ships the full-snapshot inline.", related=(1626, 1949), downstream="Amplitude rrweb 101.")
issue(1577, "review", reason="Duplicate cross-origin message listeners.", next_step="Assign an owner.", tags=("impacts-privacy",))
issue(1564, "review", reason="Table alignment in replay.", next_step="Assign an owner.")
issue(1505, "review", reason="all: unset expansion.", next_step="Assign an owner.")
issue(1488, "review", reason="maskInputFn skipped. The related 1385 was closed on 2026-12-19: 2.4.1 passes initial input values through maskInputFn.", next_step="Ask the reporter to retest on 2.4.2; what is left belongs to 1097.", tags=("strengthens-privacy",), related=(1097, 874))
issue(1395, "review", reason="Grid template areas. PR 1586. Chrome 152 serializes grid-template-areas correctly (checked 2026-11-06), so the bug is fixed upstream in current Chrome.", next_step="Eoghan: close if the supported Chrome range no longer needs 1586; otherwise review 1586.", related=(1586,), downstream="Amplitude rrweb 126.")
issue(423, "review", reason="Inline/blob workers vs CSP.", next_step="Keep open with 1699.", tags=("strengthens-privacy", "security"), related=(1699,))
issue(1699, "review", reason="Inline/blob workers vs CSP.", next_step="Keep open with 423.", tags=("strengthens-privacy", "security"), related=(423,))
issue(88, "review", reason="removeChild DOMException. Ancient, 17 comments; PR 1907 reworked this handling and merged on 2026-12-18.", next_step="Ask for a retest on 2.4.2, then close.")

issue(1918, "discuss", reason="inlineImages encodes full natural resolution with no cap. Retention cost and high-res PII.", next_step="Team meeting.", tags=("impacts-privacy", "commercial"))
issue(1913, "discuss", reason="UNSAFE_replayCanvas adds allow-scripts. Documented unsafe, still a footgun.", next_step="Answer with the sandbox ADR, then close or turn into implement-the-ADR.", tags=("impacts-privacy", "security"))
issue(1899, "discuss", reason="Replay pre-process plugins.", next_step="Team meeting.", tags=("commercial",))
issue(1896, "discuss", reason="More pseudo-classes. PR 1897. Justin replied 2026-09-16; the authors are exploring an rrweb-level version.", next_step="Decide with PR 1897.", tags=("commercial",), related=(1897,))
issue(1880, "discuss", reason="Record a subtree only. Can strengthen privacy (less capture) and is commercially useful for widgets.", next_step="Team meeting with 111. Justin pointed 1659 here on 2026-12-19, so this is the tracking issue.", tags=("impacts-privacy", "commercial"), related=(111,))
issue(111, "discuss", reason="Record a subtree only.", next_step="Team meeting with 1880.", tags=("impacts-privacy", "commercial"), related=(1880,))
issue(1773, "discuss", reason="Remote control / MITM. Recommend reject, but confirm the product line.", next_step="Confirm out of scope, then close with 987.", tags=("commercial", "impacts-privacy"), related=(987,))
issue(987, "discuss", reason="Remote control / MITM. Recommend reject.", next_step="Confirm out of scope, then close with 1773.", tags=("commercial", "impacts-privacy"), related=(1773,))
issue(1644, "discuss", reason="Fine-grained blocking, with PR 1642. Eoghan answered on 2026-11-06: maskAllInputs may already cover it, an unmask option is in progress, and masking is being reworked; he asked what needs blocking rather than masking.", next_step="Reporter: answer Eoghan's 2026-11-06 question; then discuss with PR 1642 against the policy API.", tags=("strengthens-privacy", "commercial"), related=(1642,))
issue(1581, "discuss", reason="Mask attributes. PR 1257 adds a maskAttributeFn for it. Labelled privacy and assigned to drakonen on 2026-11-06; Eoghan noted the same day that its tests should be rechecked against current main.", next_step="drakonen: settle attribute masking with PR 1257 inside the privacy policy design. Do not land a second API.", tags=("strengthens-privacy", "commercial"), related=(1257,))
issue(1563, "discuss", reason="maskAllText flag. Eoghan replied on 2026-11-06 that privacy options are under review and may land at the policy level, and pointed at maskTextSelector: \"*\" for now.", next_step="Fold into the privacy-at-capture discussion.", tags=("strengthens-privacy",))
issue(1560, "discuss", reason="Cut / merge / clip sessions.", next_step="Team meeting with Yun 1149 / 398 / 160.", tags=("commercial",), related=(1149, 398, 160))
issue(398, "discuss", reason="Session cutter / clip.", next_step="Team meeting with 1149 / 1560 / 160.", tags=("commercial",), related=(1149, 1560, 160))
issue(160, "discuss", reason="Session cutter / clip.", next_step="Team meeting with 1149 / 1560 / 398.", tags=("commercial",), related=(1149, 1560, 398))
issue(1528, "discuss", reason="Sanitization vs sandbox. Same debate as the ADR.", next_step="Answer with the sandbox ADR.", tags=("impacts-privacy", "security"))
issue(1491, "discuss", reason="CSS animation currentTime.", next_step="Team meeting.", tags=("commercial",))
issue(1547, "discuss", reason="Snapshot / mutation perf. 1652 merged 2026-09-17; 1933 carries the throttling from closed 1694.", next_step="Re-measure after 1933, then close or keep.", tags=("commercial",), related=(1933,))
issue(1143, "discuss", reason="Web Animations API.", next_step="Yun: bring to the team meeting.", tags=("commercial",))
issue(419, "discuss", reason="rrdom as an analytics engine. Strategic, not a bug.", next_step="Keep until the matching discussion happens.", tags=("commercial",))
issue(860, "discuss", reason="Deferred / asset events. The assets PRs.", next_step="Discuss with 1475.", tags=("impacts-privacy", "commercial"), related=(1475,))

CLEANUP_ISSUES = {
    1824, 1727, 1713, 1650, 1608, 1595, 1558, 1514, 1473, 1232, 1192, 1075, 951, 377, 1622, 1723,
}
for n in CLEANUP_ISSUES:
    extra = {
        1622: "Turbo on M1.",
        1723: "pauseAnimation docs question.",
    }.get(n, "Need a reproduction, English summary, or a reduced test case.")
    issue(n, "cleanup", reason=extra, next_step="Use the issue template; close after 14 days of silence. Label reproduction needed.")

issue(1878, "reject", reason="Captcha/stealth evasion is out of scope and hostile to end users.", next_step="Close. Do not help hide recording from the page or from the user.", tags=("impacts-privacy",))
issue(1801, "reject", reason="WeChat mini programs / React Native are not DOM.", next_step="Close as out of scope.")
issue(1048, "reject", reason="IE11.", next_step="Close.")
# --- New since 2026-11-06 ---
issue(2054, "adopt", reason="Recording aborts with an uncaught SecurityError when a canvas is tainted by a cross-origin image. PR 2055.", next_step="Justin: merge PR 2055 (approved, needs a Prettier push), then close.", related=(2055,))
issue(2025, "adopt", reason="absolutifyURLs produces broken urls when .. crosses the root or the base query contains a slash. PR 2026.", next_step="Merge PR 2026, then close.", related=(2026,))
issue(2007, "adopt", reason="The pre-release privacy suite found property setters recorded on blocked canvases in all three engines. PR 2053.", next_step="Merge PR 2053, then close.", tags=("strengthens-privacy",), related=(2053,))
issue(1190, "discuss", reason="recordCrossOriginIframes posts the child frame's recording to whichever page frames it, so any site that embeds the page and runs rrweb receives its content. Asks for a setting that names the trusted origin. Eoghan agreed on 2023-07-07 that a config setting is the only way and invited a PR; 1256, 1679, 1800 and 1991 are the four attempts.", next_step="Team meeting: pick 1991, 1800 or 1679, land it, then close.", tags=("strengthens-privacy", "security"), related=(1680, 1991, 1800, 1679, 1256))
issue(443, "review", reason="A strict CSP on the page that hosts the player stops the replay iframe from loading the recording's assets. Opened by Sentry's David Cramer in 2020, who proposed the iframe csp attribute; PR 1766 implements exactly that and is stuck on documenting that the attribute is Chrome-only.", next_step="Keep open with PR 1766. Close if 1766 is closed without a replacement.", tags=("security",), related=(1766,))
issue(2109, "review", reason="browser-client drops a first snapshot over the 1 MB WebSocket limit without a retry and splits it from its metadata, so the recording cannot be played. Worst on pages with multi-byte text, because the limit was checked in characters. PR 2114.", next_step="Justin: review PR 2114, then close.", tags=("commercial",), related=(2114,))


TAG_LABEL = {
    "approved": "Approved",
    "waiting-on-review": "Waiting on review",
    "changes-requested": "Changes requested",
    "strengthens-privacy": "Strengthens privacy",
    "impacts-privacy": "Impacts privacy",
    "security": "Security",
    "commercial": "Commercial",
    "posthog-backed": "PostHog-backed",
    "posthog-shipped": "PostHog shipped",
    "posthog-declined": "PostHog declined",
    "posthog-in-fork": "In PostHog fork — do not adopt",
    "posthog-nudge": "PostHog nudge",
    "sentry-backed": "Sentry-backed",
    "datadog-diverged": "Datadog diverged",
    "newrelic-backed": "New Relic-backed",
    "amplitude-backed": "Amplitude-backed",
    "mixpanel-backed": "Mixpanel-backed",
    "grafana-backed": "Grafana-backed",
    "sprig-backed": "Sprig-backed",
    "launchdarkly-backed": "LaunchDarkly-backed",
    "highlight-backed": "Highlight-backed",
    "privacy-overlap": "Privacy-at-capture overlap",
    "maintainer-close": "Maintainer close",
    "draft": "Draft",
    "maintainer": "Maintainer",
    "community": "Community",
    "bulk-updated": "Bulk-updated 2026-06-08",
}

TAG_RANK = {
    "approved": 0,
    "posthog-backed": 1,
    "posthog-shipped": 2,
    "strengthens-privacy": 3,
    "impacts-privacy": 4,
    "security": 4.5,
    "privacy-overlap": 5,
    "waiting-on-review": 6,
    "changes-requested": 7,
    "maintainer-close": 8,
    "commercial": 9,
    "posthog-declined": 10,
    "posthog-in-fork": 11,
    "posthog-nudge": 12,
    "mixpanel-backed": 12.1,
    "amplitude-backed": 12.2,
    "newrelic-backed": 12.3,
    "grafana-backed": 12.4,
    "sprig-backed": 12.5,
    "launchdarkly-backed": 12.6,
    "highlight-backed": 12.7,
    "sentry-backed": 12.8,
    "datadog-diverged": 12.9,
    "draft": 13,
    "maintainer": 14,
    "community": 15,
    "bulk-updated": 16,
}


def ev(label: str, url: str, note: str = "") -> dict:
    return {"label": label, "url": url, "note": note}


PH = "https://github.com/PostHog/posthog-js"
MX = "https://github.com/mixpanel/rrweb"
AMP = "https://github.com/amplitude/rrweb"
NR = "https://github.com/newrelic-forks/rrweb"
DD = "https://github.com/DataDog/browser-sdk"
GF = "https://github.com/grafana/rrweb"
LD = "https://github.com/launchdarkly/rrweb"
UL = "https://github.com/UserLeap/rrweb"
HL = "https://github.com/highlight/rrweb"

PH_DIVERGENCE = "https://github.com/PostHog/posthog-js/issues/3766"

PH_TRACKER = ev(
    "PostHog/posthog-js#3765",
    f"{PH}/issues/3765",
    "Their public pull-in tracker. Evidence is the row for this upstream PR.",
)
PH_ALREADY = ev(
    "PostHog/posthog-js#3765",
    f"{PH}/issues/3765",
    "Listed as already in their vendored rrweb (verified by them, not re-verified here).",
)
PH_ADOPT = ev(
    "PostHog/posthog-js#3765",
    f"{PH}/issues/3765",
    "On their adopt / adopt-high list. Not treated as shipped unless a port PR is linked.",
)
PH_DECLINE = ev(
    "PostHog/posthog-js#3765",
    f"{PH}/issues/3765",
    "They explicitly declined to adopt this from that review.",
)
PH_NUDGE = ev(
    "PostHog/posthog-js#3765",
    f"{PH}/issues/3765",
    "On their own-open / nudge list — needs tests or a cluster decision.",
)

# Links to the vendor PR/issue that provides the evidence. Only rows we
# actually opened. Datadog is an in-tree fork that has diverged.
EVIDENCE: dict[int, list[dict]] = {
    1737: [PH_ADOPT],
    1802: [PH_ALREADY],
    1688: [
        PH_ALREADY,
        ev("mixpanel/rrweb#10", f"{MX}/pull/10", "Shipped the MediaInteraction isSupportedMediaElement guard. Their write-up cites the weaker duplicate 1798, not this PR."),
    ],
    1691: [
        PH_ALREADY,
        ev("grafana/rrweb#31", f"{GF}/pull/31", "Independent re-implementation of skip-unchanged setAttribute in rrdom diffProps (plus SVG NS + iframe src coverage). Open on their fork."),
    ],
    1711: [PH_ALREADY],
    1770: [PH_ALREADY],
    1814: [PH_ADOPT],
    1697: [ev("PostHog/posthog-js#4131", f"{PH}/pull/4131", "Shipped adopt of this PR (plus a Set hoist). Checkout timers can still unfreeze.")],
    1934: [
        PH_ADOPT,
        ev("PostHog/posthog-js#3766", PH_DIVERGENCE, "Their divergence tracker says this PR overtook their own iframe keepalive patch (4128) with a tighter MutationObserver-only scope. They plan a review comment, not a port."),
    ],
    1873: [
        ev("PostHog/posthog-js#4129", f"{PH}/pull/4129", "Shipped adopt. At port time: shadow roots were not filtered; empty [] observed no attributes."),
        ev("PostHog/posthog-js#3766", PH_DIVERGENCE, "They plan review comments on shadow-root plumbing and an empty-array guard."),
    ],
    1302: [
        ev("PostHog/posthog-js#4130", f"{PH}/pull/4130", "Shipped adopt. They kept has→delete→add."),
        ev("PostHog/posthog-js#4697", f"{PH}/pull/4697", "Empty-payload early return skips addedSet reset — still missing in this tree."),
    ],
    1745: [
        PH_ADOPT,
        ev("mixpanel/rrweb#4", f"{MX}/pull/4", "Re-implemented hidden-input masking (maskInputOptions.hidden)."),
    ],
    1610: [
        PH_TRACKER,
        ev("mixpanel/rrweb#4", f"{MX}/pull/4", "They shipped a hidden-input fix. Close this duplicate; keep 1745."),
    ],
    1912: [
        ev("mixpanel/rrweb#18", f"{MX}/pull/18", "Shipped placeholder masking when input masking is on."),
        ev("newrelic-forks/rrweb#19", f"{NR}/pull/19", "Same product: mask placeholder via maskInputValue. Closed unmerged on their fork."),
        ev("DataDog/browser-sdk#1660", f"{DD}/pull/1660", "Datadog hides placeholders under mask privacy in their own recorder — not a port of this PR."),
    ],
    1798: [
        ev("mixpanel/rrweb#10", f"{MX}/pull/10", "They shipped this weaker duplicate and cited it as the upstream. Prefer 1688 + 1673."),
    ],
    1978: [
        ev("amplitude/rrweb#102", f"{AMP}/pull/102", "Closed-mode shadow mutation capture (patchAttachShadow used element.shadowRoot which is null for closed roots). Open, not merged. Same need as this PR and closed 1739."),
        ev("highlight/rrweb#118", f"{HL}/pull/118", "Salesforce LWC / closed shadow recording. Same product need, not a port of this PR."),
    ],
    1988: [
        ev("PostHog/posthog-js#5244", f"{PH}/pull/5244", "Eoghan asked the author there to upstream the ShadowRoot walk-up jump and its tests on top of 1652. This PR is that port."),
    ],
    1586: [
        ev("amplitude/rrweb#126", f"{AMP}/pull/126", "Serialize grid-template-areas faithfully (mobile replay overlap). Same Chrome grid-template hole. Open, not merged."),
    ],
    1641: [
        PH_NUDGE,
        ev("amplitude/rrweb#101", f"{AMP}/pull/101", "Shipped inline adoptedStyleSheets in the full snapshot so dropped incremental style events cannot leave shadow CSS empty."),
        ev("amplitude/rrweb#133", f"{AMP}/pull/133", "Follow-up: inline adoptedStyleSheets on mutation add as well. Open."),
    ],
    1766: [
        ev("launchdarkly/rrweb#36", f"{LD}/pull/36", "Shipped optional replayer CSP (cspContent → meta http-equiv). Same product need, different API than this PR’s iframe CSP."),
    ],
    1707: [
        ev("PostHog/posthog-js#3667", f"{PH}/pull/3667", "Shipped: stop polling preload-as-style <link> forever (Next.js chunked CSS)."),
        ev("UserLeap/rrweb#2", f"{UL}/pull/2", "Sprig/UserLeap shipped the same preload event-listener leak fix; their write-up cites this issue and PostHog 3667."),
    ],
    1395: [
        ev("amplitude/rrweb#126", f"{AMP}/pull/126", "Amplitude’s grid-template-areas serializer. Review with PR 1586."),
    ],
    1626: [
        ev("amplitude/rrweb#101", f"{AMP}/pull/101", "Shipped inline adoptedStyleSheets in the full snapshot."),
    ],
    1567: [
        ev("amplitude/rrweb#101", f"{AMP}/pull/101", "Shipped inline adoptedStyleSheets in the full snapshot."),
    ],
    1800: [ev("mixpanel/rrweb#9", f"{MX}/pull/9", "Their public fork has allowedIframeOrigins (own cross-origin port).")],
    1609: [
        ev("mixpanel/rrweb#4", f"{MX}/pull/4", "Re-implemented hidden-input masking."),
        ev("PostHog/posthog-js#3765", f"{PH}/issues/3765", "They list upstream 1745, not 1610."),
    ],
    1680: [ev("mixpanel/rrweb#9", f"{MX}/pull/9", "Mixpanel already ships an iframe-origin allowlist in their fork.")],
    1469: [PH_ADOPT],
    1635: [PH_NUDGE],
    1642: [PH_ADOPT],
    1686: [PH_NUDGE],
    1164: [PH_ADOPT],
    1097: [PH_ADOPT],
    1257: [PH_ADOPT],
    1356: [PH_DECLINE],
    1373: [PH_DECLINE],
    1313: [PH_ADOPT],
    1463: [PH_ADOPT],
    1428: [PH_ADOPT],
    1413: [PH_ALREADY],
    1462: [PH_ALREADY],
    724: [PH_ALREADY],
    558: [PH_ADOPT],
    1320: [PH_ADOPT],
    1854: [
        ev("PostHog/posthog-js#4128", f"{PH}/pull/4128", "Shipped adopt. Already on upstream main."),
        ev("PostHog/posthog-js#4325", f"{PH}/pull/4325", "Later widened Safari keepalive to WebKit."),
    ],
}

EVIDENCE_TAGS: dict[int, tuple[str, ...]] = {
    1912: ("mixpanel-backed", "newrelic-backed"),
    1745: ("mixpanel-backed",),
    1610: ("mixpanel-backed",),
    1800: ("mixpanel-backed",),
    1609: ("mixpanel-backed",),
    1680: ("mixpanel-backed",),
    1688: ("mixpanel-backed",),
    1798: ("mixpanel-backed",),
    1691: ("grafana-backed",),
    1978: ("amplitude-backed", "highlight-backed"),
    1586: ("amplitude-backed",),
    1395: ("amplitude-backed",),
    1641: ("amplitude-backed",),
    1626: ("amplitude-backed",),
    1567: ("amplitude-backed",),
    1766: ("launchdarkly-backed",),
    1707: ("sprig-backed", "posthog-shipped"),
}


def load_json(path: Path):
    return json.loads(path.read_text())


def previous_buckets() -> dict[str, str]:
    return load_json(PREVIOUS)["buckets"] if PREVIOUS.exists() else {}


def who_of(login: str) -> tuple[str, str]:
    if login in MAINTAINERS:
        return "maintainer", MAINTAINERS[login]
    return "community", "Community"


def _sentence(text: str) -> str:
    text = (text or "").strip()
    if not text:
        return ""
    return text if text.endswith((".", "!", "?")) else text + "."


def _keep_ref(related: list) -> str | None:
    return f"#{related[0]}" if related else None


def _close_footer(kind: str) -> str:
    if kind == "pr":
        return (
            "If this is still relevant, please open a new PR against current `main` "
            "with a rebase, a changeset, and a regression test. We’re closing stale "
            "work so intake can restart."
        )
    return (
        "If this is still relevant, please open a new issue with a reduced "
        "reproduction on a current release. We’re closing stale work so intake "
        "can restart."
    )


def compose_message(kind: str, overlay: dict, who: str) -> str:
    if overlay.get("message"):
        return overlay["message"]
    triage = overlay["triage"]
    reason = _sentence(overlay.get("reason") or "")
    next_step = _sentence(overlay.get("next") or "")
    related = overlay.get("related") or []
    tags = overlay.get("tags") or []
    keep = _keep_ref(related)
    noun = "pull request" if kind == "pr" else "issue"

    if triage in ("close", "reject"):
        if keep:
            return (
                f"Closing in favor of {keep}, which covers the same ground. "
                "Please move any extra test cases there.\n\n"
                f"{reason}\n\n{_close_footer(kind)}"
            )
        lowered = reason.lower()
        if any(
            token in lowered
            for token in (
                "out of scope",
                "stealth",
                "captcha",
                "mitm",
                "remote control",
                "wechat",
                "profiler",
            )
        ):
            return (
                "rrweb records and replays the DOM. Remote control, captcha evasion, "
                "and host-app MITM are out of scope for this repo. Please don’t "
                f"re-open that class of request.\n\n{reason}"
            )
        if who == "maintainer":
            return (
                f"Closing this stale {noun} as part of intake cleanup.\n\n"
                f"{reason}\n\n{_close_footer(kind)}"
            )
        return (
            f"Closing this {noun} as part of intake cleanup.\n\n"
            f"{reason}\n\n{_close_footer(kind)}"
        )

    if triage == "cleanup":
        if kind == "issue":
            return (
                "Thanks for filing this. We need a reduced reproduction, an English "
                "summary, or a failing fixture before we can spend review time on it. "
                "If that doesn’t happen in two weeks we’ll close it; open a new issue "
                f"if this is still relevant.\n\n{reason}"
            )
        if who == "maintainer":
            return (
                "This still needs a rebase / tests / split before review is worth "
                "the time. If it stays stale we should close it and open a new PR "
                f"against current `main` if it is still relevant.\n\n{reason}\n\n{next_step}"
            ).strip()
        return (
            "Thanks for this — the direction looks useful. Before we can review it on "
            "current `main`, please rebase, add a changeset, and add a regression test "
            "for the reported case. If that doesn’t happen in two weeks we’ll close "
            "it; open a new PR if this is still relevant.\n\n"
            f"{reason}"
        )

    if triage == "review":
        if "changes-requested" in tags:
            return (
                "A maintainer already reviewed this. Please address the requested "
                "changes and we’ll pick it back up — no need to re-review from "
                f"scratch.\n\n{reason}"
            )
        if kind == "issue":
            return (
                "This looks like a real bug or a small, well-scoped feature. "
                f"Putting it in the individual-review queue.\n\n{reason}\n\n{next_step}"
            ).strip()
        return (
            "Could someone from core take a look at this? It’s a focused change, "
            f"not a product-strategy fork.\n\n{reason}\n\n{next_step}"
        ).strip()

    if triage == "discuss":
        return (
            "Holding this for a team discussion rather than merging or closing from "
            f"the thread.\n\n{reason}"
        )

    if triage == "merge-now":
        return f"Review is already done. Merging this onto current `main`.\n\n{reason}"

    if triage == "adopt":
        extra = f" Related: {', '.join(f'#{n}' for n in related)}." if related else ""
        if kind == "issue":
            return (
                f"This has a known fix in the adopt queue.{extra}\n\n{reason}\n\n{next_step}"
            ).strip()
        return (
            "This looks small and correct enough to adopt after rebase + green CI. "
            f"Approving.\n\n{reason}{extra}"
        )

    return (
        "Closing as part of intake cleanup. This was not individually reviewed "
        "in the first pass: questions go to the guide, 2.0 duplicates to 1671, "
        "privacy duplicates to the policy comment, and reports without a reduced "
        f"fixture need a reproduction.\n\n{reason}\n\n{_close_footer(kind)}"
    )


def upstream_labels(raw: dict) -> list[str]:
    return sorted(lab if isinstance(lab, str) else lab["name"] for lab in raw.get("labels") or [])


def upstream_assignees(raw: dict) -> list[str]:
    return sorted(a["login"] for a in raw.get("assignees") or [])


def assemble() -> list[dict]:
    snapshot = load_json(SNAPSHOT)
    prs = snapshot["pr"]
    issues = snapshot["issue"]
    items: list[dict] = []
    missing_prs = []

    for raw in prs:
        n = raw["number"]
        overlay = PR.get(n)
        if overlay is None:
            missing_prs.append(n)
            overlay = {
                "triage": "review",
                "reason": "Open at snapshot; not given a dedicated row.",
                "notes": "",
                "next": "Skim title and files; then bucket.",
                "tags": [],
                "downstream": "",
                "related": [],
                "message": "",
            }
        login = (raw.get("author") or {}).get("login") or "unknown"
        who_kind, who_label = who_of(login)
        tags = list(overlay["tags"])
        if who_kind == "maintainer":
            tags.append("maintainer")
        else:
            tags.append("community")
        if raw.get("isDraft"):
            tags.append("draft")
        decision = raw.get("reviewDecision") or ""
        if decision == "APPROVED":
            tags.append("approved")
        elif decision == "CHANGES_REQUESTED":
            tags.append("changes-requested")
        elif not raw.get("isDraft") and decision in ("REVIEW_REQUIRED", ""):
            tags.append("waiting-on-review")
        if (raw.get("updatedAt") or "").startswith("2026-06-08"):
            tags.append("bulk-updated")
        if "security" in upstream_labels(raw):
            tags.append("security")
        for t in EVIDENCE_TAGS.get(n, ()):
            tags.append(t)
        # de-dupe preserving order
        seen = set()
        uniq = []
        for t in tags:
            if t not in seen:
                seen.add(t)
                uniq.append(t)
        items.append(
            {
                "id": n,
                "kind": "pr",
                "title": raw["title"],
                "url": raw.get("url") or f"https://github.com/rrweb-io/rrweb/pull/{n}",
                "author": login,
                "authorName": (raw.get("author") or {}).get("name") or login,
                "createdAt": raw["createdAt"],
                "updatedAt": raw["updatedAt"],
                "draft": bool(raw.get("isDraft")),
                "reviewDecision": decision or "NONE",
                "who": who_kind,
                "whoLabel": who_label,
                "triage": overlay["triage"],
                "tags": uniq,
                "next": overlay["next"],
                "reason": overlay["reason"],
                "notes": overlay["notes"],
                "downstream": overlay["downstream"],
                "downstreamLinks": EVIDENCE.get(n, []),
                "related": overlay["related"],
                "message": compose_message("pr", overlay, who_kind),
                "additions": raw.get("additions"),
                "deletions": raw.get("deletions"),
                "changedFiles": raw.get("changedFiles"),
                "mergeable": raw.get("mergeable"),
                "labels": upstream_labels(raw),
                "assignees": upstream_assignees(raw),
            }
        )

    if missing_prs:
        raise SystemExit(f"Missing PR overlay for: {missing_prs}")

    for raw in issues:
        n = raw["number"]
        overlay = ISSUE.get(n)
        if overlay is None:
            overlay = {
                "triage": "bulk",
                "reason": "Not individually reviewed in the first pass (~180 issues).",
                "notes": "Bulk rule: questions → guide; 2.0 dupes → 1671; privacy dupes → policy comment; Chinese-only with no fixture → ask for a reduced case.",
                "next": "Apply bulk hygiene. Do not spend a review slot unless a repro appears.",
                "tags": [],
                "downstream": "",
                "related": [],
                "message": "",
            }
        login = (raw.get("author") or {}).get("login") or "unknown"
        who_kind, who_label = who_of(login)
        tags = list(overlay["tags"])
        tags.append("maintainer" if who_kind == "maintainer" else "community")
        if (raw.get("updatedAt") or "").startswith("2026-06-08"):
            tags.append("bulk-updated")
        if "security" in upstream_labels(raw):
            tags.append("security")
        for t in EVIDENCE_TAGS.get(n, ()):
            tags.append(t)
        seen = set()
        uniq = []
        for t in tags:
            if t not in seen:
                seen.add(t)
                uniq.append(t)
        items.append(
            {
                "id": n,
                "kind": "issue",
                "title": raw["title"],
                "url": raw.get("url") or f"https://github.com/rrweb-io/rrweb/issues/{n}",
                "author": login,
                "authorName": (raw.get("author") or {}).get("name") or login,
                "createdAt": raw["createdAt"],
                "updatedAt": raw["updatedAt"],
                "draft": False,
                "reviewDecision": "",
                "who": who_kind,
                "whoLabel": who_label,
                "triage": overlay["triage"],
                "tags": uniq,
                "next": overlay["next"],
                "reason": overlay["reason"],
                "notes": overlay["notes"],
                "downstream": overlay["downstream"],
                "downstreamLinks": EVIDENCE.get(n, []),
                "related": overlay["related"],
                "message": compose_message("issue", overlay, who_kind),
                "additions": None,
                "deletions": None,
                "changedFiles": None,
                "mergeable": None,
                "labels": upstream_labels(raw),
                "assignees": upstream_assignees(raw),
            }
        )

    previous = previous_buckets()
    for item in items:
        was = previous.get(f"{item['kind']}:{item['id']}")
        item["change"] = None if not previous else "new" if was is None else "moved" if was != item["triage"] else None
        item["movedFrom"] = was if item["change"] == "moved" else None

    items.sort(key=lambda x: (0 if x["kind"] == "pr" else 1, -x["id"]))
    return items


HTML_HEAD = r"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>rrweb intake triage — {{SNAPSHOT_DATE}}</title>
<meta name="claude:search" content="A triage board for the open pull requests and issues of rrweb, the open source session replay library. A filterable list on the left and one item in full on the right, with its bucket, next step, reasoning and a suggested comment to copy. Dark navy page with gold accents. Also known as an intake board, PR review queue or backlog." />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400..700&display=swap" rel="stylesheet" />
<style>
  /* rrweb.com's navy, ink and gold. */
  :root {
    --bg: #0d2035;
    --bg-top: #142e4a;
    --bg-bottom: #050c16;
    --popover: #0a1325;
    --ink: #dbe2fd;
    --bright: #f3f5ff;
    --muted: rgb(219 226 253 / 0.72);
    --card: rgb(219 226 253 / 0.035);
    --raised: rgb(219 226 253 / 0.08);
    --line: rgb(219 226 253 / 0.12);
    --control: rgb(219 226 253 / 0.3);
    --gold: #eec202;
    --button: #ffe373;
    --on-gold: #0a1325;
    --merge-now: #eec202;
    --adopt: #8fe0b5;
    --review: #9db8ff;
    --discuss: #c4a8ff;
    --cleanup: #f2a0c8;
    --close: #b3bdd4;
    --reject: #ff8f7e;
    --bulk: #7f8ba6;
    --display: "Space Grotesk", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    color-scheme: dark;
  }
  * { box-sizing: border-box; min-width: 0; }
  html { background: var(--bg-bottom); scrollbar-color: rgb(219 226 253 / 0.25) transparent; }
  body {
    margin: 0; min-height: 100dvh; display: flex; flex-direction: column; color: var(--ink);
    font: 15px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  body::before {
    content: ""; position: fixed; inset: 0; z-index: -1;
    background: linear-gradient(180deg, var(--bg-top), var(--bg) 48%, var(--bg-bottom));
  }
  h1, h2, h3, button, select, .display { font-family: var(--display); }
  h1, h2, h3, p, dl, dd { margin: 0; }
  a { color: var(--button); text-underline-offset: 2px; }
  a:hover { color: #fff0b0; }
  :focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
  button, select { color: var(--ink); cursor: pointer; }
  svg { width: 14px; height: 14px; flex: none; stroke: currentColor; fill: none; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }

  header.page {
    display: flex; flex-wrap: wrap; align-items: center; gap: 10px 24px; padding: 12px 20px;
    border-bottom: 1px solid var(--line); background: rgb(10 19 37 / 0.45);
  }
  h1 { font-size: 20px; font-weight: 700; letter-spacing: -0.04em; color: var(--bright); white-space: nowrap; }
  .snapshot { font-size: 13px; color: var(--muted); white-space: nowrap; }
  #buckets { display: flex; flex-wrap: wrap; gap: 6px; }

  .pill, .btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 32px; padding: 0 11px;
    border: 1px solid var(--line); border-radius: 8px; background: var(--card);
    font-size: 13px; font-weight: 500; line-height: 1; white-space: nowrap; text-decoration: none; color: var(--ink); flex: none;
  }
  .pill:hover, .btn:hover { border-color: var(--control); background: var(--raised); color: var(--bright); }
  .pill .n { color: var(--muted); font-variant-numeric: tabular-nums; }
  .pill[aria-pressed="true"], .pill[aria-expanded="true"] { background: rgb(219 226 253 / 0.16); border-color: rgb(219 226 253 / 0.45); color: var(--bright); }
  .pill[aria-pressed="true"] .n { color: var(--bright); }
  .btn.primary { background: var(--button); border-color: var(--button); color: var(--on-gold); font-weight: 700; }
  .btn.primary:hover { background: #fff0b0; }
  .btn.copied, .btn.done-on { border-color: var(--adopt); color: var(--adopt); }
  .btn[aria-disabled="true"] { opacity: 0.35; pointer-events: none; }
  .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--c, var(--bulk)); flex: none; }

  .panes { flex: 1; display: grid; grid-template-columns: minmax(300px, 400px) minmax(0, 1fr); min-height: 0; }
  .list-pane { display: flex; flex-direction: column; border-right: 1px solid var(--line); background: rgb(10 19 37 / 0.3); min-height: 0; }
  .list-tools { display: grid; gap: 8px; padding: 12px 14px 10px; border-bottom: 1px solid var(--line); }
  .tool-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  input[type="search"], select {
    min-height: 34px; padding: 0 10px; border: 1px solid var(--control); border-radius: 8px;
    background: var(--popover); color: var(--ink); font-size: 13px;
  }
  input[type="search"] { width: 100%; font-family: inherit; font-size: 15px; }
  input::placeholder { color: var(--muted); }
  #more { display: grid; gap: 10px; padding: 4px 2px 2px; max-height: 45dvh; overflow-y: auto; }
  #more[hidden] { display: none; }
  .selects { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .selects label { display: grid; grid-template-columns: 58px 1fr; align-items: center; gap: 4px; font-size: 12px; color: var(--muted); }
  .check { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; cursor: pointer; }
  .check input { accent-color: var(--gold); width: 16px; height: 16px; }
  .count { display: flex; justify-content: space-between; gap: 10px; min-height: 20px; font-size: 12.5px; color: var(--muted); }
  .link { border: 0; padding: 0; background: none; color: var(--button); font-size: 13px; text-decoration: underline; text-underline-offset: 2px; white-space: nowrap; }

  #list { overflow-y: auto; flex: 1; min-height: 0; scroll-padding: 40px 0 8px; }
  .group {
    position: sticky; top: -1px; z-index: 1; display: flex; align-items: center; gap: 8px; padding: 9px 14px 8px;
    background: #10253c; border-bottom: 1px solid var(--line); font-size: 13px; font-weight: 700; color: var(--bright);
  }
  .group .n { color: var(--muted); font-weight: 500; }
  .item { display: grid; gap: 3px; padding: 9px 14px; border-bottom: 1px solid rgb(219 226 253 / 0.07); color: inherit; text-decoration: none; }
  .item:hover { background: rgb(219 226 253 / 0.05); color: inherit; }
  .item:focus-visible { outline-offset: -2px; }
  .item[aria-current="true"] { background: rgb(219 226 253 / 0.14); }
  .item-title {
    font-size: 14px; line-height: 1.35; color: var(--bright); overflow: hidden;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow-wrap: anywhere;
  }
  .item-meta { display: flex; align-items: center; gap: 7px; font-size: 12px; color: var(--muted); white-space: nowrap; }
  .item-meta .owner { overflow: hidden; text-overflow: ellipsis; }
  .item-meta svg { width: 12px; height: 12px; }
  .num { flex: none; font-family: var(--display); font-weight: 500; font-variant-numeric: tabular-nums; }
  .badge { margin-left: auto; color: var(--gold); font-weight: 600; }
  .item.done .item-title { text-decoration: line-through; opacity: 0.6; }
  .empty { padding: 28px 14px; color: var(--muted); }

  #detail { overflow-y: auto; min-height: 0; padding: 18px 32px 64px; }
  .detail-in { max-width: 820px; }
  .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .bar .where { font-size: 13px; color: var(--muted); margin-right: auto; padding-left: 4px; }
  .back { display: none; }
  h2 { font-size: 27px; line-height: 1.2; font-weight: 700; letter-spacing: -0.03em; color: var(--bright); margin: 22px 0 10px; overflow-wrap: anywhere; text-wrap: pretty; }
  h2:focus { outline: none; }
  .kicker { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; font-size: 14px; }
  .kicker .bucket { display: inline-flex; align-items: center; gap: 7px; font-family: var(--display); font-weight: 700; color: var(--c); }
  .change { color: var(--gold); font-weight: 600; }
  .facts { display: flex; flex-wrap: wrap; gap: 2px 13px; margin-top: 8px; font-size: 12.5px; color: var(--muted); }
  .facts div { display: flex; gap: 5px; }
  .facts dd { color: var(--ink); }
  .tags { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 14px; }
  .tag { font-size: 12px; line-height: 1.4; padding: 2px 8px; border-radius: 6px; background: var(--raised); }
  .tag.upstream { background: none; box-shadow: inset 0 0 0 1px var(--control); }
  .next { margin-top: 22px; padding: 14px 16px 15px; border-radius: 10px; background: rgb(219 226 253 / 0.09); }
  .next p { font-size: 17px; line-height: 1.45; color: var(--bright); }
  h3 { font-size: 14px; font-weight: 700; letter-spacing: -0.01em; color: var(--bright); margin: 0 0 5px; }
  .next h3 { color: var(--gold); }
  .sec { margin-top: 24px; }
  .sec p { max-width: 72ch; overflow-wrap: anywhere; }
  .sec p + p, .sec ul { margin-top: 9px; }
  .sec ul { padding-left: 18px; margin-bottom: 0; }
  .lead { color: var(--bright); font-size: 16px; }
  .related { display: grid; gap: 2px; list-style: none; padding: 0 !important; }
  .related a { display: flex; align-items: center; gap: 9px; padding: 6px 8px; margin-left: -8px; border-radius: 8px; color: var(--ink); text-decoration: none; }
  .related a:hover { background: var(--raised); color: var(--bright); }
  .related .t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  details summary { cursor: pointer; font-family: var(--display); font-weight: 700; font-size: 14px; color: var(--bright); }
  .comment-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
  .comment-head details { flex: 1; }
  .message { white-space: pre-wrap; margin-top: 10px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 8px; background: rgb(10 19 37 / 0.5); font-size: 14px; }

  @media (min-width: 761px) { body { height: 100dvh; overflow: hidden; } }
  @media (max-width: 1000px) { #detail { padding: 16px 20px 48px; } .panes { grid-template-columns: 300px minmax(0, 1fr); } .selects { grid-template-columns: 1fr; } }
  /* One pane at a time on a phone: the list, or the item in the URL. */
  @media (max-width: 760px) {
    .panes { display: block; }
    .list-pane { border-right: 0; }
    header.page { padding: 12px 14px; }
    #buckets { flex-wrap: nowrap; overflow-x: auto; margin: 0 -14px; padding: 2px 14px; scrollbar-width: none; }
    .pill, .btn, select { min-height: 42px; }
    input[type="search"], select { min-height: 44px; font-size: 16px; }
    .item { padding-block: 12px; }
    h2 { font-size: 23px; }
    .back { display: inline-flex; }
    body[data-pane="list"] #detail, body[data-pane="item"] .list-pane, body[data-pane="item"] header.page { display: none; }
  }
</style>
</head>
<body data-pane="list">
<header class="page">
  <h1>rrweb intake triage</h1>
  <div id="buckets" role="group" aria-label="Buckets"></div>
  <span class="snapshot">Snapshot {{SNAPSHOT_DATE}}.</span>
</header>
<div class="panes">
  <nav class="list-pane" aria-label="Pull requests and issues">
    <div class="list-tools">
      <input type="search" id="q" placeholder="Search number, title, author, notes" aria-label="Search" />
      <div class="tool-row" id="quick"></div>
      <div id="more" hidden>
        <div class="tool-row" id="narrows"></div>
        <div class="selects">
          <label>Kind
            <select id="kind">
              <option value="all">PRs + issues</option>
              <option value="pr">PRs only</option>
              <option value="issue">Issues only</option>
            </select>
          </label>
          <label>Author
            <select id="who">
              <option value="all">Everyone</option>
              <option value="maintainer">Maintainers</option>
              <option value="community">Community</option>
            </select>
          </label>
          <label>Assignee <select id="assignee"></select></label>
          <label>Sort <select id="sort"></select></label>
        </div>
        <div class="tool-row">
          <span id="view-done"></span>
          <label class="check"><input type="checkbox" id="show-done" /> Show done in list</label>
          <button type="button" class="btn" id="copy-done">Copy done IDs</button>
        </div>
      </div>
      <div class="count"><span id="meta-count"></span><span id="clear"></span></div>
    </div>
    <div id="list"></div>
  </nav>
  <main id="detail"></main>
</div>
<script>
"""

HTML_TAIL = r"""
const TRIAGE_LABEL = {
  "merge-now": "Merge now",
  "adopt": "Adopt",
  "review": "Review individually",
  "discuss": "Discuss in team",
  "cleanup": "Request clean-up",
  "close": "Close",
  "reject": "Reject",
  "bulk": "Bulk hygiene",
};
const TRIAGE_RANK = { "merge-now": 0, adopt: 1, review: 2, discuss: 3, cleanup: 4, close: 5, reject: 6, bulk: 7 };
const TAG_LABEL = {
  "approved": "Approved",
  "waiting-on-review": "Waiting on review",
  "changes-requested": "Changes requested",
  "strengthens-privacy": "Strengthens privacy",
  "impacts-privacy": "Impacts privacy",
  "security": "Security",
  "commercial": "Commercial",
  "posthog-backed": "PostHog-backed",
  "posthog-shipped": "PostHog shipped",
  "posthog-declined": "PostHog declined",
  "posthog-in-fork": "In PostHog fork — do not adopt",
  "posthog-nudge": "PostHog nudge",
  "sentry-backed": "Sentry-backed",
  "datadog-diverged": "Datadog diverged",
  "newrelic-backed": "New Relic-backed",
  "amplitude-backed": "Amplitude-backed",
  "mixpanel-backed": "Mixpanel-backed",
  "grafana-backed": "Grafana-backed",
  "sprig-backed": "Sprig-backed",
  "launchdarkly-backed": "LaunchDarkly-backed",
  "highlight-backed": "Highlight-backed",
  "privacy-overlap": "Privacy-at-capture overlap",
  "maintainer-close": "Maintainer close",
  "draft": "Draft",
  "maintainer": "Maintainer",
  "community": "Community",
  "bulk-updated": "Bulk-updated 2026-06-08",
};
const TAG_RANK = {
  "approved": 0, "posthog-backed": 1, "posthog-shipped": 2,
  "strengthens-privacy": 3, "impacts-privacy": 4, "security": 4.5, "privacy-overlap": 5,
  "waiting-on-review": 6, "changes-requested": 7, "maintainer-close": 8,
  "commercial": 9, "posthog-declined": 10, "posthog-in-fork": 11,
  "posthog-nudge": 12, "mixpanel-backed": 12.1, "amplitude-backed": 12.2,
  "newrelic-backed": 12.3, "grafana-backed": 12.4, "sprig-backed": 12.5,
  "launchdarkly-backed": 12.6, "highlight-backed": 12.7,
  "sentry-backed": 12.8, "datadog-diverged": 12.9,
  "draft": 13, "maintainer": 14, "community": 15, "bulk-updated": 16,
};

// Buckets. Selected buckets combine as OR; none selected means all.
const BUCKETS = [
  { id: "merge-now", label: "Merge now", color: "var(--merge-now)" },
  { id: "adopt", label: "Adopt", color: "var(--adopt)" },
  { id: "review", label: "Review", color: "var(--review)" },
  { id: "discuss", label: "Discuss", color: "var(--discuss)" },
  { id: "cleanup", label: "Clean-up", color: "var(--cleanup)" },
  { id: "close", label: "Close", color: "var(--close)" },
  { id: "reject", label: "Reject", color: "var(--reject)" },
];
// Narrowing filters. Selected ones combine as AND with the buckets.
const NARROWS = [
  { id: "changed", label: "Changed", quick: true },
  { id: "privacy", label: "Strengthens privacy" },
  { id: "security", label: "Security", quick: true },
  { id: "waiting", label: "Waiting on review" },
  { id: "posthog", label: "PostHog-backed" },
  { id: "vendor", label: "Other vendors" },
  { id: "maintainer-close", label: "Maintainer close" },
];
const ICONS = {
  changed: '<path d="M8 3l5 10H3z"/>',
  privacy: '<path d="M8 2l5 2v4c0 3.4-2.1 5.6-5 6.5C5.1 13.6 3 11.4 3 8V4z"/>',
  security: '<rect x="3.5" y="7.5" width="9" height="6" rx="1"/><path d="M5.5 7.5V5.5a2.5 2.5 0 015 0v2"/>',
  waiting: '<circle cx="8" cy="8" r="5.5"/><path d="M8 5v3l2 1.5"/>',
  posthog: '<path d="M4 14V3h8l-2 3 2 3H4"/>',
  vendor: '<path d="M8 3L2 6l6 3 6-3z"/><path d="M2 10l6 3 6-3"/>',
  "maintainer-close": '<circle cx="8" cy="8" r="5.5"/><path d="M6 6l4 4M10 6l-4 4"/>',
  done: '<path d="M3 8.5l3 3 7-7"/>',
  prev: '<path d="M10 3L5 8l5 5"/>',
  next: '<path d="M6 3l5 5-5 5"/>',
};
function icon(id) {
  return `<svg viewBox="0 0 16 16" aria-hidden="true">${ICONS[id] || ""}</svg>`;
}

const SORTS = [
  { id: "triage", label: "Bucket" },
  { id: "recency", label: "Last updated" },
  { id: "number", label: "Number" },
  { id: "tags", label: "Tags" },
];

const state = {
  buckets: new Set(), narrow: new Set(), view: "open", more: false,
  kind: "all", who: "all", assignee: "all", q: "", sort: "triage", showDone: false,
};

// Filter choices stay in this browser between loads.
const FILTER_KEY = "rrweb-triage-filters-2";
function loadFilters() {
  try {
    const saved = JSON.parse(localStorage.getItem(FILTER_KEY) || "null");
    if (!saved) return;
    const known = (ids, list) => new Set((ids || []).filter((id) => list.some((x) => x.id === id)));
    state.buckets = known(saved.buckets, BUCKETS);
    state.narrow = known(saved.narrow, NARROWS);
    if (["all", "pr", "issue"].includes(saved.kind)) state.kind = saved.kind;
    if (["all", "maintainer", "community"].includes(saved.who)) state.who = saved.who;
    if (SORTS.some((x) => x.id === saved.sort)) state.sort = saved.sort;
  } catch {}
}
function saveFilters() {
  try {
    localStorage.setItem(FILTER_KEY, JSON.stringify({
      buckets: [...state.buckets], narrow: [...state.narrow], kind: state.kind, who: state.who, sort: state.sort,
    }));
  } catch {}
}

// One key across snapshots so marks survive a refresh. Earlier builds used
// a per-snapshot key ("rrweb-triage-done:<date>"); those are merged in once,
// on the first load without DONE_KEY, and left in place.
const DONE_KEY = "rrweb-triage-done";
const LEGACY_DONE_PREFIX = "rrweb-triage-done:";

function itemKey(item) {
  return item.kind + ":" + item.id;
}

function readDoneKey(key) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}

function loadDone() {
  const merged = {};
  try {
    if (localStorage.getItem(DONE_KEY) !== null) return readDoneKey(DONE_KEY);
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(LEGACY_DONE_PREFIX)) Object.assign(merged, readDoneKey(key));
    }
  } catch {
    return {};
  }
  return merged;
}

let doneMap = loadDone();

function saveDone() {
  try {
    localStorage.setItem(DONE_KEY, JSON.stringify(doneMap));
  } catch {}
}

saveDone();

function isDone(item) {
  return Boolean(doneMap[itemKey(item)]);
}

// Opened as a claude.ai artifact, Done marks live in the artifact's shared
// db ("done/<kind>-<id>") and every viewer sees them live. Anywhere else
// (GitHub Pages, a local file) they stay in this browser's localStorage.
let sharedDone = null;
let sharedReadOnly = false;
let viewerId = null;

function sharedDocId(item) {
  return item.kind + "-" + item.id;
}

async function connectShared() {
  if (!window.claude || typeof window.claude.use !== "function") return;
  const db = await window.claude.use("db");
  if (!db) return;
  const user = await window.claude.use("user");
  viewerId = user ? await user.id() : null;
  if (user && (await user.can("data.write")) === false) sharedReadOnly = true;
  const col = db.collection("done");
  col.limit(1000).onSnapshot(
    (snap) => {
      const next = {};
      for (const doc of snap.docs) {
        const body = doc.data();
        if (body && typeof body.key === "string") next[body.key] = true;
      }
      sharedDone = col;
      doneMap = next;
      render();
    },
    () => {
      sharedDone = null;
      doneMap = loadDone();
      render();
    },
  );
}

async function writeShared(item, on) {
  const ref = sharedDone.doc(sharedDocId(item));
  try {
    if (on) await ref.set({ key: itemKey(item), by: viewerId, at: new Date().toISOString() });
    else await ref.delete();
  } catch (e) {
    if (e && e.code === "invalid_argument") sharedReadOnly = true;
    if (on) delete doneMap[itemKey(item)];
    else doneMap[itemKey(item)] = true;
    render();
  }
}

function setDone(item, on) {
  if (sharedDone && sharedReadOnly) return;
  if (on) doneMap[itemKey(item)] = true;
  else delete doneMap[itemKey(item)];
  if (sharedDone) writeShared(item, on);
  else saveDone();
}

function doneItems() {
  return ITEMS.filter(isDone);
}

function doneCount() {
  return doneItems().length;
}

function matchesPre(item, pre) {
  if (pre === "all") return true;
  if (pre === "changed") return Boolean(item.change);
  if (BUCKETS.some((b) => b.id === pre)) return item.triage === pre;
  if (pre === "posthog") return item.tags.includes("posthog-backed") || item.tags.includes("posthog-shipped");
  if (pre === "vendor") return [
    "mixpanel-backed", "amplitude-backed", "newrelic-backed", "grafana-backed",
    "sprig-backed", "launchdarkly-backed", "highlight-backed",
  ].some((t) => item.tags.includes(t));
  if (pre === "privacy") return item.tags.includes("strengthens-privacy");
  if (pre === "security") return item.tags.includes("security");
  if (pre === "waiting") return item.kind === "pr" && item.tags.includes("waiting-on-review");
  if (pre === "maintainer-close") return item.tags.includes("maintainer-close") || (item.who === "maintainer" && (item.triage === "close" || item.triage === "reject"));
  if (pre === "done") return isDone(item);
  return true;
}

// Buckets OR together; narrowing filters AND with them. The Done view shows
// the marked rows on their own, whatever the pills say.
function matchesFilters(item, buckets = state.buckets, narrow = state.narrow) {
  if (state.view === "done") return isDone(item);
  if (buckets.size && !buckets.has(item.triage)) return false;
  for (const n of narrow) if (!matchesPre(item, n)) return false;
  return true;
}

function filtered() {
  const q = state.q.trim().toLowerCase();
  return ITEMS.filter((item) => {
    if (!matchesFilters(item)) return false;
    if (state.view !== "done" && !state.showDone && isDone(item)) return false;
    if (state.kind !== "all" && item.kind !== state.kind) return false;
    if (state.who !== "all" && item.who !== state.who) return false;
    if (!matchesAssignee(item)) return false;
    if (!q) return true;
    const hay = [
      item.id, item.title, item.author, item.authorName, item.triage,
      ...item.labels, ...item.assignees,
      TRIAGE_LABEL[item.triage], item.next, item.reason, item.notes,
      item.downstream, item.message, ...(item.tags || []), ...(item.related || []),
      item.change ? changeLabel(item) : "",
      ...((item.downstreamLinks || []).map((l) => [l.label, l.note, l.url].join(" "))),
    ].join(" ").toLowerCase();
    return hay.includes(q);
  });
}

function tagKey(item) {
  const ranked = (item.tags || []).map((t) => TAG_RANK[t] ?? 50);
  const min = ranked.length ? Math.min(...ranked) : 99;
  const names = (item.tags || []).map((t) => TAG_LABEL[t] || t).sort().join(",");
  return [min, names];
}

function sorted(list) {
  const out = list.slice();
  out.sort((a, b) => {
    if (state.sort === "recency") {
      if (a.updatedAt !== b.updatedAt) return a.updatedAt < b.updatedAt ? 1 : -1;
      return b.id - a.id;
    }
    if (state.sort === "number") return b.id - a.id;
    if (state.sort === "triage") {
      const d = (TRIAGE_RANK[a.triage] ?? 9) - (TRIAGE_RANK[b.triage] ?? 9);
      if (d) return d;
      return b.id - a.id;
    }
    if (state.sort === "tags") {
      const [ar, an] = tagKey(a);
      const [br, bn] = tagKey(b);
      if (ar !== br) return ar - br;
      if (an !== bn) return an < bn ? -1 : 1;
      return b.id - a.id;
    }
    return 0;
  });
  return out;
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function fmtDate(iso) {
  return iso ? iso.slice(0, 10) : "—";
}

function changeLabel(item) {
  if (item.change === "new") return "New since " + PREVIOUS_DATE;
  return "Moved from " + (TRIAGE_LABEL[item.movedFrom] || item.movedFrom);
}

// Every item has its own URL: #pr-2075, #issue-1816. The hash is the only
// record of what is open, so reload, back, forward and shared links all work.
const byKey = new Map(ITEMS.map((i) => [urlKey(i), i]));
const byId = new Map(ITEMS.map((i) => [i.id, i]));
function urlKey(item) {
  return item.kind + "-" + item.id;
}
function current() {
  return byKey.get(location.hash.slice(1)) || null;
}
function isWide() {
  return window.matchMedia("(min-width: 761px)").matches;
}
// Opens an item without adding a history entry. The event is for listeners
// that mirror the hash, such as claude.ai's address bar.
function replaceWith(item) {
  history.replaceState(null, "", "#" + urlKey(item));
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}
// The board on GitHub Pages is the address everyone can open.
const PUBLIC_URL = "https://roggernaut.github.io/rrweb/docs/triage/";
function shareUrl(item) {
  const here = location.protocol.startsWith("http") && !window.claude;
  return (here ? location.href.split("#")[0] : PUBLIC_URL) + "#" + urlKey(item);
}

// Who acts next: the name before the colon in "Eoghan: review and merge."
function owner(item) {
  const m = /^([\w -]{2,20}):/.exec(item.next || "");
  return m ? m[1] : "";
}

function renderItem(item, open) {
  const who = owner(item);
  return `<a class="item${isDone(item) ? " done" : ""}" href="#${urlKey(item)}" data-key="${urlKey(item)}"${open ? ' aria-current="true"' : ""} style="--c:var(--${item.triage})">
    <span class="item-title">${esc(item.title)}</span>
    <span class="item-meta"><i class="dot" title="${esc(TRIAGE_LABEL[item.triage])}"></i><span class="num">${item.kind === "pr" ? "PR" : "Issue"} ${item.id}</span>${item.draft ? "<span>draft</span>" : ""}${item.tags.includes("security") ? icon("security") : ""}${who ? `<span class="owner">Next: ${esc(who)}</span>` : ""}${item.change ? `<span class="badge">${item.change === "new" ? "New" : "Moved"}</span>` : ""}</span>
  </a>`;
}

function renderList(list, open) {
  if (!list.length) return `<p class="empty">Nothing matches. Clear a filter or the search.</p>`;
  if (state.sort !== "triage") return list.map((i) => renderItem(i, i === open)).join("");
  let bucket = null;
  return list.map((i) => {
    const head = i.triage === bucket ? "" :
      `<div class="group" style="--c:var(--${i.triage})"><i class="dot"></i>${esc(TRIAGE_LABEL[i.triage])}<span class="n">${list.filter((x) => x.triage === i.triage).length}</span></div>`;
    bucket = i.triage;
    return head + renderItem(i, i === open);
  }).join("");
}

// Item numbers in the text become links to that item on the board. Numbers
// that could be a year or a count link only when the row lists them as related.
function linkify(text, item) {
  return esc(text).replace(/(\b(?:PRs?|issues?) )?(?<![\w.,:#/+-])(\d{2,4})(?![\w/+-]|[.,:]\d)/gi, (all, word, num) => {
    const hit = byId.get(Number(num));
    if (!hit || hit === item) return all;
    const sure = word || item.related.includes(hit.id) || (hit.id >= 1000 && (hit.id < 2015 || hit.id > 2030));
    return sure ? `${word || ""}<a href="#${urlKey(hit)}" title="${esc(hit.title)}">${num}</a>` : all;
  });
}

function section(title, body) {
  return body ? `<section class="sec"><h3>${title}</h3>${body}</section>` : "";
}

// The first sentence says what the item does; it leads, the rest follows.
function reasonHtml(item) {
  const m = /^(.{20,280}?[.?!])\s+(?=[A-Z0-9+])(.+)$/s.exec(item.reason || "");
  const lead = m ? m[1] : item.reason;
  return lead ? `<p class="lead">${linkify(lead, item)}</p>${m ? `<p>${linkify(m[2], item)}</p>` : ""}` : "";
}

const REVIEW_LABEL = { APPROVED: "Approved", CHANGES_REQUESTED: "Changes requested", REVIEW_REQUIRED: "Waiting on review", NONE: "No decision" };
// Shown in the facts already, or in the kicker.
const QUIET_TAGS = ["approved", "changes-requested", "waiting-on-review", "maintainer", "community", "draft"];

function renderDetail(item, list) {
  const at = list.indexOf(item);
  const step = (to, label, id) => `<a class="btn" ${to ? `href="#${urlKey(to)}"` : 'aria-disabled="true"'} aria-label="${label} item" title="${label} (${id === "prev" ? "K" : "J"})">${icon(id)}</a>`;
  const marked = isDone(item);
  const facts = [
    ["Author", `${esc(item.authorName || item.author)} (${item.who === "maintainer" ? "maintainer" : "community"})`],
    ["Assigned", item.assignees.length ? item.assignees.map(esc).join(", ") : "Nobody"],
    item.kind === "pr" && ["Review", esc(REVIEW_LABEL[item.reviewDecision] || item.reviewDecision) + (item.draft ? ", draft" : "")],
    item.changedFiles != null && ["Size", `+${item.additions} −${item.deletions} in ${item.changedFiles} file${item.changedFiles === 1 ? "" : "s"}`],
    ["Opened", fmtDate(item.createdAt)],
    ["Updated", fmtDate(item.updatedAt)],
  ].filter(Boolean);
  const tags = item.labels.map((l) => `<span class="tag upstream" title="Label on GitHub">${esc(l)}</span>`).join("") +
    item.tags.filter((t) => !QUIET_TAGS.includes(t)).map((t) => `<span class="tag ${esc(t)}">${esc(TAG_LABEL[t] || t)}</span>`).join("");
  const related = item.related.map((id) => {
    const hit = byId.get(id);
    return hit
      ? `<li><a href="#${urlKey(hit)}" style="--c:var(--${hit.triage})"><i class="dot" title="${esc(TRIAGE_LABEL[hit.triage])}"></i><span class="num">${id}</span><span class="t">${esc(hit.title)}</span></a></li>`
      : `<li><a href="https://github.com/rrweb-io/rrweb/issues/${id}" target="_blank" rel="noreferrer"><span class="num">${id}</span><span class="t">On GitHub</span></a></li>`;
  }).join("");
  const links = (item.downstreamLinks || []).map((l) =>
    `<li><a href="${esc(l.url)}" target="_blank" rel="noreferrer">${esc(l.label)}</a>${l.note ? ": " + esc(l.note) : ""}</li>`).join("");
  return `<article class="detail-in" data-key="${urlKey(item)}" style="--c:var(--${item.triage})">
    <div class="bar">
      <a class="btn back" href="#list">${icon("prev")}List</a>
      ${step(list[at - 1], "Previous", "prev")}${step(at < 0 ? list[0] : list[at + 1], "Next", "next")}
      <span class="where">${at < 0 ? "Not in the current list" : `${at + 1} of ${list.length}`}</span>
      <button type="button" class="btn" data-act="link">Copy link</button>
      <button type="button" class="btn${marked ? " done-on" : ""}" data-act="done"${sharedDone && sharedReadOnly ? " disabled" : ""}>${icon("done")}${marked ? "Undo done" : "Done"}</button>
      <a class="btn primary" href="${esc(item.url)}" target="_blank" rel="noreferrer">Open on GitHub</a>
    </div>
    <h2 tabindex="-1">${esc(item.title)}</h2>
    <div class="kicker"><span class="bucket"><i class="dot"></i>${esc(TRIAGE_LABEL[item.triage])}</span><span class="num">${item.kind === "pr" ? "PR" : "Issue"} ${item.id}</span>${item.change ? `<span class="change">${esc(changeLabel(item))}</span>` : ""}</div>
    <dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
    ${item.next ? `<section class="next"><h3>Next step</h3><p>${linkify(item.next, item)}</p></section>` : ""}
    ${section("Why", reasonHtml(item))}
    ${section("Notes", item.notes ? `<p>${linkify(item.notes, item)}</p>` : "")}
    ${section("Related", related ? `<ul class="related">${related}</ul>` : "")}
    ${section("Downstream evidence", (item.downstream ? `<p>${esc(item.downstream)}</p>` : "") + (links ? `<ul>${links}</ul>` : ""))}
    ${item.message ? `<section class="sec comment-head"><details><summary>Suggested comment</summary><div class="message">${esc(item.message)}</div></details><button type="button" class="btn" data-act="message">Copy comment</button></section>` : ""}
    ${tags ? `<div class="tags">${tags}</div>` : ""}
  </article>`;
}

function matchesAssignee(item) {
  if (state.assignee === "all") return true;
  if (state.assignee === "none") return item.assignees.length === 0;
  return item.assignees.includes(state.assignee);
}

// What a pill would show: its own rows, under the other row's selection and the dropdowns.
function countWith(buckets, narrow, doneView = false) {
  return ITEMS.filter((item) => {
    if (doneView) { if (!isDone(item)) return false; }
    else {
      if (buckets.size && !buckets.has(item.triage)) return false;
      for (const n of narrow) if (!matchesPre(item, n)) return false;
      if (!state.showDone && isDone(item)) return false;
    }
    if (state.kind !== "all" && item.kind !== state.kind) return false;
    if (state.who !== "all" && item.who !== state.who) return false;
    if (!matchesAssignee(item)) return false;
    return true;
  }).length;
}

function renderFilters() {
  const pill = (cls, id, label, pressed, count, lead, style = "") =>
    `<button type="button" class="pill ${cls}" data-id="${id}" aria-pressed="${pressed}"${style ? ` style="${style}"` : ""}>${lead}${esc(label)}<span class="n">${count}</span></button>`;
  const narrowPill = (n) => pill("narrow", n.id, n.label, state.narrow.has(n.id),
    countWith(state.buckets, new Set([...state.narrow, n.id])), icon(n.id));
  document.getElementById("buckets").innerHTML =
    BUCKETS.map((b) => pill("bucket", b.id, b.label, state.buckets.has(b.id),
      countWith(new Set([b.id]), state.narrow), `<i class="dot"></i>`, `--c:${b.color}`)).join("");
  // Changed and Security stay in sight; the rest sit behind Filters, which counts what is on in there.
  const hidden = NARROWS.filter((n) => !n.quick && state.narrow.has(n.id)).length +
    ["kind", "who", "assignee"].filter((k) => state[k] !== "all").length + (state.view === "done" ? 1 : 0) + (state.showDone ? 1 : 0);
  const any = state.buckets.size || state.narrow.size || hidden || state.q;
  document.getElementById("quick").innerHTML =
    NARROWS.filter((n) => n.quick).map(narrowPill).join("") +
    `<button type="button" class="pill" data-id="more" aria-expanded="${state.more}" aria-controls="more">Filters${hidden ? `<span class="n">${hidden} on</span>` : ""}</button>`;
  document.getElementById("clear").innerHTML = any ? `<button type="button" class="link" data-id="clear">Clear all</button>` : "";
  document.getElementById("narrows").innerHTML = NARROWS.filter((n) => !n.quick).map(narrowPill).join("");
  document.getElementById("view-done").innerHTML =
    pill("view", "done", "Only done", state.view === "done", countWith(null, null, true), icon("done"));
  document.getElementById("more").hidden = !state.more;
  for (const k of ["kind", "who", "assignee", "sort"]) document.getElementById(k).value = state[k];
  document.getElementById("show-done").checked = state.showDone;
}

// Writes only when the HTML differs, so a teammate's live Done mark does not
// close an open comment or drop the keyboard focus.
const written = {};
function put(id, html) {
  if (written[id] === html) return false;
  const el = document.getElementById(id);
  const focused = document.activeElement?.closest?.("#" + id + " [data-key], #" + id + " [data-act]");
  const again = focused && (focused.dataset.act ? `[data-act="${focused.dataset.act}"]` : `[data-key="${focused.dataset.key}"]`);
  el.innerHTML = written[id] = html;
  if (again) el.querySelector(again)?.focus({ preventScroll: true });
  return true;
}

const BOARD_TITLE = document.title;
let shown = null;
function render() {
  const list = sorted(filtered());
  const item = current();
  if (!item && list.length && isWide()) return replaceWith(list[0]);
  renderFilters();
  document.getElementById("meta-count").textContent =
    `${list.length} of ${ITEMS.length} shown · ${doneCount()} ${!sharedDone ? "done in this browser" : sharedReadOnly ? "done by the team (view only)" : "done by the team"}`;
  document.body.dataset.pane = item ? "item" : "list";
  put("list", renderList(list, item));
  put("detail", item ? renderDetail(item, list) : `<p class="empty">Nothing matches. Clear a filter or the search.</p>`);
  if (item !== shown) {
    const from = shown;
    shown = item;
    document.title = (item ? `${item.kind === "pr" ? "PR" : "Issue"} ${item.id} · ` : "") + BOARD_TITLE;
    document.getElementById("detail").scrollTop = 0;
    if (!isWide()) window.scrollTo(0, 0);
    const near = item || from;
    if (near) document.getElementById("list").querySelector(`[data-key="${urlKey(near)}"]`)?.scrollIntoView({ block: "nearest" });
  }
}

// After a filter change, an open item that left the list gives way to the first one still in it.
function refilter() {
  saveFilters();
  const list = sorted(filtered());
  const item = current();
  if (item && list.length && !list.includes(item) && isWide()) replaceWith(list[0]);
  else render();
}

function toggle(set, id) {
  if (set.has(id)) set.delete(id); else set.add(id);
}
function onFilterClick(e) {
  const btn = e.target.closest("button[data-id]");
  if (!btn) return;
  const id = btn.dataset.id;
  if (id === "more") { state.more = !state.more; return render(); }
  if (id === "clear") {
    state.buckets.clear(); state.narrow.clear();
    Object.assign(state, { view: "open", kind: "all", who: "all", assignee: "all", q: "", showDone: false });
    document.getElementById("q").value = "";
  }
  else if (id === "done") state.view = state.view === "done" ? "open" : "done";
  else if (btn.classList.contains("bucket")) toggle(state.buckets, id);
  else toggle(state.narrow, id);
  refilter();
}
for (const id of ["buckets", "quick", "narrows", "view-done", "clear"]) document.getElementById(id).addEventListener("click", onFilterClick);
document.getElementById("assignee").innerHTML =
  `<option value="all">Anyone</option><option value="none">Unassigned</option>` +
  [...new Set(ITEMS.flatMap((i) => i.assignees))].sort().map((a) =>
    `<option value="${esc(a)}">${esc(a)}</option>`
  ).join("");
document.getElementById("sort").innerHTML = SORTS.map((s) => `<option value="${s.id}">${esc(s.label)}</option>`).join("");
for (const id of ["kind", "who", "assignee", "sort"])
  document.getElementById(id).addEventListener("change", (e) => { state[id] = e.target.value; refilter(); });
document.getElementById("q").addEventListener("input", (e) => { state.q = e.target.value; refilter(); });
document.getElementById("show-done").addEventListener("change", (e) => { state.showDone = e.target.checked; refilter(); });

async function copy(btn, text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  const label = btn.textContent;
  btn.classList.add("copied");
  btn.textContent = "Copied";
  btn.disabled = true;
  setTimeout(() => {
    btn.classList.remove("copied");
    btn.textContent = label;
    btn.disabled = false;
  }, 1400);
}
document.getElementById("copy-done").addEventListener("click", (e) => {
  const lines = doneItems().map((item) => `${item.kind === "pr" ? "PR" : "Issue"} ${item.id}  ${item.title}`);
  copy(e.currentTarget, lines.length ? lines.join("\n") : "None marked done.");
});

// Marking Done moves on to the next item, so a meeting can work down the list.
function toggleDone(item) {
  const list = sorted(filtered());
  const at = list.indexOf(item);
  const on = !isDone(item);
  setDone(item, on);
  const next = on && !state.showDone && state.view !== "done" && at >= 0 ? list[at + 1] || list[at - 1] : null;
  if (next) location.hash = urlKey(next);
  else render();
}
document.getElementById("detail").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-act]");
  const item = current();
  if (!btn || !item) return;
  if (btn.dataset.act === "done") toggleDone(item);
  else copy(btn, btn.dataset.act === "link" ? shareUrl(item) : item.message);
});

window.addEventListener("hashchange", render);
window.addEventListener("resize", () => { if (!current() && isWide()) render(); });
window.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.("input, select, textarea")) return;
  if (e.key === "/") { e.preventDefault(); document.getElementById("q").focus(); return; }
  const by = { j: 1, k: -1 }[e.key];
  const item = current();
  if (!by || !item) return;
  const list = sorted(filtered());
  const to = list[list.indexOf(item) + by];
  if (to) location.hash = urlKey(to);
});

loadFilters();
render();
connectShared();
</script>
</body>
</html>
"""


def render_html(items: list[dict]) -> str:
    # Escaping "</" keeps a title or message from closing the inline script.
    payload = json.dumps(items, ensure_ascii=False).replace("</", "<\\/")
    html = HTML_HEAD + "const PREVIOUS_DATE = {{PREVIOUS_DATE}};\n" + f"const ITEMS = {payload};\n" + HTML_TAIL
    previous_date = load_json(PREVIOUS)["taken"] if PREVIOUS.exists() else None
    return (
        html.replace("{{SNAPSHOT_DATE}}", load_json(SNAPSHOT)["taken"])
        .replace("{{PREVIOUS_DATE}}", json.dumps(previous_date))
    )


def artifact_html(html: str) -> str:
    """The same page for the claude.ai artifact, which lists pages by title."""
    return re.sub(r"<title>.*?</title>", "<title>rrweb Intake Triage</title>", html, count=1)


def main() -> None:
    items = assemble()
    html = render_html(items)
    OUT_HTML.write_text(html)
    if "--artifact" in sys.argv:
        Path(sys.argv[sys.argv.index("--artifact") + 1]).write_text(artifact_html(html))
    prs = [i for i in items if i["kind"] == "pr"]
    issues = [i for i in items if i["kind"] == "issue"]
    print(f"Wrote {OUT_HTML} ({len(html)} bytes)")
    print(f"PRs {len(prs)}  issues {len(issues)}")
    from collections import Counter
    print("PR triage", dict(Counter(i["triage"] for i in prs)))
    print("Issue triage", dict(Counter(i["triage"] for i in issues)))
    print("Merge now", [i["id"] for i in prs if i["triage"] == "merge-now"])
    print("Adopt", sorted(i["id"] for i in prs if i["triage"] == "adopt"))
    print("PostHog-backed", sorted(i["id"] for i in items if "posthog-backed" in i["tags"] or "posthog-shipped" in i["tags"]))
    vendor_tags = (
        "mixpanel-backed", "amplitude-backed", "newrelic-backed", "grafana-backed",
        "sprig-backed", "launchdarkly-backed", "highlight-backed",
    )
    print("Other vendors", sorted(i["id"] for i in items if any(t in i["tags"] for t in vendor_tags)))
    print("Maintainer close", sorted(i["id"] for i in items if "maintainer-close" in i["tags"] or (i["who"] == "maintainer" and i["triage"] in ("close", "reject"))))


if __name__ == "__main__":
    main()