-- Incomplete recordings can have geometry but no elapsed time.
ALTER TABLE rides ADD COLUMN recorded INTEGER NOT NULL DEFAULT 0 CHECK (recorded IN (0, 1));
--> statement-breakpoint
-- Leave existing names untouched, including any duplicates. The application
-- checks legacy rows in JS and sets the Unicode key when a setup is edited.
ALTER TABLE bikes ADD COLUMN nameKey TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX bikes_owner_name ON bikes (owner, nameKey);
