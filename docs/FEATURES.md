# RICH Feature Inventory

Current implementation surface as of August 12, 2026. `Implemented` means the flow uses persisted or
derived real data; final on-device pixel review is tracked separately.

## Implemented user features

### Home and navigation

- Safe-area-aware 首页 + center add + 预算/计划 navigation.
- Monthly calendar, record-day bands, today/selection states, and day filtering.
- Transactions grouped by date with daily and monthly expense/income totals.
- Category → subcategory paths and guided empty-state entry actions.

### Capture, detail, and editing

- Create expense or income with amount, date, account, typed category, optional subcategory, and
  note.
- Custom calculator keypad with decimal entry, backspace, addition, and subtraction.
- Inline subcategory selection and creation from the composer.
- Detail view with date, account, category path, amount, note, and 所属预算 assignment.
- Polished edit UI for type, signed adjustment amount, date, category path, account, note, save,
  delete, and budget linkage.
- Balance adjustments change an account to a chosen target balance.

### Categories and starter taxonomy

- Category kinds: `expense`, `income`, and `both`; incompatible categories are filtered from entry
  and budget flows.
- Create, rename, type, icon-select, and guarded-delete main categories.
- Create, rename, and guarded-delete parent-scoped subcategories.
- Persisted two-tone custom icon catalog across entry, home, categories, budgets, and detail.
- Clean first run with one local cash account and student-friendly starter categories/subcategories;
  no fake transactions or balances.
- One-time starter marker prevents intentionally deleted defaults from returning every launch.

### Accounts and atomic transfers

- Cash, bank, credit, stored-value, and investment accounts.
- Derived balances, target-asset progress, create/edit, and guarded deletion.
- Transfers support source/destination, date, optional note, and keypad arithmetic.
- Both transfer rows commit in one SQLite transaction and roll back together; they remain outside
  income/expense totals. They share a transfer group, so opening either side shows one 账户转账
  (from → to) that edits or deletes both sides together.

### Budgets (original Rich model) and analytics

- Named budgets with an emoji, name, and description: 月度预算 (resets monthly, amount history
  keeps past months unchanged) or 专项预算 (one total across all time).
- Expenses are assigned to a budget from the transaction detail row 所属预算/计划; spend is derived
  from assigned expenses.
- 计划清单 savings plans freeze a fixed amount from a monthly budget each month until the target is
  reached; progress, completion, and early ending.
- Progress, remaining or overspent state, and threshold colors per budget; 结余 for the month.
- Original budget and plan example pages.
- Archive/restore budgets and ended plans; manual budget order.
- 趋势图: 月/年 switch (header) and 支出/收入 pills. 月: six-month columns with a hover/press-and-drag readout. 年: the year's twelve months (tap one to open that month) and a link to its 年度账单. Both show a 构成 donut (top five categories plus 其余 N 类; tap or hover a slice or legend row for its amount) and the ranked categories that unfold into subcategories, each leading to its records. The same donut is on 年度账单 and 预算明细.
- Budget detail: remaining/progress for a month (or all time for special budgets), the assigned expenses by category and subcategory, and their records.

### Data ownership and recovery

- Local SQLite storage with no app account, backend, analytics, ads, or automatic sync.
- CSV v2 export with account/category/subcategory fields.
- Legacy Chinese CSV v1 export/import into a selected account.
- Lossless database backup and destructive-confirmation restore.
- Native document picker/share sheet plus in-app About and Privacy screens.

## Persisted data model

| Entity | Important fields and behavior |
| --- | --- |
| `accounts` | Unique name and account type |
| `categories` | Unique name, optional icon, `expense \| income \| both` kind, optional picked `color` (v15; null = 自动) |
| `subcategories` | Parent-scoped unique name and guarded deletion |
| `transactions` | Expense, income, or balance adjustment; integer cents; ISO date; account/category links |
| `budget_envelopes` | Monthly/special budget, emoji, name, description, archive/order |
| `budget_envelope_amounts` | Amount history per budget (effective month) |
| `savings_plans` | Target, monthly freeze from a monthly budget, status |
| `app_meta` | Last-used account, target asset, and starter-taxonomy marker |

Foreign keys protect referenced rows, and triggers prevent assigning a transaction's subcategory to
the wrong parent category.

## Route inventory

| Route | Screen |
| --- | --- |
| `/(tabs)/index` | 首页 |
| `/(tabs)/charts` | 预算/计划 |
| `/transaction/new` | 记一笔; with `?editId=` it reopens an expense or income filled in (编辑) |
| `/transaction/[id]` | Transaction detail |
| `/transaction/edit/[id]` | Balance-update editor (expenses and income edit in 记一笔) |
| `/transaction/adjust` | 调整余额 |
| `/transaction/transfer` | 账户转账 |
| `/accounts` | 资产管理 |
| `/accounts/[id]` | 更新账户余额: one account's balance, 更新余额, its records, 更多 (rename/type/delete) |
| `/accounts/add` | 添加资金/信用/储值账户 (`?group=`): kind list, bank list for 银行卡 |
| `/accounts/balance` | New account's balance or amount owed (step 2) |
| `/accounts/goal` | 设置目标资产 |
| `/categories` | Typed category/subcategory management |
| `/categories/add` | Category/icon creator |
| `/budget/envelope` | Create/edit budget |
| `/budget/detail` | One budget: breakdown and records |
| `/records` | Filtered record list (chart rows, budgets) |
| `/budget/help` | Budget/plan examples |
| `/budget/plans` | 计划清单 |
| `/budget/plan` | Create plan / plan detail |
| `/budget/archived` | 已归档 budgets and plans |
| `/budget/balance` | 本月结余: this month, 累计结余, every month by year |
| `/budget/create`, `/budget/create-name`, `/budget/create-amount` | The three-step budget wizard |
| `/trends` | 趋势图 |
| `/import-export` | 数据管理 |
| `/about`, `/privacy` | Product and privacy information |
| `/more` | 我的, reached from Home's avatar (profile card, 计划/预算 rows, 常用功能) |
| `/settings` | 设置 (the gear on 我的): record, account and category managers, import/export, about |
| `/reminder` | 设置记账提醒: one daily local notification |
| `/currency`, `/currency-rate` | 货币与汇率: the 统计货币, and exchange rates fetched daily (ECB via Frankfurter) or typed in |
| `/search` | 搜索记录: notes, categories, accounts and amounts (from 我的 and 全部账单) |
| `/recurring`, `/recurring-edit` | 周期记账: rules that record the same expense or income every week, month or year |
| `/security` | 安全 › 解锁保护: Face ID / Touch ID / passcode on opening and after time away |
| `/annual` | 年度账单 (`?year=`): a year's 结余, income and spending vs the year before, months, highlights, ranking |

`/(tabs)/transactions` is intentionally hidden from the two-tab bar but is reachable through
**我的 → 设置 → 全部账单**. It provides the complete dated ledger and links into transaction details.

## Current limitations

- No automatic cloud sync, receipt attachments, or sign-in. The only network request is the daily
  exchange-rate fetch (public rates, no personal data; can be turned off).
- The native SQLite app targets iOS/Android; `mockups.html` is the browser preview.
- Automated logic/build checks pass, but final visual acceptance still requires an on-device route
  walkthrough and screenshots at target iPhone sizes.

See [Competitive Research 2026](COMPETITIVE_RESEARCH_2026.md) for the evidence behind future product
priorities and [Apple Release 2026](APPLE_RELEASE_2026.md) for release preparation.
