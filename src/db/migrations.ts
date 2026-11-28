export type Migration = {
  version: number;
  statements: string[];
};

export const migrations: Migration[] = [
  {
    version: 1,
    statements: [
      `
      PRAGMA foreign_keys = ON;
      `,
      `
      CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      `,
      `
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        type TEXT NOT NULL,
        created_at TEXT,
        updated_at TEXT,
        CHECK (type IN ('cash','bank','credit','stored_value','investment'))
      );
      `,
      `
      CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        created_at TEXT,
        updated_at TEXT
      );
      `,
      `
      CREATE TABLE IF NOT EXISTS subcategories (
        id TEXT PRIMARY KEY,
        category_id TEXT NOT NULL,
        name TEXT NOT NULL,
        created_at TEXT,
        updated_at TEXT,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
        UNIQUE (category_id, name)
      );
      `,
      `
      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        amount_cents INTEGER NOT NULL,
        date TEXT NOT NULL,
        account_id TEXT NOT NULL,
        category_id TEXT,
        subcategory_id TEXT,
        note TEXT,
        created_at TEXT,
        updated_at TEXT,
        FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE RESTRICT,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
        FOREIGN KEY (subcategory_id) REFERENCES subcategories(id) ON DELETE RESTRICT,
        CHECK (type IN ('expense','income','balance_adjustment')),
        CHECK (note IS NULL OR length(note) <= 100),
        CHECK (
          (type IN ('expense','income') AND category_id IS NOT NULL)
          OR
          (type = 'balance_adjustment' AND category_id IS NULL AND subcategory_id IS NULL)
        )
      );
      `,
      `
      CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
      `,
      `
      CREATE INDEX IF NOT EXISTS idx_transactions_account_id ON transactions(account_id);
      `,
      `
      CREATE INDEX IF NOT EXISTS idx_transactions_category_id ON transactions(category_id);
      `,
      `
      CREATE TRIGGER IF NOT EXISTS trg_transactions_subcategory_scope_insert
      BEFORE INSERT ON transactions
      WHEN NEW.subcategory_id IS NOT NULL
      BEGIN
        SELECT CASE
          WHEN (
            SELECT category_id FROM subcategories WHERE id = NEW.subcategory_id
          ) != NEW.category_id
          THEN RAISE(ABORT, 'subcategory_not_in_category')
        END;
      END;
      `,
      `
      CREATE TRIGGER IF NOT EXISTS trg_transactions_subcategory_scope_update
      BEFORE UPDATE OF subcategory_id, category_id ON transactions
      WHEN NEW.subcategory_id IS NOT NULL
      BEGIN
        SELECT CASE
          WHEN (
            SELECT category_id FROM subcategories WHERE id = NEW.subcategory_id
          ) != NEW.category_id
          THEN RAISE(ABORT, 'subcategory_not_in_category')
        END;
      END;
      `,
    ],
  },
  {
    version: 2,
    statements: [
      `DROP TABLE IF EXISTS asset_goals;`,
    ],
  },
  {
    version: 3,
    statements: [
      // Custom categories can store a chosen icon id (see components/CategoryIcon).
      `ALTER TABLE categories ADD COLUMN icon TEXT;`,
    ],
  },
  {
    version: 4,
    statements: [
      `
      CREATE TABLE IF NOT EXISTS budgets (
        id TEXT PRIMARY KEY,
        period TEXT NOT NULL UNIQUE,
        total_cents INTEGER,
        created_at TEXT,
        updated_at TEXT,
        CHECK (total_cents IS NULL OR total_cents >= 0)
      );
      `,
      `
      CREATE TABLE IF NOT EXISTS budget_categories (
        id TEXT PRIMARY KEY,
        budget_id TEXT NOT NULL,
        category_id TEXT NOT NULL,
        limit_cents INTEGER NOT NULL,
        created_at TEXT,
        updated_at TEXT,
        FOREIGN KEY (budget_id) REFERENCES budgets(id) ON DELETE CASCADE,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE,
        CHECK (limit_cents > 0),
        UNIQUE (budget_id, category_id)
      );
      `,
      `CREATE INDEX IF NOT EXISTS idx_budget_categories_budget_id ON budget_categories(budget_id);`,
      `CREATE INDEX IF NOT EXISTS idx_budget_categories_category_id ON budget_categories(category_id);`,
    ],
  },
  {
    version: 5,
    statements: [
      `ALTER TABLE categories ADD COLUMN kind TEXT NOT NULL DEFAULT 'both' CHECK (kind IN ('expense','income','both'));`,
      `
      UPDATE categories
      SET kind = 'income'
      WHERE name IN ('工资','兼职','理财','奖金','报销','退款','收红包','其他收入');
      `,
      `
      UPDATE categories
      SET kind = 'expense'
      WHERE name IN (
        '餐饮','衣服','交通','网费话费','学习','日用','住房','医疗','发红包','汽车/加油',
        '娱乐','请客送礼','电器数码','运动','理发','付费会员','还钱','工作','购物','旅行',
        '人情/借钱','买菜'
      );
      `,
    ],
  },
  {
    version: 6,
    statements: [
      `
      CREATE TABLE IF NOT EXISTS budget_subcategories (
        id TEXT PRIMARY KEY,
        budget_id TEXT NOT NULL,
        subcategory_id TEXT NOT NULL,
        limit_cents INTEGER NOT NULL,
        created_at TEXT,
        updated_at TEXT,
        FOREIGN KEY (budget_id) REFERENCES budgets(id) ON DELETE CASCADE,
        FOREIGN KEY (subcategory_id) REFERENCES subcategories(id) ON DELETE CASCADE,
        CHECK (limit_cents > 0),
        UNIQUE (budget_id, subcategory_id)
      );
      `,
      `CREATE INDEX IF NOT EXISTS idx_budget_subcategories_budget_id ON budget_subcategories(budget_id);`,
      `CREATE INDEX IF NOT EXISTS idx_budget_subcategories_subcategory_id ON budget_subcategories(subcategory_id);`,
    ],
  },
  {
    version: 7,
    statements: [
      `UPDATE categories SET icon = 'briefcaseyen' WHERE name = '奖金' AND (icon IS NULL OR icon IN ('trophyyen', 'envmoney'));`,
      `UPDATE categories SET icon = 'ticketyen' WHERE name = '报销' AND (icon IS NULL OR icon = 'clipplus');`,
      `UPDATE categories SET icon = 'redpacket' WHERE name = '收红包' AND (icon IS NULL OR icon = 'envmoney');`,
      `UPDATE categories SET icon = 'piggy' WHERE name = '其他收入' AND (icon IS NULL OR icon = 'grid');`,
    ],
  },
  {
    // Original Rich budget/plan model (see docs/TECHNICAL.md "Budget envelopes and savings plans").
    // The v4/v6 category-limit tables are left in place until the budget UI stops using them.
    version: 8,
    statements: [
      `
      CREATE TABLE IF NOT EXISTS budget_envelopes (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        name TEXT NOT NULL,
        icon TEXT NOT NULL,
        description TEXT,
        start_period TEXT NOT NULL,
        first_period_amount_cents INTEGER,
        is_archived INTEGER NOT NULL DEFAULT 0,
        sort_index INTEGER NOT NULL DEFAULT 0,
        created_at TEXT,
        updated_at TEXT,
        CHECK (kind IN ('monthly','special')),
        CHECK (length(trim(name)) > 0),
        CHECK (description IS NULL OR length(description) <= 100),
        CHECK (start_period GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]'),
        CHECK (
          first_period_amount_cents IS NULL
          OR (kind = 'monthly' AND first_period_amount_cents >= 0)
        ),
        CHECK (is_archived IN (0,1))
      );
      `,
      `
      CREATE TABLE IF NOT EXISTS budget_envelope_amounts (
        id TEXT PRIMARY KEY,
        envelope_id TEXT NOT NULL,
        effective_period TEXT NOT NULL,
        amount_cents INTEGER NOT NULL,
        created_at TEXT,
        updated_at TEXT,
        FOREIGN KEY (envelope_id) REFERENCES budget_envelopes(id) ON DELETE CASCADE,
        CHECK (amount_cents >= 0),
        CHECK (effective_period GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]'),
        UNIQUE (envelope_id, effective_period)
      );
      `,
      `
      CREATE TABLE IF NOT EXISTS savings_plans (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        icon TEXT NOT NULL,
        description TEXT,
        source_envelope_id TEXT NOT NULL,
        target_cents INTEGER NOT NULL,
        monthly_cents INTEGER NOT NULL,
        start_period TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        ended_period TEXT,
        is_archived INTEGER NOT NULL DEFAULT 0,
        sort_index INTEGER NOT NULL DEFAULT 0,
        created_at TEXT,
        updated_at TEXT,
        FOREIGN KEY (source_envelope_id) REFERENCES budget_envelopes(id) ON DELETE RESTRICT,
        CHECK (length(trim(name)) > 0),
        CHECK (description IS NULL OR length(description) <= 100),
        CHECK (target_cents > 0),
        CHECK (monthly_cents > 0 AND monthly_cents <= target_cents),
        CHECK (start_period GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]'),
        CHECK (status IN ('active','completed','cancelled')),
        CHECK (
          (status = 'active' AND ended_period IS NULL)
          OR (status != 'active' AND ended_period IS NOT NULL)
        ),
        CHECK (is_archived IN (0,1))
      );
      `,
      `
      CREATE TRIGGER IF NOT EXISTS trg_savings_plans_monthly_source_insert
      BEFORE INSERT ON savings_plans
      BEGIN
        SELECT CASE
          WHEN (SELECT kind FROM budget_envelopes WHERE id = NEW.source_envelope_id) != 'monthly'
          THEN RAISE(ABORT, 'plan_source_must_be_monthly_budget')
        END;
      END;
      `,
      `
      CREATE TRIGGER IF NOT EXISTS trg_savings_plans_monthly_source_update
      BEFORE UPDATE OF source_envelope_id ON savings_plans
      BEGIN
        SELECT CASE
          WHEN (SELECT kind FROM budget_envelopes WHERE id = NEW.source_envelope_id) != 'monthly'
          THEN RAISE(ABORT, 'plan_source_must_be_monthly_budget')
        END;
      END;
      `,
      `
      CREATE TRIGGER IF NOT EXISTS trg_budget_envelopes_kind_locked
      BEFORE UPDATE OF kind ON budget_envelopes
      WHEN NEW.kind != OLD.kind
      BEGIN
        SELECT RAISE(ABORT, 'budget_kind_is_immutable');
      END;
      `,
      `
      ALTER TABLE transactions
      ADD COLUMN budget_envelope_id TEXT REFERENCES budget_envelopes(id) ON DELETE SET NULL;
      `,
      `
      CREATE TRIGGER IF NOT EXISTS trg_transactions_budget_expense_insert
      BEFORE INSERT ON transactions
      WHEN NEW.budget_envelope_id IS NOT NULL AND NEW.type != 'expense'
      BEGIN
        SELECT RAISE(ABORT, 'budget_assignment_requires_expense');
      END;
      `,
      `
      CREATE TRIGGER IF NOT EXISTS trg_transactions_budget_expense_update
      BEFORE UPDATE OF type, budget_envelope_id ON transactions
      WHEN NEW.budget_envelope_id IS NOT NULL AND NEW.type != 'expense'
      BEGIN
        SELECT RAISE(ABORT, 'budget_assignment_requires_expense');
      END;
      `,
      `CREATE INDEX IF NOT EXISTS idx_transactions_budget_envelope_id ON transactions(budget_envelope_id);`,
      `CREATE INDEX IF NOT EXISTS idx_budget_envelope_amounts_envelope ON budget_envelope_amounts(envelope_id, effective_period);`,
      `CREATE INDEX IF NOT EXISTS idx_savings_plans_source ON savings_plans(source_envelope_id);`,
    ],
  },
  {
    // The v4/v6 category-limit budget model was replaced by budget envelopes (v8) and is unused.
    version: 9,
    statements: [
      `DROP TABLE IF EXISTS budget_subcategories;`,
      `DROP TABLE IF EXISTS budget_categories;`,
      `DROP TABLE IF EXISTS budgets;`,
    ],
  },
  {
    // Original Rich subcategories carry their own icon (RecordCategory.plist subItems[].iconName).
    // NULL keeps the existing name-derived icon.
    version: 10,
    statements: [`ALTER TABLE subcategories ADD COLUMN icon TEXT;`],
  },
  {
    // A transfer is two balance adjustments (out of one account, into another) sharing a
    // transfer_group_id, so it can be edited or deleted as one. Earlier transfers are linked when
    // the pair is unambiguous: opposite amounts on the same day and note, different accounts,
    // written within two seconds, and neither row matching anything else.
    version: 11,
    statements: [
      `ALTER TABLE transactions ADD COLUMN transfer_group_id TEXT;`,
      `CREATE INDEX IF NOT EXISTS idx_transactions_transfer_group ON transactions(transfer_group_id);`,
      `
      CREATE TRIGGER IF NOT EXISTS trg_transactions_transfer_type_insert
      BEFORE INSERT ON transactions
      WHEN NEW.transfer_group_id IS NOT NULL AND NEW.type != 'balance_adjustment'
      BEGIN
        SELECT RAISE(ABORT, 'transfer_must_be_balance_adjustment');
      END;
      `,
      `
      CREATE TRIGGER IF NOT EXISTS trg_transactions_transfer_type_update
      BEFORE UPDATE OF type, transfer_group_id ON transactions
      WHEN NEW.transfer_group_id IS NOT NULL AND NEW.type != 'balance_adjustment'
      BEGIN
        SELECT RAISE(ABORT, 'transfer_must_be_balance_adjustment');
      END;
      `,
      `
      CREATE TEMP TABLE transfer_pairs AS
      SELECT o.id AS out_id, i.id AS in_id
      FROM transactions o
      JOIN transactions i
        ON i.type = 'balance_adjustment'
       AND i.amount_cents = -o.amount_cents
       AND i.date = o.date
       AND i.account_id != o.account_id
       AND i.note IS o.note
       AND i.created_at IS NOT NULL
       AND abs(julianday(i.created_at) - julianday(o.created_at)) * 86400.0 <= 2
      WHERE o.type = 'balance_adjustment'
        AND o.amount_cents < 0
        AND o.created_at IS NOT NULL;
      `,
      `
      DELETE FROM transfer_pairs
      WHERE out_id IN (SELECT out_id FROM transfer_pairs GROUP BY out_id HAVING COUNT(*) > 1)
         OR in_id IN (SELECT in_id FROM transfer_pairs GROUP BY in_id HAVING COUNT(*) > 1);
      `,
      `
      UPDATE transactions
      SET transfer_group_id = 'xfer_' || (SELECT out_id FROM transfer_pairs WHERE out_id = transactions.id)
      WHERE id IN (SELECT out_id FROM transfer_pairs);
      `,
      `
      UPDATE transactions
      SET transfer_group_id = 'xfer_' || (SELECT out_id FROM transfer_pairs WHERE in_id = transactions.id)
      WHERE id IN (SELECT in_id FROM transfer_pairs);
      `,
      `DROP TABLE transfer_pairs;`,
    ],
  },
  {
    // The original account kind (微信, 支付宝, 招商银行, 花呗 …): which artwork to draw. Accounts made
    // before this keep NULL and are drawn by their type.
    version: 12,
    statements: [`ALTER TABLE accounts ADD COLUMN icon TEXT;`],
  },
  {
    // Currencies. Each account (and each budget, whose plans follow it) keeps amounts in its own
    // currency; earlier rows are 人民币. `currency_rates` holds 人民币 millionths per unit, typed in by
    // the person (defaults are rough rates). `transactions_converted` adds every record's amount in
    // 人民币 cents (`base_cents`, REAL) and in the chosen 统计货币 (`display_cents`, app_meta
    // display_currency), plus its account's rate (`rate_micros`), for totals across accounts.
    // Totals round each record (src/db/repo/currency.ts sumCents), as the UI's convertCents does.
    version: 13,
    statements: [
      `ALTER TABLE accounts ADD COLUMN currency TEXT NOT NULL DEFAULT 'CNY' CHECK (length(currency) = 3);`,
      `ALTER TABLE budget_envelopes ADD COLUMN currency TEXT NOT NULL DEFAULT 'CNY' CHECK (length(currency) = 3);`,
      `
      CREATE TABLE IF NOT EXISTS currency_rates (
        code TEXT PRIMARY KEY CHECK (length(code) = 3),
        cny_micros INTEGER NOT NULL CHECK (cny_micros > 0),
        updated_at TEXT
      );
      `,
      `
      INSERT OR IGNORE INTO currency_rates (code, cny_micros) VALUES
        ('CNY', 1000000), ('USD', 7100000), ('HKD', 910000),
        ('EUR', 8300000), ('GBP', 9500000), ('CAD', 5100000);
      `,
      `
      CREATE VIEW IF NOT EXISTS transactions_converted AS
      SELECT t.*,
        a.currency AS currency,
        COALESCE(ra.cny_micros, 1000000) AS rate_micros,
        t.amount_cents * COALESCE(ra.cny_micros, 1000000) / 1000000.0 AS base_cents,
        t.amount_cents * COALESCE(ra.cny_micros, 1000000) * 1.0 / COALESCE(
          (SELECT rd.cny_micros FROM currency_rates rd
           WHERE rd.code = COALESCE((SELECT value FROM app_meta WHERE key = 'display_currency'), 'CNY')),
          1000000) AS display_cents
      FROM transactions t
      JOIN accounts a ON a.id = t.account_id
      LEFT JOIN currency_rates ra ON ra.code = a.currency;
      `,
    ],
  },
  {
    // 周期记账: a rule makes the same expense or income every week, month or year from its start
    // date (src/features/recurring/schedule.ts). `next_index` is the next occurrence to make. Each
    // record it made keeps `recurring_rule_id`; the unique index keeps one record per rule and date,
    // so a rerun never doubles one. Deleting a rule keeps its records.
    version: 14,
    statements: [
      `
      CREATE TABLE IF NOT EXISTS recurring_rules (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
        amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
        account_id TEXT NOT NULL,
        category_id TEXT NOT NULL,
        subcategory_id TEXT,
        note TEXT CHECK (note IS NULL OR length(note) <= 100),
        frequency TEXT NOT NULL CHECK (frequency IN ('weekly', 'monthly', 'yearly')),
        start_date TEXT NOT NULL,
        next_index INTEGER NOT NULL DEFAULT 0 CHECK (next_index >= 0),
        is_paused INTEGER NOT NULL DEFAULT 0 CHECK (is_paused IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE RESTRICT,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
        FOREIGN KEY (subcategory_id) REFERENCES subcategories(id) ON DELETE RESTRICT
      );
      `,
      `ALTER TABLE transactions ADD COLUMN recurring_rule_id TEXT REFERENCES recurring_rules(id) ON DELETE SET NULL;`,
      `
      CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_recurring_date
      ON transactions(recurring_rule_id, date) WHERE recurring_rule_id IS NOT NULL;
      `,
    ],
  },
  {
    // A colour the owner picked for a category (a key from src/domain/categoryColors.ts), or NULL for
    // 自动. Charts colour 自动 categories themselves, so nothing is backfilled.
    version: 15,
    statements: [
      `ALTER TABLE categories ADD COLUMN color TEXT CHECK (color IS NULL OR length(color) BETWEEN 1 AND 24);`,
    ],
  },
];
