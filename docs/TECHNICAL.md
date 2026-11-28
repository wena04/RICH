# Technical Documentation

## Architecture

### Overview

Single-user, offline-first personal finance app for iPhone:

- **React Native + Expo** for UI and runtime
- **SQLite** for local storage
- **No backend**: No accounts, no sync, no analytics

### Why Local-first

- **Reliability**: Works without network
- **Performance**: SQLite queries are fast for MVP-scale data
- **Privacy**: No data leaves the device
- **Simplicity**: No multi-tenant infrastructure

### Data Flow

```
User Input → Validation → SQLite → Aggregation → Charts
```

1. User enters transaction via amount-first numpad
2. App validates required fields
3. Transaction saved to SQLite with normalized references
4. Charts query SQLite for aggregations
5. `balance_adjustment` excluded from expense/income charts

### Initialization

On app startup:

1. Open/create SQLite database
2. Run migrations (create tables if needed)
3. Ensure at least one default account exists
4. Create the starter category/subcategory taxonomy once, without fake financial history

## Data Model

### Conventions

- **Money**: Integer cents (`amount_cents`)
- **Dates**: ISO format `YYYY-MM-DD`
- **IDs**: UUID strings with prefixes (`acc_`, `cat_`, `sub_`, `txn_`)

### Tables

#### `accounts`

| Field      | Type    | Notes                                        |
| ---------- | ------- | -------------------------------------------- |
| id         | TEXT PK | UUID with `acc_` prefix                      |
| name       | TEXT    | Required, unique                             |
| type       | TEXT    | cash, bank, credit, stored_value, investment |
| icon       | TEXT    | Original account kind artwork (vchat, alipay, zsyh, huabei …; `src/domain/accountKinds.ts`), NULL → drawn by type (migration v12) |
| created_at | TEXT    | ISO timestamp                                |
| updated_at | TEXT    | ISO timestamp                                |

#### `categories`

| Field      | Type    | Notes                   |
| ---------- | ------- | ----------------------- |
| id         | TEXT PK | UUID with `cat_` prefix |
| name       | TEXT    | Required, unique        |
| icon       | TEXT    | Optional icon id (migration v3) |
| created_at | TEXT    | ISO timestamp           |
| updated_at | TEXT    | ISO timestamp           |

#### `subcategories`

| Field       | Type    | Notes                           |
| ----------- | ------- | ------------------------------- |
| id          | TEXT PK | UUID with `sub_` prefix         |
| category_id | TEXT FK | Required, references categories |
| name        | TEXT    | Required                        |
| icon        | TEXT    | Optional original icon id (migration v10); NULL falls back to a name-derived icon |
| created_at  | TEXT    | ISO timestamp                   |
| updated_at  | TEXT    | ISO timestamp                   |

Constraint: `(category_id, name)` unique. The original app stored an icon per subcategory
(`RecordCategory.plist` → `subItems[].iconName`); subcategories list in creation order.

#### `transactions`

| Field          | Type    | Notes                               |
| -------------- | ------- | ----------------------------------- |
| id             | TEXT PK | UUID with `txn_` prefix             |
| type           | TEXT    | expense, income, balance_adjustment |
| amount_cents   | INTEGER | Required                            |
| date           | TEXT    | YYYY-MM-DD                          |
| account_id     | TEXT FK | Required                            |
| category_id    | TEXT FK | Required for expense/income         |
| subcategory_id | TEXT FK | Optional                            |
| note           | TEXT    | Max 100 chars                       |
| budget_envelope_id | TEXT FK | Optional 所属预算 (migration v8); expense only, SET NULL on budget delete |
| transfer_group_id | TEXT | Shared by the two sides of an account transfer (migration v11) |
| created_at     | TEXT    | ISO timestamp                       |
| updated_at     | TEXT    | ISO timestamp                       |

Invariants:

- `balance_adjustment` must have NULL category/subcategory
- `subcategory_id` must reference a subcategory of `category_id`
- `budget_envelope_id` may only be set on `expense` rows (trigger); `updateTransaction` clears it when the type changes
- `transfer_group_id` may only be set on `balance_adjustment` rows (trigger). A transfer is exactly one negative and one positive row in different accounts; `createTransfer` / `updateTransfer` / `deleteTransfer` (`src/db/repo/transactions.ts`) write both sides in one SQLite transaction. Migration v11 linked earlier transfers only when unambiguous (opposite amounts, same day and note, different accounts, written within two seconds, each row matching exactly one partner); anything else stays as separate adjustments.

#### Currencies (migration v13)

- `accounts.currency` and `budget_envelopes.currency` (ISO code, default `CNY`): a record's amount
  is in its account's currency; a budget's amounts, spend and its plans' amounts are in the
  budget's. A new budget starts in the 统计货币.
