import type { Migration } from '../migrator.js';

// Keep provider-rejected requests visible in AI logs without counting them as successful token usage.
export const migration_134: Migration = {
  id: '134_ai_log_failures',
  up(db) {
    const cols = db.prepare('PRAGMA table_info(ai_logs)').all() as Array<{ name: string }>;
    const has = (name: string) => cols.some((c) => c.name === name);
    if (!has('status')) db.exec(`ALTER TABLE ai_logs ADD COLUMN status TEXT NOT NULL DEFAULT 'success'`);
    if (!has('http_status')) db.exec(`ALTER TABLE ai_logs ADD COLUMN http_status INTEGER`);
    if (!has('error_body')) db.exec(`ALTER TABLE ai_logs ADD COLUMN error_body TEXT`);
  },
};
