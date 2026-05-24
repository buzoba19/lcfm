'use strict';
const express      = require('express');
const session      = require('express-session');
const SQLiteStore  = require('connect-sqlite3')(session);
const path         = require('path');
const db           = require('./db');

const intakeRouter = require('./routes/intake');
const adminRouter  = require('./routes/admin');
const authRouter   = require('./routes/auth');

const app = express();

// ── View engine ──────────────────────────────────────────────
app.set('view engine', 'html');
app.engine('html', require('fs').readFileSync.bind(null)); // serve raw HTML views

// ── Body parsing ─────────────────────────────────────────────
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// ── Static files ─────────────────────────────────────────────
app.use(express.static(path.join(__dirname, 'public')));

// ── Sessions (stored in SQLite) ───────────────────────────────
app.use(session({
  store: new SQLiteStore({ db: 'sessions.db', dir: path.join(__dirname, 'data') }),
  secret: process.env.SESSION_SECRET || 'lcfm-super-secret-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 1000 * 60 * 60 * 8, // 8 hours
    httpOnly: true,
    sameSite: 'lax'
  }
}));

// ── Routes ────────────────────────────────────────────────────
app.use('/',       intakeRouter);
app.use('/auth',   authRouter);
app.use('/admin',  adminRouter);

// ── 404 ───────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).send(`
    <html><body style="background:#090909;color:#f5f5f5;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;flex-direction:column;gap:16px">
      <h1 style="color:#00b4ff;font-size:64px;margin:0">404</h1>
      <p>Page not found.</p>
      <a href="/" style="color:#00b4ff">Return home</a>
    </body></html>
  `);
});

// ── Start ─────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n✅  LCFM server running → http://localhost:${PORT}`);
  console.log(`   Admin panel         → http://localhost:${PORT}/admin\n`);
});
