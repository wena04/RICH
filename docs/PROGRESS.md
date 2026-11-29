# Progress

Living implementation, source-parity, and verification status for Rich记账.

**Last updated:** November 28, 2026

**Phase:** original-app parity largely done; building the owner's feature list (`docs/FEATURE_MENU.md`)
ahead of a rename and rebrand; on-device QA next

**Latest pushed checkpoint:** `a169706` (November 28: 趋势图 by year, the 构成 donut, category colours),
after `b9520fc` (November 26: currencies, US accounts, search, 周期记账, 解锁保护, 预算提醒, 年度账单,
online rates)

## Where things stand — November 28, 2026

In `a169706` (owner requests after testing in the browser; each has its own section below):
- **趋势图 by year:** a 月/年 switch in the header. 年 shows the year's twelve months and total;
  tapping a month opens it in 月, and a row links to that year's 年度账单.
- **构成 donut:** the top five categories plus 其余 N 类, with a legend; tap or hover a slice for its
  amount and share. On 趋势图, 年度账单 and 预算明细 whenever there are two or more categories.
- **Category colours** (migration v15): 编辑分类 › 颜色, 自动 or one of 12. 自动 never repeats a colour
  inside one chart; picked colours are kept, and the picker names others with the same one.
  Subcategories use their category's colour, lighter. The ranked lists' meters match the donut.

In `b9520fc`:
- **US accounts and currencies:**
  - US banks, cards and payment apps.
  - Each account in its own currency, with totals in a chosen 统计货币.
  - Two-sided transfers between currencies.
  - Daily European Central Bank rates via Frankfurter: the only network request, approved by the
    owner.
  - $ € £ drawn in the original rounded numeral font.
- **Features from the menu:**
  - 1 搜索记录, 2 周期记账, 3 解锁保护 (Face ID), 4 预算提醒, 9 年度账单.
  - Each was independently code-reviewed, and the findings were fixed.

