'use strict';
const express = require('express');
const bcrypt  = require('bcryptjs');
const db      = require('../db');
const router  = express.Router();

// ── Login page ────────────────────────────────────────────────
router.get('/login', (req, res) => {
  const next = req.query.next || '/admin';
  const err  = req.query.err  || '';
  res.send(loginPage(next, err));
});

// ── Login POST ────────────────────────────────────────────────
router.post('/login', (req, res) => {
  const { username, password } = req.body;
  const next = req.body.next || '/admin';

  if (!username || !password) {
    return res.redirect('/auth/login?err=missing&next=' + encodeURIComponent(next));
  }

  const admin = db.prepare('SELECT * FROM admins WHERE username = ?').get(username.trim());
  if (!admin || !bcrypt.compareSync(password, admin.password_hash)) {
    return res.redirect('/auth/login?err=invalid&next=' + encodeURIComponent(next));
  }

  req.session.regenerate((err) => {
    if (err) return res.redirect('/auth/login?err=session');
    req.session.adminId  = admin.id;
    req.session.username = admin.username;
    res.redirect(next);
  });
});

// ── Logout ────────────────────────────────────────────────────
router.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/auth/login'));
});

// ── Change password page ──────────────────────────────────────
router.get('/change-password', (req, res) => {
  if (!req.session.adminId) return res.redirect('/auth/login');
  res.send(changePassPage(''));
});

router.post('/change-password', (req, res) => {
  if (!req.session.adminId) return res.redirect('/auth/login');
  const { currentPassword, newPassword, confirmPassword } = req.body;
  const admin = db.prepare('SELECT * FROM admins WHERE id = ?').get(req.session.adminId);

  if (!bcrypt.compareSync(currentPassword, admin.password_hash)) {
    return res.send(changePassPage('Current password is incorrect.'));
  }
  if (newPassword.length < 8) {
    return res.send(changePassPage('New password must be at least 8 characters.'));
  }
  if (newPassword !== confirmPassword) {
    return res.send(changePassPage('Passwords do not match.'));
  }

  const hash = bcrypt.hashSync(newPassword, 12);
  db.prepare('UPDATE admins SET password_hash = ? WHERE id = ?').run(hash, req.session.adminId);
  res.redirect('/admin?msg=password-changed');
});

module.exports = router;