- `currency_rates(code, cny_micros, updated_at)`: 人民币 millionths per unit, typed in on
  设置 › 货币与汇率, or fetched: the European Central Bank's daily reference rates via
  Frankfurter (`src/features/currency/onlineRates.ts`; `GET api.frankfurter.dev/v1/latest?base=CNY`,
  no key, no personal data). The fetch runs from `CurrencyProvider` at launch at most every 12
  hours while `app_meta.rates_auto` isn't `'0'`; `rates_fetched_at` and `rates_date` record it.
  Typing a rate in turns auto-update off. Offline or a bad reply keeps the last rates. This is the
  app's only network request (approved by the owner, 2026-11-26).
- `transactions_converted` (view): every record plus `currency`, `base_cents` (人民币 cents, REAL)
  and `display_cents` (in `app_meta.display_currency`). Totals across accounts sum these and round
  once (`CAST(ROUND(SUM(...)) AS INTEGER)`); with everything in 人民币 the sums are exact. Budget
  spend converts `base_cents` into each budget's currency.
- Transfers between currencies store each side in its own account's currency
  (`TransferInput.toAmountCents`).
- UI conversion goes through `CurrencyProvider` (`components/currency/CurrencyContext.tsx`), which
  `设置 › 货币与汇率` reloads.

#### Recurring records (migration v14)

- `recurring_rules`: type, amount, account, category/subcategory, note, `frequency`
  (weekly / monthly / yearly), `start_date`, `next_index` (the next occurrence to make), `is_paused`.
  The schedule is in `src/features/recurring/schedule.ts`: occurrence n counts from the start; a
  monthly rule on the 31st falls on each month's last day, a yearly Feb 29 on Feb 28.
- `transactions.recurring_rule_id` marks a record a rule made; a unique index on
  `(recurring_rule_id, date)` keeps one per rule and date, so `runRecurringRules` is safe to rerun.
  It runs before Home first reads at launch, and again when the app returns to the foreground;
  at most 120 per rule per run.
- Edits apply to records still to come. A new schedule, or resuming, carries on from today
  without making the missed ones. Deleting a rule keeps its records (`ON DELETE SET NULL`). A rule
  keeps its account, category and subcategory from being deleted.

#### Category colours (migration v15)

- `categories.color` holds a picked colour key from `src/domain/categoryColors.ts` (12 colours), or
  NULL for 自动. Unknown keys read as 自动, so the palette can change without a migration.
- Colours are resolved per chart (`resolveCategoryColors`): picked ones as picked; each 自动
  category starts from a home colour hashed from its id and steps to the next colour nothing else
  in that chart uses. The donut names five categories, so 自动 colours never repeat inside one.
- Subcategories have no colour of their own; their meters use the category's at 55%.
- Whole-database backups carry colours; CSV doesn't (imported categories start on 自动).

#### `app_meta`

Key/value settings kept with the data (and in database backups): `asset_goal_cents` (目标资产, in
`asset_goal_currency`), `display_currency` (统计货币),
`profile_nickname` (the name on 我的; there is no sign-in), `budget_alerts` (预算提醒, on unless `'0'`), `app_lock` / `app_lock_after`
(解锁保护 on, and the seconds away before it asks again; `components/security/AppLockGate.tsx`
never locks when the phone has no passcode, so the owner can't be locked out), `reminder_time` (`HH:MM` while the
daily 记账提醒 is on, `''` while off) and `reminder_time_last` (the time to offer when it's turned
back on). The reminder itself is a local notification scheduled with `expo-notifications`
(`src/platform/reminders.ts`); nothing is sent off the device, and the web preview can't schedule it.

### Budget envelopes and savings plans (migration v8)

Reconstructed from the original Rich 1.1.0 backup schema (`budget`, `budget_log`, `deposit_plan`)
and the in-app help artwork. In the original, a budget is a **named envelope that expenses are
explicitly assigned to** from the transaction detail row 所属预算/计划 — it is not derived from
categories. The earlier category-limit tables (`budgets`, `budget_categories`,
`budget_subcategories`, migrations v4/v6) were dropped in migration v9; restoring an older full
database backup runs the same migrations, so old backups upgrade cleanly.

Logic lives in `src/features/budgets/envelopes.ts` (pure, unit-tested); SQL in `src/db/repo/envelopes.ts`.

#### `budget_envelopes`

| Field | Type | Notes |
| --- | --- | --- |
| id | TEXT PK | `env_` prefix |
| kind | TEXT | `monthly` (月度预算, resets monthly) or `special` (专项预算, one total); immutable |
| name / icon / description | TEXT | Icon is an emoji; description ≤ 100 chars |
| start_period | TEXT | `YYYY-MM` first month counted |
| first_period_amount_cents | INTEGER | Monthly only: optional amount for the first month (original `first_cycle_money`) |
| is_archived / sort_index | INTEGER | Archive and manual order |

#### `budget_envelope_amounts`

Amount history (original `budget_log`). A monthly budget's amount for month *P* is the latest row
with `effective_period <= P`, so editing the amount from the current month keeps past months
unchanged. A special budget has exactly one row: its total. `UNIQUE (envelope_id, effective_period)`.

#### `savings_plans`

