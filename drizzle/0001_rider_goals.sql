CREATE TABLE rider_goals (
  owner TEXT NOT NULL PRIMARY KEY,
  seconds INTEGER NOT NULL CHECK (typeof(seconds) = 'integer' AND seconds BETWEEN 600 AND 86400)
);
