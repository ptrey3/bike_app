// Keep the restore preview and the database uniqueness key in agreement.
// SQLite's built-in lower() only folds ASCII.
export const garageKey = name => name.trim().replace(/\s+/gu,' ').normalize('NFC').toLowerCase();