// ────────────────────────────────────────────────────────────────
// HTML Templates
// ────────────────────────────────────────────────────────────────
function loginPage(next, err) {
  const msg = err === 'invalid' ? 'Invalid username or password.'
            : err === 'missing' ? 'Please enter both fields.'
            : err === 'session' ? 'Session error. Please try again.'
            : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Admin Login — LCFM</title>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Rajdhani:wght@400;500;600&family=Lato:wght@300;400&display=swap" rel="stylesheet"/>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  :root{--black:#090909;--panel:#141414;--border:#232323;--blue:#00b4ff;--white:#f5f5f5;--muted:#777}
  body{background:var(--black);color:var(--white);font-family:'Lato',sans-serif;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}
  body::before{content:'';position:fixed;inset:0;background-image:linear-gradient(rgba(0,180,255,.03)1px,transparent 1px),linear-gradient(90deg,rgba(0,180,255,.03)1px,transparent 1px);background-size:60px 60px;pointer-events:none}
  .box{position:relative;z-index:1;background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:52px 48px;width:100%;max-width:420px}
  .logo-tag{font-family:'Rajdhani',sans-serif;font-size:10px;letter-spacing:5px;color:var(--blue);margin-bottom:6px}
  .logo{font-family:'Cormorant Garamond',serif;font-size:26px;font-weight:700;letter-spacing:2px;margin-bottom:4px}
  .sub{font-family:'Rajdhani',sans-serif;font-size:10px;letter-spacing:4px;color:var(--muted);margin-bottom:40px}
  .divider{height:1px;background:var(--border);margin-bottom:32px;position:relative}
  .divider::after{content:'ADMIN';position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);background:var(--panel);padding:0 12px;font-family:'Rajdhani',sans-serif;font-size:10px;letter-spacing:4px;color:var(--muted)}
  label{display:block;font-family:'Rajdhani',sans-serif;font-size:10px;letter-spacing:3px;color:var(--muted);margin-bottom:8px}
  input{width:100%;background:#0e0e0e;border:1px solid var(--border);border-radius:4px;color:var(--white);font-family:'Lato',sans-serif;font-size:14px;font-weight:300;padding:14px 16px;margin-bottom:20px;outline:none;transition:border-color .2s}
  input:focus{border-color:var(--blue)}
  .btn{width:100%;background:var(--blue);color:#000;border:none;border-radius:4px;font-family:'Rajdhani',sans-serif;font-size:13px;font-weight:700;letter-spacing:3px;padding:16px;cursor:pointer;transition:all .2s;margin-top:4px}
  .btn:hover{background:#33c5ff;box-shadow:0 0 20px rgba(0,180,255,.3)}
  .err{background:rgba(255,77,109,.08);border:1px solid rgba(255,77,109,.3);border-radius:4px;color:#ff4d6d;font-size:13px;padding:12px 16px;margin-bottom:20px}
</style>
</head>
<body>
<div class="box">
  <div class="logo-tag">WELLNESS COACHING</div>
  <div class="logo">LIFE CHOICES</div>
  <div class="sub">FOR MEN &nbsp;·&nbsp; BY MEN</div>
  <div class="divider"></div>
  ${msg ? `<div class="err">${msg}</div>` : ''}
  <form method="POST" action="/auth/login">
    <input type="hidden" name="next" value="${next}"/>
    <label>USERNAME</label>
    <input type="text" name="username" autocomplete="username" required autofocus/>
    <label>PASSWORD</label>
    <input type="password" name="password" autocomplete="current-password" required/>
    <button class="btn" type="submit">SIGN IN &rarr;</button>
  </form>
</div>
</body></html>`;
}

function changePassPage(err) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Change Password — LCFM Admin</title>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Rajdhani:wght@400;500;600&family=Lato:wght@300;400&display=swap" rel="stylesheet"/>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  :root{--black:#090909;--panel:#141414;--border:#232323;--blue:#00b4ff;--white:#f5f5f5;--muted:#777}
  body{background:var(--black);color:var(--white);font-family:'Lato',sans-serif;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}
  .box{background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:52px 48px;width:100%;max-width:420px}
  h2{font-family:'Cormorant Garamond',serif;font-size:28px;font-weight:700;margin-bottom:8px}
  .sub{font-family:'Rajdhani',sans-serif;font-size:10px;letter-spacing:4px;color:var(--muted);margin-bottom:36px}
  label{display:block;font-family:'Rajdhani',sans-serif;font-size:10px;letter-spacing:3px;color:var(--muted);margin-bottom:8px}
  input{width:100%;background:#0e0e0e;border:1px solid var(--border);border-radius:4px;color:var(--white);font-family:'Lato',sans-serif;font-size:14px;padding:14px 16px;margin-bottom:20px;outline:none;transition:border-color .2s}
  input:focus{border-color:var(--blue)}
  .btn{width:100%;background:var(--blue);color:#000;border:none;border-radius:4px;font-family:'Rajdhani',sans-serif;font-size:13px;font-weight:700;letter-spacing:3px;padding:16px;cursor:pointer;margin-top:4px}
  .back{display:inline-block;margin-top:20px;font-family:'Rajdhani',sans-serif;font-size:11px;letter-spacing:3px;color:var(--muted);text-decoration:none}
  .back:hover{color:var(--blue)}
  .err{background:rgba(255,77,109,.08);border:1px solid rgba(255,77,109,.3);border-radius:4px;color:#ff4d6d;font-size:13px;padding:12px 16px;margin-bottom:20px}
</style>
</head>
<body>
<div class="box">
  <h2>Change Password</h2>
  <div class="sub">ADMIN SECURITY</div>
  ${err ? `<div class="err">${err}</div>` : ''}
  <form method="POST" action="/auth/change-password">
    <label>CURRENT PASSWORD</label>
    <input type="password" name="currentPassword" required/>
    <label>NEW PASSWORD</label>
    <input type="password" name="newPassword" required minlength="8"/>
    <label>CONFIRM NEW PASSWORD</label>
    <input type="password" name="confirmPassword" required/>
    <button class="btn" type="submit">UPDATE PASSWORD</button>
  </form>
  <a class="back" href="/admin">&larr; BACK TO DASHBOARD</a>
</div>
</body></html>`;
}
