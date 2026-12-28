CREATE TABLE rides (
  owner TEXT NOT NULL,
  id TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  title TEXT NOT NULL,
  start TEXT,
  distance REAL NOT NULL,
  elapsed REAL,
  moving REAL,
  gain REAL,
  source TEXT NOT NULL,
  hr REAL,
  power REAL,
  cadence REAL,
  temp REAL,
  pointCount INTEGER NOT NULL,
  timed INTEGER NOT NULL,
  preview TEXT NOT NULL,
  setup TEXT NOT NULL,
  points TEXT NOT NULL,
  created INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY(owner,id),
  UNIQUE(owner,fingerprint)
);
--> statement-breakpoint
CREATE INDEX rides_by_start ON rides (owner,start DESC,created DESC);
--> statement-breakpoint
CREATE TABLE bikes (
  owner TEXT NOT NULL,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  setup TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY(owner,id)
);
