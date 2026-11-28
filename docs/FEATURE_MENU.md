# Feature menu

What Rich记账 does today, and features we could add next. Pick by number. Effort is rough:
**S** about a session, **M** a few sessions, **L** a large project.
Full details of what exists are in `docs/FEATURES.md`.

## What it does today

- **Recording:** 记一笔 for expenses and income with a calculator keypad, a category and
  subcategory, an account, a date and a note. Edit or delete any record. 余额更新 sets an account
  to its real balance. 账户转账 moves money between accounts.
- **Home:** a month calendar, records grouped by day, and month and day totals.
- **趋势图:** spending or income by month or by year: columns per month, a donut of the categories
  and the ranked list. The donut is also on 年度账单 and each budget's page.
- **Accounts (资产管理):** 资金 (bank, WeChat, Alipay…), 信用 (credit cards, 花呗…) and 储值
  (transit card, deposits, stocks…), each with the original artwork. Also a 目标资产 goal with
  progress and a page per account with its records.
- **US accounts and currencies:**
  - US banks (Chase, Bank of America, Wells Fargo…), Venmo, PayPal, Cash App, Apple Cash, US
    credit cards, Robinhood, Fidelity and more.
  - Each account keeps its own currency (¥ $ HK$ € £ C$).
  - Totals convert into a 统计货币 you choose, at the European Central Bank's daily rates (fetched
    automatically, or typed in).
  - Transfers between currencies record what actually arrived.
- **Budgets and plans (预算/计划):**
  - Monthly or one-off budgets that expenses are assigned to.
  - Savings plans that set money aside from a budget each month until a target is reached.
  - 本月结余 history, archive and drag-to-reorder.
- **Categories:** your own categories and subcategories with the original icon set; expense,
  income or both. Each category can have one of 12 colours for the charts (or 自动), and its
  subcategories use a lighter shade of it.
- **我的:** a nickname, days of record-keeping, plan and budget summaries, and a daily 记账提醒.
- **Search (搜索记录):** find records by note, category, account or amount, from 我的 or 全部账单.
- **年度账单:**
  - A year's 结余, income and spending, each against the year before.
  - The 12 months, how many records and days, the monthly average, the top month, the favourite
    category and the biggest expense.
  - The categories ranked.
- **预算提醒:** a notice when assigning or editing an expense takes its budget past 80% or over
  budget (设置 › 记账, on by default).
- **解锁保护:** Face ID, Touch ID or the passcode when opening the app and after time away; the
  app is covered in the app switcher.
- **Recurring records (周期记账):**
  - Rent, subscriptions and salary recorded automatically every week, month or year.
  - Missed ones are filled in when the app opens.
  - Pause, edit or delete a rule; what it already recorded stays.
- **Your data:** everything stays on the phone, with no account, sign-in or cloud. CSV export and
  import, plus a full backup and restore of the database.
- **Screens:** every iPhone size from the SE to the Pro Max, plus the folded iPhone Duo.

## Ideas to pick from

| # | Feature | What you'd get | Effort |
|---|---|---|---|
| 1 | ~~Search~~ | Done (搜索记录). | — |
| 2 | ~~Recurring records~~ | Done (周期记账). | — |
| 3 | ~~Face ID / passcode lock~~ | Done (设置 › 解锁保护). | — |
| 4 | ~~Overspending alerts~~ | Done (预算提醒). | — |
| 5 | Credit card due dates | Each card's statement and due day, with a reminder. | M |
| 6 | Bank statement import | Import a Chase / Bank of America / Alipay / WeChat bill export (one source at a time). | M each |
| 7 | Receipt photos | Attach a photo to a record; it's kept on the phone and in backups. | M |
| 8 | Tags | Free-form tags (#旅行, #室友) across categories, with totals. | M |
| 9 | ~~年度账单~~ | Done (我的 › 年度账单, or a year on 本月结余). | — |
| 10 | IOUs and reimbursements | Track money lent, borrowed or awaiting 报销, then settle it. | M |
| 11 | Installments (分期) | Split a purchase over months on a credit account. | M |
| 12 | English interface | Every screen in English, following the phone's language. | L |
| 13 | Dark mode | A dark version of every screen. | L |
| 14 | Home Screen widget | Today's spending and a quick-add button on the Home Screen. | L |
| 15 | Shortcuts / Apple Pay logging | Log a purchase from an iOS Shortcut, e.g. right after Apple Pay. | L |
| 16 | Several ledgers (多账本) | Separate books, e.g. personal and a trip. | L |

## Needs a decision first

These go against the current rules (offline, no backend, no cloud), so they need your OK:

- **iCloud sync or backup:** the app's data would leave the phone.
- **Shared budgets with roommates or a partner:** needs a server.
- **Automatic bank connections (Plaid and similar):** needs a server and a paid service.