Decisions:
- The 成为Rich会员 band stays out; the app will be renamed and rebranded after the build-out.
- The font re-subset and online rates were OK'd.
- Charts: the donut was added beside the columns and ranked list, not instead of them (the
  original's chart view was never captured). Category colours replaced a first one-green version
  the same day, at the owner's request.

Verification (web preview): 188 unit tests and 265 flow steps (with the new `pieflow` and
`colorflow`) pass at 393/402pt, the SE and the folded Duo; the iOS bundle builds. `se-xferflow`
was rebuilt from `xferflow` (the old copy drove the add-account screen from before the bank sheet).
Test tooling lives in `~/rich-verify` (off-repo): `node serve.mjs dist` serves the web export on
127.0.0.1:4173 and `node phone.mjs` opens an iPhone 16-sized window; both are stopped for now.

Not yet verified on a phone: 解锁保护, 设置记账提醒 notifications, 周期记账 on coming back to the
foreground, and the live rates fetch on iOS. A first Expo Go attempt (`expo start --lan`, home Wi-Fi,
owner-approved) didn't connect. The Mac side checked out (firewall off, manifest served for SDK 54),
so the next try should check iPhone › Privacy & Security › Local Network › Expo Go, the same Wi-Fi
(192.168.68.x), and no VPN.

Next:
- On-device QA.
- More owner captures (更新余额's target, the account 更多 menu, editing a 余额更新 record, 趋势图,
  the original 设置记账提醒 and 设置).
- The remaining feature-menu items (5 credit card due dates, 6 statement import, 7 receipt photos,
  8 tags, 10 IOUs, 11 分期, and the large ones).
- A code review of 年度账单, the online rates, the donut and category colours.
- Possible follow-ups to the charts: a colour choice when adding a category (today it starts on
  自动), a subcategory donut inside a category, and dark-mode steps for the 12 colours.

## Current objective

Recreate the supplied Rich记账 1.1.0 app as faithfully as the available evidence allows: original
branding, icons, screen composition, empty states, category hierarchy, expandable interactions, and
budget/plan flows. Preserve the repo's offline-first and privacy-first behavior while replacing
approximations with assets and behavior verified from the packaged app, screenshots, and backup
schema.

This is not an attempt to recover or copy unavailable Swift source code. The App Store executable is
encrypted, so screenshots, runtime observation, asset catalogs, property lists, and the backup schema
are the reliable sources of truth.

## Supplied source material and boundaries

The off-repo transferable reference bundle `RICH-original-reference-bundle-2026-11-18.zip`
contains:

- `RichNote.app` — runnable macOS wrapper around the supplied iOS app.
- `Rich记账 1.1.0.ipa` — packaged original application and resources.
- `Rich记账.imazingapp` — private device backup used to understand schema and saved app state.
- `original-interaction-screenshots/` — captured original Home, add-entry, transaction, assets, and
  transfer states.

The `.ipa`/`.app` executable has `cryptid 1`; it does not expose the original Swift implementation or
view hierarchy. The iMazing backup is research evidence, not the normal migration/import format for
this replica. It can contain real financial records and account/session information and must stay
private.

## Completed original-app parity work

- Restored the supplied Rich app icon, title/start artwork, wordmark, mint/highlight palette, header
  controls, profile/menu controls, tab artwork, and asset-goal imagery.
- Matched the first-entry Home state to the supplied original screenshot:
  - calendar expanded on entry;
  - `MON` through `SUN` labels;
  - leading and trailing adjacent-month dates;
  - original current-day ring/dot treatment;
  - original `icon_emptybox` artwork;
  - exact `本月还没有收支记录` copy;
  - no invented first-entry CTA.
- Extracted 125 original category/UI PNG files from `Assets.car`.
- Converted `TallyTypeinfo.plist` into an 18-section, 134-item catalog covering 122 unique
  catalog-referenced icon names.
- Added the generated original-icon registry and name mapping used by the runtime category grid and
  full icon picker.
- Added semantic SVG fallbacks underneath original PNGs so interrupted image loading cannot leave
  blank category circles; the original PNG replaces the fallback after loading.
- Restored the original expense and income category order and complete four-row initial viewport.
- Implemented the original-style add-entry interactions:
  - expense/income switch;
  - amount calculator and confirm state;
  - account picker, note editing, and date picker;
  - selected-category ring;
  - original three-dot subcategory affordance;
  - inline expandable subcategory tray with original icons;
  - subcategory selection, collapse, and add-subcategory flow.
- Restored expandable parent/child rows in `自定义`, with subcategory edit/add behavior and the
  original black `+ 添加自定义` footer. Opening category management from entry preserves the current
  expense/income context.
- Replaced the reconstructed budget example donut with the original `icon_budget_progress` asset.
- Extracted and preserved the supplied month/special budget, creation, tips, help, plan, empty, and
  completion artwork under `assets/images/budget/` for the remaining budget/plan implementation.
- Verified Home, add expense, category management/picker, budget empty state, and asset management in
  the local production web export. The current visual-QA report ends with `final result: passed`.

## Existing functional product work

- A fresh install starts with no fake balances or demo transactions, one usable cash account, and an
  idempotent category/subcategory starter taxonomy.
- SQLite-backed accounts, transactions, category/subcategory management, transfer, adjustment,
  import/export, budgets, trend views, and full ledger navigation are implemented.
- New-transaction selection uses stable category IDs, so renamed or deleted categories are not
  silently recreated.
- Categories support typed `expense | income | both` visibility across migration, repositories,
  management, entry, editing, and budget filtering.
- Hierarchical budgets persist child allocations, derive real spending, preserve unallocated parent
  amounts, and avoid double counting.
- Paired account transfers are committed atomically with rollback if either side fails.
- Transaction editing supports type, signed adjustment amount, date, category path, account, note,
  save, and delete.

## Current architecture and trust boundaries

- SQLite is the source of truth; there is no backend, analytics, sign-in, or automatic cloud sync in
  the replica.
- Money uses integer cents; dates use local ISO calendar strings.
- Budgets follow the original Rich model: named monthly/special envelopes that expenses are assigned
  to, plus savings plans that freeze part of a monthly budget. Spending is derived from transactions
  rather than stored twice.
- Transfers are matched negative/positive balance adjustments committed in one database
  transaction, so they do not affect income/expense analytics.
- CSV remains the normal user-facing exchange/import format, matching the existing workflow.
- Full database export/restore is an advanced lossless backup option. The iMazing package is not an
  in-app migration format.
- Real CSV exports, SQLite files, iMazing backups, IPA files, and screenshots containing private
  financial data are excluded from Git.

## Verification

Completed on November 19, 2026 (local workspace):

```text
TypeScript:              npx tsc --noEmit                         PASS
Unit + storage tests:    npm test                                 PASS (100/100, incl. 20 SQLite integration tests)
Category icon registry:  npm run icons:check                      PASS (123 vector glyphs)
Icon fidelity vs original rasters at 3x                            mean IoU 0.955, colour Δ 1.4/255
Native bundles:          npx expo export --platform ios,android   PASS (Hermes, both platforms)
Expo doctor:             18/18 checks (expo 54.0.37, expo-constants 18.0.14, expo-file-system 19.0.24)
Web walkthrough:         15 flows incl. reload persistence        PASS, no page errors
Trends + budget detail:  13 steps at 393×852 and 375×667          PASS, no page errors
Home after LedgerList refactor: pixel diff vs previous build      0.000% differing pixels
Linked transfer flow:    create → detail → edit amount → reload   PASS, no page errors
Budget sort flow:        handle drag, long-press drag, quick swipe ignored, ↑/↓, save, reload   PASS
Patch hygiene:           git diff --check                         PASS
Privacy staging scan:    no IPA/iMazing/CSV/DB files              PASS
```

## Original-parity pass — November 19, 2026

Owner review found screens that did not match the original. Re-measured every captured screen and
fixed add entry (subcategory tray on every category, 添加子类 page with icon, ring, spacing, keypad,
numerals), category management, Home + day sheet, transaction detail, 资产管理, and transfer. See
`design-qa.md` → "Original-parity pass". Migration v10 adds `subcategories.icon`.

Second pass (same day): whole-screen alignment against the captures (shifted by the original's
59pt safe area) fixed the tab bar, header heights and back-chevron position, Home header/calendar/
list geometry, day sheet, Budget tab, detail, 资产管理, add entry, and transfer; unselected
category art now dims to 50% like the original. All icon-font glyphs were replaced with original
`Assets.car` artwork (`RichChevron` for chevrons). See `design-qa.md` → "Icon and geometry pass".
Budget/plan creation screens remain designed rather than verified (no captures exist).

## Icons, Android readiness, and storage — November 19, 2026

- **Category icons separated into disc + glyph.** The 123 original category rasters (glyph baked onto
  a #F7F7F7 disc) were converted into vector glyphs with the disc removed exactly; screens now draw
  the disc, the selection ring (1.7pt, inside the disc — the original's interior is #F7F7F7, not
  white as earlier noted), and the 50% dimming. Visually identical to the originals at 3×, sharper
  when scaled, recolourable, and 420 KB instead of 880 KB. The retired hand-drawn SVG set and the
  original PNGs left the app; the picker now stores original icon names, and a user's chosen icon
  now wins over the name lookup (before, a subcategory named like a built-in showed the built-in art).
  Pipeline and layout: `docs/reference/rich-screens/icon-catalog.md`.
- **Files reorganized:** `assets/icons/categories/` (SVG masters) · `components/icons/` (component +
  generated art) · `src/domain/categoryIcons/` (catalog, resolution, legacy ids) · `scripts/icons/`
  (trace, generate, Assets.car extractor). Unused Expo template images were removed.
- **Android:** every screen used React Native's iOS-only `SafeAreaView` (Android content would sit
  under the status bar) — switched to `react-native-safe-area-context`. Modals now handle the Android
  back button; the day sheet draws under the status bar so it lines up with the header; the
  记一笔/账户转账 header tuck adapts to the status bar (Dynamic Island iPhones vs notch iPhones and
  Android); note fields and account sheets avoid the keyboard on both platforms (Android is
  edge-to-edge in SDK 54); the adaptive launcher icon was cropping "Rich" and now uses a safe-zone
  foreground. Both native bundles compile. Device QA on a real iPhone and Android phone is still
  needed (keyboard, safe areas, launcher icon).
- **Storage:** new integration tests run the real migrations and repositories on SQLite: fresh
  install, relaunch from the saved file, deleted categories stay deleted, schema invariants
  (100-char notes, ON DELETE RESTRICT), budgets/plans, an upgrade from a v7 database, and CSV
  round-trip. On device the database is `rich.db` under `Documents/SQLite/` on iOS and `files/SQLite/` on Android (expo-sqlite defaults):
  it survives relaunches and updates, is removed on uninstall, and is included in iCloud/iTunes and
  Android device backups unless that is changed. Starter subcategories now keep their designed order.
- **Budget emoji kept:** budgets and plans use emoji like the original; the brand guide now scopes
  the no-emoji rule to category surfaces.

## Trends and budget breakdowns — November 19, 2026

Owner request: show subcategories as well as categories in the charts and budgets, with hover.
No original capture of 趋势图 or a budget detail page exists (only the `icon_trend_chart`
empty-state art, now used), so both are designed rather than source-verified.

- **趋势图** (`app/trends.tsx`): one filter row (支出/收入 pills from 记一笔 + month stepper) scopes
  everything below. Six month columns: the selected month in the chart green, the rest gray;
  hovering (web, iPad pointer) or pressing and dragging moves a crosshair and updates the readout
  (total, the other type, 结余); tap/release selects the month; VoiceOver adjusts it. Below, the
  month's categories are ranked with whole-number shares that add up to 100; a category unfolds into
  its subcategories (share of the category, 未细分 for records without one), and every row opens
  the matching records. The pie and line chart were removed: ranked bars compare categories more
  exactly than pie slices and need one colour instead of one per category.
- **Budget detail** (`app/budget/detail.tsx`): tapping a budget now opens remaining/超支, progress,
  amount/spent/frozen/share, the assigned expenses by category → subcategory, and the records
  (monthly budgets step between their start month and this month; special budgets show all time).
  编辑 in the header opens the existing editor.
- **Records screen** (`app/records.tsx`) and `listTransactions` filters (type, dates, category,
  subcategory or 未细分, budget). Home's ledger rows moved into `components/rich/LedgerList.tsx`
  (pixel-identical) so every list matches.
- Chart colours were run through the dataviz palette validator against the white card: #2C9B7A
  passes 3:1; the lighter mint on subcategory meters doesn't, so those rows always print their
  share and amount.
- Still to check on devices: press-and-drag inside the scroll view on iOS and Android (verified on
  web with mouse drag), and VoiceOver/TalkBack on the adjustable chart.

## Linked transfers and CSV v2 — November 19, 2026

- Transfers now share `transactions.transfer_group_id` (migration v11, append-only). Opening either
  side shows one 账户转账 (from → to); editing reopens the transfer screen prefilled and rewrites
  both sides; deleting removes both. A trigger keeps a transfer side from becoming an expense or
  income. The migration links earlier transfers only when the pair is unambiguous (tested with
  clear, ambiguous, loose, and untimed pairs); anything else stays as separate adjustments.
- CSV v2 export appends `budget`, `budget_id`, and `transfer_group_id`. Savings plans remain in the
  database backup only.
- Expo patch updates applied (expo 54.0.37, expo-constants 18.0.14, expo-file-system 19.0.24);
  expo-doctor passes 18/18.

## Drag-to-reorder budgets — November 19, 2026

Sort mode now supports dragging as well as the ↑/↓ buttons: drag the ≡ handle, or long-press a
row and drag. Neighbours slide aside as the row passes their midpoint, scrolling pauses while a row
is held, and a quick swipe on a row does nothing (it needs the hold). Added
`react-native-gesture-handler` (~2.28.0, the SDK 54 version; included in Expo Go, a custom dev build
must be rebuilt). Found and avoided a gesture-handler web quirk where a first move of exactly 15pt
skipped the long-press wait. Device check still needed: drag inside the scroll view on iOS and
Android, and VoiceOver/TalkBack using the buttons.

## Original captures, deletes on web, redrawn icons — November 19, 2026

- **Home month:** the month pill opens the original 选择时间 wheel sheet (month + year); Home was
  previously stuck on the current month. Swipe the summary card up/down to fold the calendar.
- **Budget creation** follows the original three-step wizard (type cards → name + emoji → green
  amount keypad); the old form is edit-only. Budget detail has a coral 删除该预算 bar, and deleting
  from the editor returns to the list.
- **Web preview dialogs:** React Native Web's `Alert.alert` is a no-op, so every confirmation
  (delete budget/record/transfer/category, restore) did nothing in the browser.
  `src/platform/webAlert.ts` maps alerts to `window.alert` / `window.confirm` on web only.
- **我的:** icons drawn at their original sizes, the mismatched filled clipboards replaced, and the
  duplicate 导出数据 / 导入数据 rows (same screen) merged into 导入与导出.
- **Category icons:** 15 rough originals redrawn as stroked SVG in the original style (see
  `docs/reference/rich-screens/icon-catalog.md`).
- **Add entry on every screen width:** the original scales the composer (amount line, grid,
  tray) with the screen width; ours now does too, keypad digits were reduced to the original
  size, and the account/note divider matches. Within about 1.5pt of the 393pt and 402pt captures.
- **Home on every screen width:** the header and calendar card scale the same way (text stays
  fixed); the wordmark was 3pt high. Within about 1pt of both captures.
- **Pixel pass on the new captures:** the 选择时间 sheet and the three budget-creation screens were
  measured from the owner's saved captures (402pt iPhone) and now match within about 1pt; see
  `design-qa.md`.
- Verified: 100 tests; browser flows walkthrough 15/15, trends 13/13, transfers 8/8, sorting 8/8,
  Home month 11/11, budget wizard + deletes 12/12, no page errors; iOS and Android bundles export.

## Width scaling on every screen — November 20, 2026

- The 402pt capture shows Home's day list scaling with the width too (rule margin 25.3pt, as
  `24.7 × 402/393`), so the original scales every screen. `src/utils/layoutScale.ts` +
  `components/rich/useScaledStyles.ts` now apply that rule to every screen: the day list, record
  detail and edit, 全部账单, 资产管理, transfer, balance adjustment, the budget tab, budget detail
  and editor, the plan screens, 已归档, help, records, 趋势图, 分类管理 and 添加自定义类目, 我的,
  数据管理, about, privacy and the budget wizard. Nav bars, keypads and the transfer header/note row
  stay fixed, as on the add screen. Widths computed in code (趋势图's chart, the emoji and icon
  grids) subtract the scaled insets, so nothing overflows on a Pro Max.
