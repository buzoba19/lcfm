'use strict';
const Database = require('better-sqlite3');
const bcrypt   = require('bcryptjs');
const path     = require('path');
const fs       = require('fs');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, 'lcfm.db'));

// Enable WAL for better concurrency
db.pragma('journal_mode = WAL');

// ── Schema ─────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS submissions (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    submitted_at    TEXT    NOT NULL DEFAULT (datetime('now')),
    status          TEXT    NOT NULL DEFAULT 'new',   -- new | reviewed | contacted | closed

    -- Section 1: Personal
    first_name      TEXT,
    last_name       TEXT,
    email           TEXT,
    phone           TEXT,
    age             INTEGER,
    location        TEXT,
    occupation      TEXT,
    relationship    TEXT,
    referral        TEXT,

    -- Section 2: Spirituality
    purpose_rating  INTEGER,
    clarity_rating  INTEGER,
    practices       TEXT,   -- JSON array
    spiritual_challenge TEXT,
    spiritual_goal  TEXT,

    -- Section 3: Health
    weight          TEXT,
    height          TEXT,
    body_goal       TEXT,
    health_rating   INTEGER,
    exercise_days   TEXT,
    sleep           TEXT,
    health_focus    TEXT,   -- JSON array
    medical_notes   TEXT,

    -- Section 4: Wealth
    financial_status TEXT,
    income_source    TEXT,
    wealth_rating    INTEGER,
    wealth_focus     TEXT,  -- JSON array
    financial_goal   TEXT,
    financial_vision TEXT,

    -- Section 5: Coaching
    coach_style      TEXT,
    session_format   TEXT,
    availability     TEXT,
    main_reason      TEXT,
    success_vision   TEXT,
    commitment_rating INTEGER,
    notes            TEXT   -- admin notes
  );

  CREATE TABLE IF NOT EXISTS admins (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    username     TEXT    UNIQUE NOT NULL,
    password_hash TEXT   NOT NULL,
    created_at   TEXT   NOT NULL DEFAULT (datetime('now'))
  );
`);

// ── Seed default admin if none exists ─────────────────────────
const adminCount = db.prepare('SELECT COUNT(*) as cnt FROM admins').get();
if (adminCount.cnt === 0) {
  const hash = bcrypt.hashSync('Admin@LCFM2024!', 12);
  db.prepare('INSERT INTO admins (username, password_hash) VALUES (?, ?)').run('admin', hash);
  console.log('✅  Default admin created  →  username: admin  |  password: Admin@LCFM2024!');
  console.log('⚠️   CHANGE THIS PASSWORD immediately via /admin/change-password\n');
}

module.exports = db;
