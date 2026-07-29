/**
 * Schema migration framework.
 *
 * Each migration transforms the raw key/value map from one schema version to
 * the next. Migrations must preserve user data. Version 1 is the initial
 * schema, so no upgrade steps exist yet; the framework is in place for future
 * versions.
 */
import { CURRENT_SCHEMA_VERSION } from '../../domain/schemas';

export type RawStore = Record<string, unknown>;

export interface Migration {
  /** Upgrades data from `from` to `from + 1`. */
  from: number;
  migrate: (store: RawStore) => RawStore;
}

/** Ordered list of migrations. Add new entries as the schema evolves. */
export const migrations: Migration[] = [
  // Example for the future:
  // { from: 1, migrate: (store) => ({ ...store }) },
];

/**
 * Apply all migrations needed to bring `store` from `fromVersion` up to the
 * current schema version. Returns the migrated store and the resulting version.
 */
export function runMigrations(
  store: RawStore,
  fromVersion: number,
): { store: RawStore; version: number } {
  let current = store;
  let version = fromVersion;
  while (version < CURRENT_SCHEMA_VERSION) {
    const migration = migrations.find((m) => m.from === version);
    if (!migration) {
      // No migration path: jump to current version, leaving data intact.
      version = CURRENT_SCHEMA_VERSION;
      break;
    }
    current = migration.migrate(current);
    version += 1;
  }
  return { store: current, version };
}