- Confirmed against two widths: Home, add entry, the day list. The rest follow the same rule
  without a second capture.
- **编辑支出 category row:** listed categories in raw database name order and could open with the
  record's own category out of view. It now uses the same order as 记一笔 and 分类管理 (one
  `sortCategoriesForDisplay` in `src/domain/categories.ts`) and opens scrolled to the record's
  category.
- **Extreme-value pass (375pt):** ¥9,999,999.99 records, 100-character notes, a 10-character
  budget at ¥99,999,999.99, a 30-character account name and a 6-character subcategory, through
  Home, record detail, the budget tab and detail, 趋势图, 资产管理 and 全部账单. Everything stays
  readable except 资产管理's total, which was cut to "-¥29999…" (React Native Web ignores
  `adjustsFontSizeToFit`, and native's 0.65 floor was too high for 13 characters). It now sizes
  itself to its column (`src/utils/fitText.ts`), unchanged for ordinary totals.
- Verified: 109 tests; browser flows 67/67 at 393pt, walkthrough and transfers at 375pt, trends at
  375 and 430pt; wizard screenshots identical at 402pt; every screen checked at 375 and 430pt; iOS
  and Android bundles export.

## Owner captures 14–18 — November 20, 2026

Five new captures from the original (402pt iPhone; filed off-repo as
`14-budget-balance-history` … `18-asset-goal-amount`). Measured and matched within about 1–2pt:

- **本月结余** (`app/budget/balance.tsx`): 结余 on the budget tab now opens it. Shows this month's
  balance, 累计结余, and a table per year of every month back to the first record (收入 / 支出 /
  结余, shaded columns). Logic in `src/features/budgets/balanceHistory.ts` (tested); transfers and
  balance updates don't count. Not captured: how years before this one are separated (we repeat the
  year row and column titles).
- **编辑支出 / 编辑收入:** 编辑 on a record now reopens the add-entry screen with the amount, date,
  category, subcategory tray, account and note filled in (the saved note in placeholder grey, as
  captured); 确定 updates the record and keeps its budget. Balance updates keep their own form.
- **设置目标资产** (`app/accounts/goal.tsx`): the green keypad page with 现有资产 under the prompt,
  replacing the old goal dialog. It shares `components/rich/AmountKeypadPage.tsx` with 设置预算金额
  (unchanged pixel for pixel).
- **更新账户余额** (`app/accounts/[id].tsx`): tapping an account opens its card (当前余额 + 更新余额)
  and its records as Home's day list with full dates; balance updates show as the original 余额更新
  row (art from `Assets.car`, account name under the amount) and count in that page's day totals.
  更多 renames, retypes or deletes the account (`components/accounts/AccountEditSheet.tsx`).
- **Fixed:** 调整余额 opened with the current balance filled in, so typed digits were ignored until
  it was deleted; the first digit now starts a new amount.
- **添加资金账户 / 信用账户 / 储值账户** (`app/accounts/add.tsx`): each group's 添加 opens the
  captured page (the owner confirmed the three differ only in their options): pick a kind, adjust
  the name in the field (a taken name is numbered: 微信 2), 下一步. 银行卡's chevron opens a bank
  list. The 信用 / 储值 / bank options and their artwork come from the original `Assets.car`
  (花呗, 京东白条, 借呗, 公交卡, 饭卡, 会员卡, 押金, 股票, 基金, 13 banks); their order isn't
  captured. Step 2 (`app/accounts/balance.tsx`, not captured, modelled on 设置预算金额) takes the
  balance today, or the amount owed for a credit account, and records it as the first 余额更新.
  Migration v12 adds `accounts.icon` so each account keeps its kind's artwork everywhere;
  changing an account's type in 更多 drops it back to the type's artwork. The old add-account
  dialog is gone.
- **Review fixes (independent code review of this batch):** 编辑 can't save before the record has
  loaded (it would have saved a copy); in 编辑 and 调整余额 the first digit replaces the prefilled
  amount, and a credit account's new amount stays negative; a new account and its opening balance
  are written in one SQLite transaction (`createAccountWithBalance`); the account page shows 重新读取
  if it can't load; 设置目标资产 keeps keys typed while the goal loads and accepts a saved 0;
  本月结余 ignores malformed months; in a phone browser the on-screen keyboard no longer rescales
  the layout (the height limit uses the screen there).
- Verified: 120 tests; browser flows 107/107 (including the new 本月结余, edit, goal, account and
  add-account flows), no page errors; iOS and Android bundles export.

## iPhone Duo — November 20, 2026

