# Spectron UI simplification

## Scope
Approved rollout of Naïf's UI principles to the regular Spectron studio and its derived presenter demo. Work is on `feat/ui-simplification`, based on `fix/previous-video-preview`. Existing ToyToyz/Spectron assets, blue controls and advertisement palettes remain independent of Naïf.

- Pill-shaped action controls and format/benefit selectors, using existing Oomagent blue `#0000ff`.
- Filled generation/background actions; quiet secondary/workflow actions.
- Product photos and three video-reference boxes stay rectangular.
- Short labels match the other studios: Advertentie, Sociale video, Maak een advertentie, Maak een film, Verander achtergrond, Maak AI-achtergrond and Opnieuw maken.
- Keep video confirmation, a concise cost/credit notice and the uncertain-start retry warning. Remove repeated prompt tips, not the safety step.
- Preserve upload limits, errors/loading, prompts, APIs, models, saving/export, video start/poll/play/download/recovery, auth and quotas.

## Change map
| File | Purpose |
| --- | --- |
| studio-design.css | Shared radius, including ID-styled generation/confirmation and link-based downloads; brand-blue primary versus outlined secondary actions. Restore visible no-image alerts previously hidden by the broad hint rule. |
| spectron-social-studio.html | Concise labels, reference limits and confirmation. No handler or artwork changes. |
| ai-background.js | Keep the short action label after runtime updates; no request/lifecycle changes. |
| ai-video.js | Short confirmation/regeneration labels, including the main button after completion/recovery; unchanged confirmation, polling, cache and download behavior. |
| demo/index.html, demo/neutral.css | Remove repeated login explanation and use matching pills for presenter actions. Keep reset consequences and confirmation. |
| test-ui-simplification-browser.cjs | New regular/demo desktop/mobile checks for action shapes, labels, hierarchy, four mocked ads, saving, background settings, video confirmation/cancel, decoded mock MP4 and exact-byte download. Reuses the page-scroll/touch-spacing checks at 320/390/768/1280px. |
| Existing test-*.cjs | Update label assertions and click the visible format label instead of the visually hidden radio; retain request-byte/orientation and cancellation assertions. |
| README.md, demo/README.md | Current labels and this change map. |

The demo continues to build from the regular HTML/scripts; do not hand-edit demo-dist. No build artifacts or screenshots belong in Git.

## Flow and concept
Photo → background settings / ad / video → existing request handlers → preview → save/download.
A shared CSS token keeps action shapes consistent without changing advertisement artwork. Existing stronger ID selectors are explicitly covered. Tests check both ad and video/confirmation states so hidden controls cannot falsely pass.

## Verification
From the project directory:

```sh
node demo/build.cjs
node --check ai-background.js
node --check ai-video.js
node --test test-ui-simplification-browser.cjs
node --test --test-concurrency=1 test-video-image-boxes-browser.cjs test-video-10mib-browser.cjs
```

- 178 non-browser checks pass across the selected existing studio, background, video, library, upload, demo-state and mock gateway suites.
- New Chrome UI suite: all 6 checks pass, including regular/demo at 1280/390px and page scrolling/touch spacing at 320/390/768/1280px. No page/console errors or HTTP failures in successful paths.
- Native mock MP4 decoding/download is exercised; downloaded bytes match the synthetic local fixture. Attachment downloads can bypass Playwright routing, so the loopback test server also serves that fixture directly; all other unmocked API calls fail closed.
- Existing 10 MiB chunk-upload suite: four regular/demo desktop/mobile cases plus its parent pass.
- Existing three-photo/canvas suite: regular/demo cases plus its parent pass, including original bytes/order, replacement/removal, orientation, cancellation and decoding races.
- The older `test-demo-local.cjs` atomic adapter check passes, but its browser smoke test cannot bind occupied port 8893. It was attempted twice; the unrelated listener was not stopped. This is a blocked check, not a passing test.
- No standalone lint/typecheck/build pipeline exists for this static project; the derived demo builds and modified scripts pass syntax checks.

Artifacts/logs are under ignored `artifacts/ui-simplification/`. Earlier logs include resolved test-fixture failures (line-wrap comparison, runtime label, return-navigation/prompt setup, native-radio click and attachment routing).

## Manual review and risks
Inspect regular/demo screenshots in artifacts/ui-simplification. Use the documented mock preview harness for interactive review; do not start the regular paid backend or generate real AI without separate approval.

Mock results do not establish live-provider fidelity. No hosted acceptance, deployment, dependency installation, Safari/Firefox or physical-device testing. The presenter demo's reset and paid-video safety remain unchanged. No commit, push or deployment is authorized by this implementation.

## Stand-up
- Done: consistent pill actions and shorter Dutch copy, retaining the studio's blue branding.
- Next: visual review and optional approval to publish.
- Blocked: the older demo-local smoke test needs a free port 8893; existing processes were left alone.