Original `deposit_plan`: freezes `monthly_cents` from a **monthly** source budget each month until
`target_cents` is reached (trigger-enforced). Deposits = `ceil(target / monthly)`; the last deposit
is the remainder. A month's deposit counts as saved once the month has elapsed, so a new plan shows
0/N. `status` is `active | completed | cancelled`; ending a plan sets `ended_period` (exclusive),
which releases the current month's freeze. Deleting a budget that a plan draws on is blocked
(`ON DELETE RESTRICT`).

#### Derived values

- Envelope available = amount − frozen by plans this month; remaining = available − assigned
  expenses (this month for monthly, all time for special). Negative remaining = overspent.
- 结余 = this month's income − expenses (balance adjustments and transfers excluded).
- 计划清单 total = saved amount across plans that are not cancelled or archived.

#### Archive and order

- Archived budgets leave the Budget tab and the 所属预算 picker; assigned expenses keep their link.
  A budget with an active plan cannot be archived (`budget_has_active_plans`) or deleted (FK).
- Only completed or ended plans can be archived (`plan_is_active`). Archived plans are excluded
  from the 计划清单 total.
- Budgets have a manual `sort_index` set from the Budget tab's sort mode. Plans are listed in
  creation order (the original `deposit_plan` table had no sort column).

Not yet modeled (no evidence beyond empty backup tables): original `plan_item` checklist entries,
`accumulate_plan`, and assigning an expense to a plan rather than a budget.

## Export Formats

### CSV v1 (Legacy)

Compatible with original RICH app exports.

**Headers (Chinese):**

```
日期,收支类型,类别,金额,配注
```

**Format:**

- Date: `YYYY/MM/DD`
- Type: `支出` (expense) or `收入` (income)
- Amount: Decimal string (e.g., `12.34`)
- No account or subcategory columns

**Import rules:**

- User must select target account
- Missing categories are created automatically
- Subcategory set to null

### CSV v2 (Extended)

**Headers (English):**

```
date,type,amount,account,account_id,category,category_id,subcategory,subcategory_id,note,budget,budget_id,transfer_group_id,currency
```

**Format:**

- Date: `YYYY-MM-DD`
- Type: `expense`, `income`, `balance_adjustment`
- Includes IDs for better round-trip
- `budget`/`budget_id`: the 所属预算 of an expense; `transfer_group_id`: the same value on both sides of a transfer; `currency`: the account's currency, which `amount` is in (appended columns, export only). Savings plans are only in the database backup.

### Database Export

Full SQLite file export for:

- Complete backup
- Device migration
- No data loss from format conversion

## File Structure

```
app/
├── (tabs)/
│   ├── _layout.tsx      # Custom tab bar (首页, FAB, 预算/计划)
│   ├── index.tsx        # Home (calendar + day filter)
│   └── charts.tsx       # 预算/计划 tab
├── budget/
│   ├── envelope.tsx     # Create/edit budget
│   ├── detail.tsx       # One budget: remaining, category/subcategory breakdown, records
│   ├── plans.tsx, plan.tsx, archived.tsx, help.tsx
├── trends.tsx           # 趋势图: month columns + ranked categories/subcategories
├── records.tsx          # Filtered record list (chart rows, budgets)
├── transaction/
│   ├── new.tsx          # Add transaction (numpad)
│   ├── [id].tsx         # Transaction detail
│   ├── edit/[id].tsx    # Transaction edit form
│   ├── transfer.tsx     # Account transfer
│   └── adjust.tsx       # Balance adjustment
├── categories/
│   └── add.tsx          # Icon picker for custom categories
├── accounts.tsx
├── categories.tsx
└── import-export.tsx

components/
├── icons/CategoryIcon.tsx            # Original category glyph (SVG), no disc
├── icons/categoryArt.generated.ts    # Generated SVG markup by icon name
├── charts/                           # MonthlyColumns, CategoryBreakdownList, chart colour tokens
├── budget/budgetVisuals.ts           # Budget kind badges and progress colours
├── rich/                             # Visual system (headers, RichChevron, numpad, sheets, LedgerList, SortableList)
└── DatePickerModal.tsx               # Date picker for add screen

assets/icons/categories/  # 123 original glyphs as SVG masters (npm run icons:generate)
assets/images/ui/         # Original 3× UI artwork (tab bar, chevrons, keypad, …)
scripts/icons/            # trace / generate / extract tooling for the icon pipeline

src/
├── db/
│   ├── migrations.ts    # Schema (append-only versions)
│   ├── starter.ts       # Idempotent taxonomy, no fake transactions
│   └── repo/
│       ├── envelopes.ts # Budgets, savings plans, Budget tab summary
│       ├── transactions.ts  # Records, with optional type/date/category/subcategory/budget filter
│       └── ...
├── domain/
│   ├── types.ts
│   └── categories.ts  # DEFAULT_CATEGORIES constant
└── features/
    ├── budgets/
    ├── charts/          # aggregations.ts (monthly totals), breakdown.ts (category → subcategory), labels.ts
    └── importExport/
```
