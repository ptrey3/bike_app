-- Explicit suggestions only. There is no join or foreign key to a ride.
CREATE TABLE course_requests (
  id TEXT NOT NULL PRIMARY KEY,
  owner TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 100),
  area TEXT NOT NULL CHECK (length(area) BETWEEN 1 AND 100),
  note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 400),
  created INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','reviewing','planned','built')),
  UNIQUE(owner,fingerprint)
);