The foldable iPhone Duo (released October 23, 2026) is 466 × 678pt folded and 626 × 890pt open
(both 3x, per Apple's specs and ios-resolution.com). Folded it is wider than an iPhone 16 but
shorter than an iPhone SE once the safe areas are taken off, so width-only scaling would have
overflowed it (the budget wizard's 下一步 would have covered the cards).

- `layoutScale(width, usableHeight)` now takes the smaller of width / 393 and usable height / 678
  (678 = the iPhone SE's 647pt at its 375/393 scale). It is identical to before on every iPhone
  from the SE to the Pro Max (wizard screenshots unchanged at 402pt; flows unchanged at 375 and
  393pt). Folded Duo: about 0.88; open Duo: the 430pt cap. Home and the add screen use the same
  hook.
- The app stays portrait-only, like the original; open, it runs at 626pt wide with the layouts
  stretched (grids stay centred at phone width).
- The web preview's 430pt column now applies only to desktop-wide windows, so narrow test
  viewports render at their real width.
- Verified in the browser at 466 × 594 and 626 × 806 (each screen less its safe areas): every
  screen fits, and walkthrough, budget wizard, Home month, edit, 本月结余 and account flows all
  pass. Not verified: the real device, including how iOS presents a portrait-only app when the
  open Duo is held sideways.

## Accessibility audit — November 23, 2026

axe-core over 25 screens of the web export (seeded with a record, a budget and an account).
Fixed:
- The tab bar and the 支出/收入 (and 编辑 type) toggles are tab lists, so VoiceOver announces
  "tab, 1 of 2". The + button now sits over the tab bar instead of inside the list; it looks the
  same pixel for pixel.
- The composer's … badge duplicated the category tile's own action as a second button nested in
  it. It's now hidden from assistive tech, and the tile's hint says a second tap opens the
  subcategories.
- Budget progress bars have a name (已用) and value.
- The 添加账户 radios report checked/unchecked.
- The 趋势图 month slider reports its position.

Left as is:
- **Colour contrast:** the original's greys (#777777, #AFAFAF) and green income amounts on white
  are below WCAG AA. Kept for fidelity; worth revisiting if the app is published under its own
  name.
- **"Visible text isn't part of the accessible name"** (e.g. a record row read as "餐饮，餐饮，
  支出 25.00 元"): the labels are fuller than the text, which suits VoiceOver.
- **Help pager dots:** web-only warnings.

## Owner captures 19–22: 我的, bank sheet, 收入编辑 — November 23, 2026

Six new 402pt captures (kept off-repo as 16b, 18b, 19–22; 16b and 18b are sRGB repeats of 16 and 18).
- **我的** (capture 22) rebuilt as a stack page without the tab bar: the white profile card on green
  (avatar, nickname, 您已在Rich记账N天 counted from the first record, gear → 设置), 计划 (plans in
  progress; 已有N个计划完成储蓄) and 预算 (budgets in use; 本月未超支率 in green) rows, and the
  常用功能 grid — 资产里程碑 → 设置目标资产, 设置记账提醒, 导出数据, 帮助中心 → 关于应用, 隐私协议.
  Text, icons and rules are within ~1pt of the capture. The original's quirk of drawing tool icons
  25pt tall and 1.042× their canvas wide (so ⓘ is slightly oval) is kept.
  - No sign-in, so the name is a device-local nickname set from the card; the avatar is a plain
    placeholder (the capture showed WeChat's "暂时无法查看" image).
  - **Left out:** the 成为Rich会员 band — a paid membership the app doesn't have.
  - The old menu (全部账单, 账户管理, 分类管理, 导入与导出, 关于应用, 隐私政策) moved behind the gear
    as 设置 (not captured).
- **设置记账提醒** (not captured): one daily local notification at a chosen time (wheels like
  选择时间), using `expo-notifications` (config plugin in `app.json`).
  - Permission is asked when the reminder is turned on. If notifications are off in the phone's
    设置, the page says so with 去设置, and checks again when the app comes back.
  - Tapping the reminder, even from a cold start, opens 记一笔. It also shows as a banner while
    the app is open.
  - Every launch and every backup restore bring the system schedule in line with the saved setting
    (`reminderSyncAction`, unit-tested).
  - The web preview says it can't notify. The iOS bundle builds. **Not verified on a device.**
- **添加资金账户** (captures 19, 20): 银行卡 opens a bottom sheet (414.3pt, 40% dim, square, 61.7pt
  rows, 14.6pt black names) with the banks in the original order (中国、建设、工商、招商、交通、浦发、
  农业; the rest unseen). Picking a kind fills the disc with its art, leaves the field empty with the
  kind's name as grey placeholder, and focuses it; 下一步 uses the placeholder unless a name was
  typed. The return key is 完成 (done).
- **收入编辑** (capture 21): no 所属预算/计划 row; the card ends at the rule, as in the original.
- Home's avatar is announced as 我的.

Verified: 126 unit tests; all 116 flow steps pass at 393/402 and on the SE. On the folded Duo the
walkthrough, homemonth, budget wizard, mineflow and addaccountflow pass (53 steps). The new
`mineflow` covers 我的, the nickname, 设置, 提醒, 资产里程碑, the bank sheet, placeholder names and
收入编辑. axe finds only the colour-contrast issues kept for fidelity.

## US accounts and currencies — November 23, 2026

Asked for by the owner: US banks and payment apps, and each account in its own currency, converted
into one total in a currency they choose.
- **Accounts:**
  - Each account has a currency (人民币, 美元, 港币, 欧元, 英镑, 加元). A new account takes its kind's
    (US kinds are 美元; Chinese banks and apps 人民币; 现金 and 其他 follow the 统计货币).
  - The 设置账户余额 step has a 币种 chip; 更多 › 编辑账户 can relabel it (amounts aren't converted).
- **US kinds:**
  - The add pages list them below the original kinds under 美国账户 · 美元: 美国银行卡 (Chase, Bank
    of America, Wells Fargo, Citi, Capital One, U.S. Bank, PNC, TD, Discover, Ally, SoFi, Chime),
    Venmo, PayPal, Cash App, Apple Cash and 美元现金.
  - 信用: 美国信用卡 (Chase, Amex, Capital One, Citi, Discover, BoA, Wells Fargo, Apple Card),
    Affirm and Klarna.
  - 储值: 礼品卡, Robinhood, Fidelity and Charles Schwab.
  - Drawn as lettered discs in brand colours, not the brands' logos.
- **统计货币 and rates** (设置 › 货币与汇率):
  - Totals across accounts are shown in the 统计货币: Home's month and day totals, 全部账单,
    资产管理, 结余 and 本月结余, 趋势图, the 计划清单 total and 现有资产.
  - Rates were typed in as 人民币 per 100 units, seeded with rough November 2026 rates. Since
    November 26 they're fetched daily too (see "Online exchange rates" below).
  - A record is shown bare in the 统计货币 and with its symbol otherwise (−$10.00).
- **Budgets, plans and the goal:**
  - Each budget (and its plans) stays in the currency it was made in, so switching the 统计货币
    rewrites nothing; its spend converts from each expense's account.
  - 目标资产 is saved in the 统计货币 and converted for its progress.
- **Transfers between currencies:**
  - 到账金额 shows the amount estimated from the rate. Tap it to type what actually arrived.
  - Each side is stored in its own account's currency.
- **Data and display:**
  - Migration v13: `accounts.currency`, `budget_envelopes.currency`, `currency_rates`, and the
    `transactions_converted` view.
  - CSV v2 gains a `currency` column.
  - Old backups migrate on restore.
  - $ € £ HK$ C$ inside the rounded numerals are drawn in bold system type. RichRounded only has
    ¥; re-subsetting the original font to add them was not done (blocked; needs the owner's OK to
    process the reference bundle's font).

- **Review fixes** (independent code review of this batch):
  - Editing a transfer between currencies keeps what arrived, so it's never re-estimated at
    today's rate. Within one currency, a pair whose sides differ is no longer treated as a
    transfer.
  - SQL and on-screen totals round each record the same way (`sumCents` / `convertCents`), so
    they agree to the cent. The conversion SQL lives in shared helpers.
  - The 币种 chip is reachable by VoiceOver.
  - Ledger rows drop the symbol only when they match the list's own currency.
  - Spoken amounts say 美元, 港币 … instead of always 元.
  - The 计划清单 total is one shared helper; the transfer keypad uses the shared amount rules.

Verified:
- 137 unit tests, including `currency.test.ts`: conversion in every total, SQL and UI agreeing,
  budget currency, transfer pairing between and within currencies, rates, relabelling, and seeded
  defaults.
- 179/179 flow steps across 393/402, the SE and the folded Duo. The new `currencyflow` covers a
  Chase account in dollars, a $10 expense, a Chase → 现金 transfer (estimate kept when tapped
  through; real arrival typed), a rate change, and the 统计货币 switched to 美元.
- axe finds only the accepted contrast and label findings.
- Not verified on a device.

## Search and recurring records — November 24, 2026

Feature-menu items 1 and 2 (`docs/FEATURE_MENU.md`), neither in the original app.
- **搜索记录** (`/search`, from 我的 and a magnifier on 全部账单):
  - Every word must match a record's note, category, subcategory or account name. A number also
    matches the amount (25, 25.5, ¥25.00, $38.50).
  - % and _ are matched literally.
  - 全部/支出/收入 chips narrow the results, which are grouped by day with totals in the 统计货币,
    up to the latest 500.
  - Coming back from a record re-runs the current search.
- **周期记账** (`/recurring`, `/recurring-edit`, from 我的 and 设置):
  - Weekly, monthly (the 31st on each month's last day) or yearly rules for an expense or income,
    with an account, a category and optional subcategory, and a note.
  - A past first date makes the missed records at once ("按计划补记了 2 笔").
  - Due records are made before Home first reads at launch, and whenever the app comes back to the
    foreground; once per rule and date.
  - Edits apply to what's still to come; pause and resume carry on from today; deleting keeps the
    records.
  - Migration v14.
- The 我的 grid gains 搜索记录, 周期记账 and 全部账单 in its free second row, drawn as line icons in
  the originals' style.
- Verification tooling moved from /tmp (macOS deleted most of it) to `~/rich-verify`, off-repo.

- **Review fixes** (independent code review of search and 周期记账):
  - Records made when the app returns to the foreground now refresh Home, 全部账单, 资产管理 and
    the budget tab (`src/platform/dataEvents.ts`).
  - Saving a rule and making its records are separate steps, so a failure in the second can't look
    like a failed save and invite a duplicate rule. The 补记 count covers that rule only.
  - A recurring record moved to another day leaves its rule, so it can't collide with or cancel
    that day's occurrence.
  - Rule runs are serialized, and a failing rule is logged and skipped while the rest still run.
  - Rescheduling a rule that already ran never brings back deleted records.
  - The editor shows 重新读取 when loading fails, and scales with the screen.
  - Search clears an old error when the query is emptied, shows 搜索中…, and finds signed or
    grouped amounts (−25.00, 2,500).

Verified:
- 155 unit tests (search terms and escaping, schedules, catch-up, pause/resume, edits, delete
  guards, moved records, a failing rule, overlapping runs, rescheduling).
- 223/223 flow steps across 393/402, the SE and the folded Duo. New `searchflow`, and
  `recurringflow` (including the next-day foreground catch-up showing on Home).
- axe finds only the accepted contrast findings.
- Not verified on a device.

## Online exchange rates, full numeral font — November 26, 2026

The owner's decisions: OK to re-subset the font; rates may come from the internet; the 成为Rich会员
band stays out, since the app will be renamed and rebranded once everything is built.
- **Exchange rates:**
  - The European Central Bank's daily reference rates via Frankfurter (`api.frankfurter.dev`;
    free, no key, CORS-enabled), since Apple's Calculator feed isn't available to apps.
  - Fetched by `CurrencyProvider` at launch at most every 12 hours, in the background. Offline or a
    bad reply keeps the last rates.
  - 货币与汇率 gains 自动更新汇率 (on by default), the rates' date (2026年11月26日的汇率) and
    立即更新. Typing a rate in turns auto-update off ("已改为手动填写").
  - It's the app's only network request, and sends no personal data. 隐私政策, CLAUDE.md,
    TECHNICAL and the App Store notes say so.
  - The live feed gave 100 USD = ¥666.00 today; the seeded ¥710 was a rough guess.
- **Font:** `RichRounded-Bold.ttf` re-subset from the original's `round_blod.ttf` with $ € £ and the
  letters of HK$ and C$, under the same renamed family. The existing glyphs' metrics are unchanged.
  `MoneySymbol` now draws every symbol in the font.
- **Verified:** 170 unit tests (the reply parsing, the timeout and offline cases, staleness and
  storage). `currencyflow` feeds a known reply for 立即更新 and checks that typing a rate in turns
  it off; a live check got today's rates. 255/255 flow steps pass at all sizes.

## 趋势图 by year, and a 构成 donut — November 26, 2026

Owner request: a pie-chart view of spending, and the same views by year. Not in the original
captures (they never showed 趋势图's chart view), so the columns and ranked bars stay and the donut is
added beside them.
- **月 / 年:** a switch in 趋势图's header. 年 shows the year's twelve months in the series green with
  the year's total in the readout; tapping a month opens it in 月. The stepper moves by year
  (上一年 / 下一年), and a 查看N年年度账单 row links to `/annual`.
- **构成 donut** (`components/charts/CategoryDonut.tsx`, `src/features/charts/donut.ts`):
  - The top five categories plus 其余 N 类. Tap or hover a slice or legend row for its name, amount
    and share in the middle; tap it again or the middle for the total.
  - Shown when there are two or more categories, on 趋势图 (月 and 年), 年度账单 (its card is now
    支出构成) and 预算明细.
- **Colour, first pass:** one green, darkest for the largest. Replaced the same day by category
  colours (below), at the owner's request.
- **Verified:** 178 unit tests (slices, the rest's share, angles, hit-testing), and the new `pieflow`
  (9 steps at 393, the SE and the Duo: the donut's shares, legend and slice picking, hover, 年, a
  year's month opening 月, no donut for one category, the 年度账单 link). `trendsflow`,
  `se-trendsflow`, `annualflow`, `budgetwizard` and `homemonth` still pass (selectors updated for the
  legend rows and 支出构成).

## Category colours — November 26, 2026

Owner request: choose a colour for each category; and what happens with many categories and
subcategories?
- **Pick:** 自定义 › ⋯ › 编辑分类 › 颜色: 自动 or one of 12 colours (`categories.color`, migration v15,
  `setCategoryColor`). The note under the swatches names other categories in the same list that
  picked the same colour.
- **Many categories:** the donut names five and folds the rest into a gray 其余 N 类, so at most five
  colours show at once. 自动 categories start from a colour hashed from their id and, within one
  chart, step to a colour nothing else there uses, so 自动 colours never repeat inside a donut.
  Picked colours are kept as picked, even if two match (the picker warns).
- **Subcategories:** no colours of their own; their meters use the category's colour, lighter.
- **The palette:** 12 colours in the light chart band, every pair ΔE ≥ 15 for full colour vision
  (dataviz validator, all pairs). No twelve can also stay apart for colour-blind readers, so every
  slice keeps its name in the legend. The ranked lists' meters use the same colours, so the list
  matches the donut.
- **Verified:** 188 unit tests (palette, 自动 stepping around picks and each other, storing and
  refusing keys, the CHECK, colours reaching the breakdown and slices), and the new `colorflow`
  (6 steps at 393, 402, the SE and the Duo: 自动 colours differ and the meters match, picking 金黄,
  the shared-colour note, 自动 avoiding a picked colour, going back to 自动).

## 年度账单 (year in review) — November 26, 2026

Feature-menu item 9; not in the original app.
- **Where:** `/annual` opens from a 我的 tile, or from a year row on 本月结余.
- **Year:** ‹ year › runs from the first year with records to this one.
- **Hero:** 年度结余, with 收入 and 支出 each against the year before (比去年 +12%, or 去年没有可比).
- **Charts and figures:**
  - 12 month columns (支出 / 收入).
  - 记账 N 笔 / 有记录的 M 天, and 月均支出 over the months the year has had.
  - 支出最多的月份, 最常记的分类, and 最大的一笔 (opens the record).
  - 支出排行, which opens the year's records for a category.
- **Currency:** totals are in the 统计货币, rounded per record like every other total
  (`src/features/annual/summary.ts`).
- **Charts elsewhere:** with 12 columns the bar-top label is left to the readout above it.
- **Verified:** unit tests for the year's totals, highlights, the months elapsed and the change
  from last year. `annualflow` covers a 房租 rule back-dated to January, a latte and a salary;
  252/252 flow steps pass at all sizes.

## 预算提醒 (overspending alerts) — November 25, 2026

Feature-menu item 4; not in the original app.
- **When it shows:** assigning an expense to a budget (所属预算/计划), or editing an assigned
  expense in 记一笔, may cross a line:
  - past 80% → 预算快用完了「吃饭」本月已用 85%，还剩 ¥15.00;
  - over budget → 预算超支「吃饭」本月已超支 ¥5.00.
- **How:** only crossings count, so a budget already past the line says nothing more. Amounts are
  in the budget's currency. The check compares the budget's summary before and after the change
  (`withBudgetAlert`, `src/features/budgets/alerts.ts`).
- **Setting:** 设置 › 记账 › 预算提醒 switch (on by default; `app_meta.budget_alerts`). It's an
  in-app notice, since spending is recorded in the app.
- **Verified:** 164 unit tests (crossings, exact ratios, month labels, the database round trip,
  the switch), and `alertflow` (a ¥100 budget: 85%, then over by ¥5, then quiet when off). All
  237 flow steps pass at all sizes; the iOS bundle builds. The lock's prompt and timing still need
  a device.
- 设置's 周期记账 row uses the repeat glyph from 我的.
- **Review fixes** (independent code review of 解锁保护 and 预算提醒):
  - **Lock gate:** a `checking` state covers the app on launch and on coming back until it has
    decided, so records never flash before the lock. A check that fails stays locked (fail
    closed), retrying the settings read first.
  - **Live settings:** 安全 and a restored backup notify the gate (`dataEvents` channel `lock`), so
    a newly enabled lock covers the very next trip to the app switcher.
  - **Prompts:** the system prompt's own app-state changes (iOS inactive, the Android passcode
    screen) are ignored, so a successful unlock doesn't lock again. 安全 shows a 离开后多久 choice
    only once it's stored. Gate and page share `readLockSettings`.
  - **Alerts:** they name the month a past record counts in (9月, 2025年9月) instead of always 本月,
    and compare exact amounts (79.6% hasn't reached 80%). The detail page passes its known
    "before" summary, and single-budget summaries skip the others.

## 解锁保护 (Face ID lock) — November 24, 2026

Feature-menu item 3; not in the original app.
- **Setting:** 设置 › 安全 › 解锁保护, which asks for verification before turning it on or off. Then
  choose how long the app can be away before it asks again: 立即, 1 分钟 or 5 分钟.
- **Lock screen:** the system prompt shows Face ID, Touch ID or 指纹, falling back to the phone's
  passcode. A 使用…解锁 button retries if it's cancelled.
- **Privacy cover:** whenever the app goes inactive, a green cover hides it, so the app switcher
  shows no records.
- **No lock-out:** it never locks when the phone has no passcode any more (`shouldLock`,
  unit-tested). Being away counts only time in the background, not the Face ID prompt itself.
- **Build:** adds `expo-local-authentication`, with the Face ID usage text in `app.json`.
- **隐私政策:** says the phone does the verification and the app only learns pass/fail.
- **Web preview:** the switch is disabled with an explanation, and nothing ever locks
  (`securityflow`). The iOS bundle builds. **Not verified on a device**: Face ID, the passcode
  fallback and the app-switcher cover need a phone.

## Future idea needing user research: a personal AI assistant for logging

Idea (owner, November 19, 2026): let people pick an AI assistant of their choice and connect phone
workflows so a purchase can be logged with help — e.g. an iOS Shortcuts / Wallet transaction
automation or an Android notification or share intent hands the purchase to RICH, the assistant
drafts amount, category, subcategory, and note, and the person confirms.

Not built; it conflicts with current non-goals (no backend, no bank integrations, no ML
categorization in `docs/REQUIREMENTS.md`) and needs an explicit scope decision first. Questions to
research before deciding:

1. **Does it defeat the point of manual logging?** RICH's value is the deliberate moment of
   recording ("make money choices visible"). Test whether a draft-then-confirm flow keeps that
   awareness, or whether people stop looking. Compare a fully manual group, a confirm-a-draft group,
   and an auto-log group over a few weeks: logging consistency, recall of monthly spend, and whether
   budgets change behaviour.
2. **Which moments need help?** Where does manual logging actually fail — forgetting cash, batches
   after a trip, split bills, subscriptions? Help may be most useful for catch-up and review rather
   than every purchase.
3. **Privacy and local-first.** Purchase data is sensitive. Options to compare: on-device models
   (Apple's on-device foundation model, Gemini Nano on Android) that keep data on the phone; a
   bring-your-own-key provider the person chooses, with exactly what is sent shown first; or no AI
   at all, only Shortcuts/intent hooks that pre-fill the add screen. Any network option must be opt-in
   and must not become a RICH backend.
4. **Platform reality.** What iOS Shortcuts/Wallet automations and Android intents can deliver
   (merchant, amount, time) without bank connections; the App Store and Play policies for both.
5. **Trust and correction.** How a person sees and fixes a wrong draft; nothing is saved without a
   confirm.

A low-risk first step, if research supports it: a "pre-fill the add screen" deep link (amount,
note, date) callable from Shortcuts or an Android share, with no AI involved — the person still
chooses the category and taps 确定.

## Remaining source-parity work

1. ~~Log into the runnable original app through WeChat to capture missing interactions.~~ Dropped
   (November 18, 2026): the owner no longer has access to the original backend/login. Remaining
   evidence is the reference bundle, screenshots, asset catalog, and backup schema; screens with no
   evidence are designed to match the existing replica screens and flagged as unverified in
   `design-qa.md`.
2. Replace the current category-limit budget editor/model with the original Rich budget/plan model.
   Evidence found: the add-expense screen has no budget picker; expenses are assigned afterwards via
   the 支出编辑 row 所属预算/计划. The app bundle has no readable screen text or layouts (encrypted
   executable, empty storyboards). Slices:
   - [x] **Slice 1 — data model** (migration v8): `budget_envelopes` (monthly/special, emoji, name,
     description, first-month amount, archive/order), `budget_envelope_amounts` history,
     `savings_plans` freezing a monthly budget toward a target, and `transactions.budget_envelope_id`.
     Pure logic + 14 unit tests; migration and triggers verified against SQLite. See
     `docs/TECHNICAL.md`.
   - [x] **Slice 2 — Budget tab and budget editor**: the tab now reads the v8 model (结余, 计划清单
     total, `我的预算` list with monthly/special badges, spend/frozen/remaining); new
     `app/budget/envelope.tsx` create/edit/delete screen; `app/budget/help.tsx` shows the eight
     original example pages. Verified in the web export; layouts are designed (not source-verified),
     see `design-qa.md`.
   - [x] **Slice 3 — 所属预算/计划 assignment**: the transaction detail row shows the assigned budget
     and opens `BudgetPickerSheet` (modeled on the original 选择支出账户 sheet with its 不选择账户
     row). The old category-limit editor, repo, allocation logic, and its tests were removed; the
     v4/v6 tables remain until slice 5. Verified in the web export: add expense → assign → Budget
     tab spend/remaining → unassign.
   - [x] **Slice 4 — 计划清单**: the 计划清单 card opens `app/budget/plans.tsx` (original example card
     layout, `plan_clock`/`plan_clock_finish` status icons extracted from `Assets.car`, `icon_no_plan`
     empty state); `app/budget/plan.tsx` creates a plan (target, monthly budget to freeze, monthly
     amount, finish-month preview) and shows progress, completion (`icon_plan_finish`), and 结束计划.
     Target/monthly/source are fixed once started. Verified in the web export with a controlled
     clock: 0/10 → 4/10 (¥2000) → 已攒够 → 完成计划, with the source budget's freeze released.
   - [x] **Slice 5 — archive, reorder, cleanup**: archive/restore budgets (blocked while a plan
     freezes them) and ended plans; `app/budget/archived.tsx` lists both with 恢复. Budget sort mode
     uses the original `icon_list_sort` with up/down controls (drag-to-reorder was added later the
     same month, see "Drag-to-reorder budgets"). Migration v9 drops
     the v4/v6 tables; a populated v7 database was upgraded through v9 with integrity and
     foreign-key checks passing. All earlier browser flows re-run without errors.

   The original budget/plan model is now complete. Remaining unknowns, documented rather than
   guessed: original `plan_item` checklist entries and `accumulate_plan` (empty in the backup), and
   assigning an expense to a plan rather than a budget.
3. Match and verify the compiled native launch/loading sequence. **Done (November 19, 2026):** a
   recoverable startup-error screen (`components/rich/StartupError.tsx`, launch artwork + 重新打开)
   replaces the stuck splash when the database cannot open; failed opens/initialization are no
   longer cached, so retry re-runs them (on web, retry reloads the page because expo-sqlite's worker
   keeps a failed WebAssembly module). Home and add-entry now show loading and read-failure states
   instead of looking empty. Verified in the web export by blocking SQLite's WebAssembly. Still
   needs device capture: the native splash → app transition.
4. Capture and compare every reachable route from `docs/FLOWS.md` on target iPhones, including
   small-screen keyboard, safe-area, modal, long-label, and empty/filled states.
5. Exercise fresh install, schema migration, CSV exchange, database restore, transfer rollback, and
   category-kind changes using real native SQLite behavior without committing any private data.
6. ~~Complete App Store metadata, privacy answers, signing/build, TestFlight, and submission checks in
   [Apple Release 2026](APPLE_RELEASE_2026.md).~~ On hold (owner, November 19, 2026): the app may be
   published through another company or entered in the Swift Student Challenge, so release prep
   waits for that decision. Already in place regardless of publisher: `ios.privacyManifests` in
   `app.json` (no tracking, no collected data, React Native's UserDefaults/FileTimestamp/
   SystemBootTime reasons; verified in a throwaway `expo prebuild`). Facts for that decision: the
   original 1.1.0 was published as `com.duitang.richman` (build 58); this replica uses
   `com.richapp.finance`, and its artwork comes from the original bundle.

## Known limitations

- The original Swift source and view hierarchy are unavailable because the packaged executable is
  encrypted.
- The local web export is a convenient inspection surface; final iOS and Android safe-area,
  status-bar, keyboard, launcher-icon, and SQLite behavior require native-device verification.
- No cloud sync, receipt attachments or authentication is implemented in the replica.
- CSV v1 does not carry budget assignments; CSV v2 carries assignments and transfer links but not
  savings plans. The full database backup carries everything.

## References

- [Design QA](../design-qa.md) — screenshot comparisons, interaction checks, and current pass result.
- [First-entry and budget-flow audit](../audit/first-entry-budget-flow/report.md) — evidence-backed
  fidelity gaps and original budget-model findings.
- [Original screenshot index](reference/rich-screens/README.md) — private local reference inventory
  and design takeaways.
- [Product](PRODUCT.md) — current behavior and trust rules.
- [Features](FEATURES.md) — implemented surface and persisted model.
- [Flows](FLOWS.md) — route/action walkthrough checklist.
- [Components](COMPONENTS.md) — shared visual contracts.
- [Apple Release 2026](APPLE_RELEASE_2026.md) — current release requirements.

Do not commit real CSV exports, SQLite databases, IPA files, iMazing backups, login/session material,
or screenshots containing private financial data. Do not commit or push unless explicitly requested.
