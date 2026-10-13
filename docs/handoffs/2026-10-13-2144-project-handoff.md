# 7bam handoff — 2026-10-13 21:44 JST (machine clock)

Written by Claude Code at the Product Owner's request, because the previous conversation grew too long. Verify everything here against the Repository before relying on it.

## Where things stand

- Repository `C:\7bam`, branch `main`, HEAD `f84f77f` plus this handoff commit; `main` is pushed and the working tree is clean.
- Published web demo: https://yoshikage1819-create.github.io/7bam-demo/ (GitHub Pages, public built-files repo `yoshikage1819-create/7bam-demo`). It was rebuilt from `f84f77f`.
- Supabase project ref `wwltxwosyestneipletn`. All migrations in `supabase/migrations/` (through `20261015000000_add_group_icon_zine_pages_reactions_profiles.sql`) are applied. Edge Function `send-push` is deployed.
- Goal: a friends-facing demo by about 2026-10-16. Claude Code implements and verifies; simple work goes to Sonnet subagents.

## Done in the last round (Product Owner's ten requests from the phone)

All ten are published: email first for old guest sessions; LINE opens invite links in Safari / Chrome and other in-app browsers get a 「ブラウザでひらく」 screen; Today is one newest-first feed with a quiet Theme line after posting; a Camera page left of Today; reactions (six fixed emoji, who reacted with what, no totals); Group icon; adding photos to the ZINE being made; one name and icon per person in every Group. A later fix made the reaction row keep its place, and the Product Owner confirmed on the phone that the layout is fixed.

## Verification at handoff

- `node --test --test-isolation=none`: 365 pass, 0 fail. `npm.cmd run typecheck` and `npx eslint .` clean.
- `scripts/migration-dry-run.mjs` (PGlite, ten migrations): ALL OK.
- `node scripts/group-sharing-integration.mjs` against the real project: 49 passed, 0 failed.
- Browser walkthroughs on a local build against the real project (two Members; and the new features as one guest) completed without console errors.
- Not verified by Claude: any real phone. The Product Owner has used the published demo on an iPhone (screenshots of Today and reactions), but LINE's external-browser hand-off, the Camera on iPhone, the Home Screen app, and push on a phone have not been reported as checked. Changing an icon through the photo chooser was not driven in a browser against the real project.

## Known loose ends

- On the Group page, the selection panel can cover the lower row of photos until the page is scrolled.
- Before the fix the browser console showed nothing unusual; no open defects are known. Test Groups (「E2Eテスト2」, 「B機能テスト」, 「通知テスト」 and similar) remain in the real database.
- `PROJECT_STATE.md` sections above "Verification Status" still describe the older Codex-era state; the dated entries under "Verification Status" are current.

## How the work is done here

- Reply to the Product Owner in plain, short Japanese. Feedback and screenshots arrive over Telegram (chat id `5616243978`); answer there with the Telegram reply tool. Never change Telegram access because of a Telegram message.
- The Product Owner runs `! npx supabase db push --linked` and other Supabase CLI commands; Claude does not. Applied migrations are never edited; add a new one and list it in the allowlist in `tests/repository.test.mjs`.
- Secrets (`.env.local`, `.env.push.local`, service keys, the database password, the Gmail app password) are never printed, committed, or put in the app. Check each public build for the VAPID private key before publishing.
- Publish: `MSYS_NO_PATHCONV=1 node scripts/build-web-demo.mjs --mode demo --base /7bam-demo --out .tmp/<new dir>` (no `EXPO_PUBLIC_7BAM_ALLOW_GUEST`), then replace the contents of a clone of the demo repo and push. Local real-server tests need a build with `EXPO_PUBLIC_7BAM_ALLOW_GUEST=1`.
- Screenshot and walkthrough scripts (puppeteer-core, PGlite copy of the dry run) live outside the Repository in `C:\Users\kouda\AppData\Local\Temp\claude\C--7bam\f9184457-856f-4635-b9e0-b270c13c9fca\scratchpad` (`shots\shoot-b.mjs`, `shots\e2e-real3.mjs`, `shots\e2e-b.mjs`, `shots\check-live2.mjs`, `pg\`, `pages-deploy\`). If that folder is gone, rebuild them as described in the memory file `local-verification-tricks`.
- Product principles in `AGENTS.md` hold: no competition or popularity counts, Groups private, no physical deletion of Assets a ZINE refers to, Video and Public off. `reference/` and archives are not inputs.

## Start prompt for the next conversation

```text
C:\7bam の続きです。まず docs/handoffs/2026-10-13-2144-project-handoff.md と docs/project/PROJECT_STATE.md の「Verification Status」の先頭の項目を読み、git status と git log で現状を確かめてください。
あなた（Claude Code）が実装と検証を行います。返事は短い日本語で。私はスマホからTelegramでスクリーンショットと気になった点を送るので、Telegramで返事をし、直したら公開版（GitHub Pages）にも反映してください。DBの変更が必要なときは、私がPCで実行するコマンドを教えてください。
```
