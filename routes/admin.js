'use strict';
const express    = require('express');
const db         = require('../db');
const { requireAuth } = require('../middleware/auth');
const router     = express.Router();

router.use(requireAuth);

// ── Dashboard — list all submissions ─────────────────────────
router.get('/', (req, res) => {
  const { status, search, sort } = req.query;
  const msg = req.query.msg || '';

  let query = 'SELECT id, submitted_at, status, first_name, last_name, email, age, location, commitment_rating FROM submissions';
  const params = [];
  const conditions = [];

  if (status && status !== 'all') {
    conditions.push('status = ?');
    params.push(status);
  }
  if (search) {
    conditions.push('(first_name LIKE ? OR last_name LIKE ? OR email LIKE ?)');
    const s = `%${search}%`;
    params.push(s, s, s);
  }
  if (conditions.length) query += ' WHERE ' + conditions.join(' AND ');

  const sortMap = { newest: 'submitted_at DESC', oldest: 'submitted_at ASC', name: 'last_name ASC', commit: 'commitment_rating DESC' };
  query += ' ORDER BY ' + (sortMap[sort] || 'submitted_at DESC');

  const rows  = db.prepare(query).all(...params);
  const counts = db.prepare(`
    SELECT status, COUNT(*) as cnt FROM submissions GROUP BY status
  `).all();
  const total  = db.prepare('SELECT COUNT(*) as cnt FROM submissions').get().cnt;

  res.send(dashboardPage(rows, counts, total, { status, search, sort }, msg, req.session.username));
});

// ── View single submission ────────────────────────────────────
router.get('/submission/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM submissions WHERE id = ?').get(req.params.id);
  if (!row) return res.redirect('/admin?err=notfound');
  res.send(detailPage(row, req.session.username));
});

// ── Update status ─────────────────────────────────────────────
router.post('/submission/:id/status', (req, res) => {
  const { status } = req.body;
  const valid = ['new', 'reviewed', 'contacted', 'closed'];
  if (!valid.includes(status)) return res.redirect('/admin');
  db.prepare('UPDATE submissions SET status = ? WHERE id = ?').run(status, req.params.id);
  res.redirect('/admin/submission/' + req.params.id);
});

// ── Save admin notes ──────────────────────────────────────────
router.post('/submission/:id/notes', (req, res) => {
  db.prepare('UPDATE submissions SET notes = ? WHERE id = ?').run(req.body.notes || '', req.params.id);
  res.redirect('/admin/submission/' + req.params.id);
});

// ── Delete submission ─────────────────────────────────────────
router.post('/submission/:id/delete', (req, res) => {
  db.prepare('DELETE FROM submissions WHERE id = ?').run(req.params.id);
  res.redirect('/admin?msg=deleted');
});

// ── Export CSV ────────────────────────────────────────────────
router.get('/export', (req, res) => {
  const rows = db.prepare('SELECT * FROM submissions ORDER BY submitted_at DESC').all();
  const headers = [
    'id','submitted_at','status','first_name','last_name','email','phone','age','location','occupation',
    'relationship','referral','purpose_rating','clarity_rating','practices','spiritual_challenge','spiritual_goal',
    'weight','height','body_goal','health_rating','exercise_days','sleep','health_focus','medical_notes',
    'financial_status','income_source','wealth_rating','wealth_focus','financial_goal','financial_vision',
    'coach_style','session_format','availability','main_reason','success_vision','commitment_rating','notes'
  ];
  const escape = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const csv = [headers.join(','), ...rows.map(r => headers.map(h => escape(r[h])).join(','))].join('\r\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="lcfm-submissions-${new Date().toISOString().slice(0,10)}.csv"`);
  res.send(csv);
});

module.exports = router;

// ─────────────────────────────────────────────────────────────────
// HTML — shared styles
// ─────────────────────────────────────────────────────────────────
const BASE_CSS = `
  *{box-sizing:border-box;margin:0;padding:0}
  :root{--black:#090909;--dark:#111;--panel:#151515;--panel2:#1a1a1a;--border:#222;--blue:#00b4ff;--blue-dim:#0077aa;--white:#f0f0f0;--muted:#666;--green:#22c55e;--amber:#f59e0b;--red:#ef4444;--purple:#a855f7}
  body{background:var(--black);color:var(--white);font-family:'Lato',sans-serif;font-weight:300;min-height:100vh}
  a{color:inherit;text-decoration:none}
  .rj{font-family:'Rajdhani',sans-serif}
  .cg{font-family:'Cormorant Garamond',serif}
`;

const FONTS = `<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Rajdhani:wght@400;500;600;700&family=Lato:wght@300;400&display=swap" rel="stylesheet"/>`;

function statusBadge(s) {
  const map = { new:'--blue', reviewed:'--amber', contacted:'--green', closed:'--muted' };
  const col = map[s] || '--muted';
  return `<span style="font-family:'Rajdhani',sans-serif;font-size:10px;letter-spacing:2px;padding:3px 10px;border-radius:20px;border:1px solid var(${col});color:var(${col})">${s.toUpperCase()}</span>`;
}

// ─────────────────────────────────────────────────────────────────
// Dashboard page
// ─────────────────────────────────────────────────────────────────
function dashboardPage(rows, counts, total, filters, msg, username) {
  const countMap = {};
  counts.forEach(c => countMap[c.status] = c.cnt);
  const statuses = ['new','reviewed','contacted','closed'];

  const pills = statuses.map(s => {
    const active = filters.status === s;
    const col = s === 'new' ? 'var(--blue)' : s === 'reviewed' ? 'var(--amber)' : s === 'contacted' ? 'var(--green)' : 'var(--muted)';
    return `<a href="/admin?status=${s}${filters.search?'&search='+encodeURIComponent(filters.search):''}" style="padding:6px 16px;border-radius:20px;border:1px solid ${active?col:'var(--border)'};color:${active?col:'var(--muted)'};font-family:'Rajdhani',sans-serif;font-size:11px;letter-spacing:2px;transition:all .2s">${s.toUpperCase()} <span style="opacity:.6">${countMap[s]||0}</span></a>`;
  }).join('');

  const tableRows = rows.map(r => `
    <tr onclick="location.href='/admin/submission/${r.id}'" style="cursor:pointer;border-bottom:1px solid var(--border);transition:background .15s" onmouseover="this.style.background='#1a1a1a'" onmouseout="this.style.background=''">
      <td style="padding:16px 12px;color:var(--muted);font-family:'Rajdhani',sans-serif;font-size:12px">#${r.id}</td>
      <td style="padding:16px 12px;font-weight:400">${r.first_name || ''} ${r.last_name || ''}</td>
      <td style="padding:16px 12px;color:var(--muted);font-size:13px">${r.email || '—'}</td>
      <td style="padding:16px 12px;color:var(--muted);font-size:13px">${r.age || '—'}</td>
      <td style="padding:16px 12px;color:var(--muted);font-size:13px">${r.location || '—'}</td>
      <td style="padding:16px 12px;text-align:center">
        <span style="color:var(--blue);font-family:'Cormorant Garamond',serif;font-size:22px;font-weight:700">${r.commitment_rating || '—'}</span>
        <span style="color:var(--muted);font-size:11px">/10</span>
      </td>
      <td style="padding:16px 12px">${statusBadge(r.status)}</td>
      <td style="padding:16px 12px;color:var(--muted);font-size:12px;font-family:'Rajdhani',sans-serif">${new Date(r.submitted_at).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'})}</td>
    </tr>`).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Admin Dashboard — LCFM</title>${FONTS}
<style>
${BASE_CSS}
.topbar{background:var(--dark);border-bottom:1px solid var(--border);padding:0 32px;height:60px;display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;z-index:100}
.logo{font-family:'Cormorant Garamond',serif;font-size:20px;font-weight:700;letter-spacing:2px}
.logo span{color:var(--blue)}
.nav-links{display:flex;gap:8px;align-items:center}
.nav-links a{font-family:'Rajdhani',sans-serif;font-size:11px;letter-spacing:2px;color:var(--muted);padding:6px 14px;border-radius:4px;transition:all .2s}
.nav-links a:hover{color:var(--white);background:var(--panel)}
.body{padding:40px 40px}
.stat-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-bottom:36px}
.stat{background:var(--panel);border:1px solid var(--border);border-radius:6px;padding:24px}
.stat-num{font-family:'Cormorant Garamond',serif;font-size:42px;font-weight:700;line-height:1;margin-bottom:4px}
.stat-lbl{font-family:'Rajdhani',sans-serif;font-size:10px;letter-spacing:3px;color:var(--muted)}
.toolbar{display:flex;align-items:center;gap:12px;margin-bottom:24px;flex-wrap:wrap}
.search-wrap{flex:1;min-width:200px;position:relative}
.search-wrap input{width:100%;background:var(--panel);border:1px solid var(--border);border-radius:4px;color:var(--white);font-family:'Lato',sans-serif;font-size:13px;padding:10px 16px;outline:none;transition:border-color .2s}
.search-wrap input:focus{border-color:var(--blue)}
select{background:var(--panel);border:1px solid var(--border);border-radius:4px;color:var(--white);font-family:'Rajdhani',sans-serif;font-size:11px;letter-spacing:2px;padding:10px 14px;outline:none;cursor:pointer}
.export-btn{background:transparent;border:1px solid var(--border);border-radius:4px;color:var(--muted);font-family:'Rajdhani',sans-serif;font-size:11px;letter-spacing:2px;padding:10px 18px;cursor:pointer;transition:all .2s;text-decoration:none;display:inline-flex;align-items:center;gap:8px}
.export-btn:hover{border-color:var(--blue);color:var(--blue)}
table{width:100%;border-collapse:collapse;background:var(--panel);border-radius:6px;overflow:hidden;border:1px solid var(--border)}
thead th{padding:14px 12px;text-align:left;font-family:'Rajdhani',sans-serif;font-size:10px;letter-spacing:3px;color:var(--muted);border-bottom:1px solid var(--border)}
.empty{padding:60px;text-align:center;color:var(--muted);font-family:'Rajdhani',sans-serif;letter-spacing:3px;font-size:12px}
.msg{background:rgba(0,180,255,.08);border:1px solid rgba(0,180,255,.2);border-radius:4px;color:var(--blue);font-size:13px;padding:12px 16px;margin-bottom:24px;font-family:'Rajdhani',sans-serif;letter-spacing:2px}
</style>
</head>
<body>
<div class="topbar">
  <div class="logo">LIFE <span>CHOICES</span></div>
  <div class="nav-links">
    <span style="font-family:'Rajdhani',sans-serif;font-size:11px;letter-spacing:2px;color:var(--muted)">Hello, ${username}</span>
    <a href="/auth/change-password">CHANGE PASSWORD</a>
    <a href="/auth/logout" style="color:var(--red)!important">LOGOUT</a>
  </div>
</div>
<div class="body">
  ${msg === 'deleted' ? '<div class="msg">✓ &nbsp; SUBMISSION DELETED</div>' : ''}
  ${msg === 'password-changed' ? '<div class="msg">✓ &nbsp; PASSWORD UPDATED SUCCESSFULLY</div>' : ''}

  <div class="stat-grid">
    <div class="stat">
      <div class="stat-num" style="color:var(--white)">${total}</div>
      <div class="stat-lbl">TOTAL SUBMISSIONS</div>
    </div>
    <div class="stat">
      <div class="stat-num" style="color:var(--blue)">${countMap.new||0}</div>
      <div class="stat-lbl">NEW</div>
    </div>
    <div class="stat">
      <div class="stat-num" style="color:var(--green)">${countMap.contacted||0}</div>
      <div class="stat-lbl">CONTACTED</div>
    </div>
    <div class="stat">
      <div class="stat-num" style="color:var(--muted)">${countMap.closed||0}</div>
      <div class="stat-lbl">CLOSED</div>
    </div>
  </div>

  <div class="toolbar">
    <div style="display:flex;gap:8px;flex-wrap:wrap">${pills}
      <a href="/admin" style="padding:6px 16px;border-radius:20px;border:1px solid ${!filters.status||filters.status==='all'?'var(--white)':'var(--border)'};color:${!filters.status||filters.status==='all'?'var(--white)':'var(--muted)'};font-family:'Rajdhani',sans-serif;font-size:11px;letter-spacing:2px">ALL <span style="opacity:.6">${total}</span></a>
    </div>
    <form method="GET" action="/admin" style="display:flex;gap:8px;flex:1;align-items:center;flex-wrap:wrap">
      ${filters.status ? `<input type="hidden" name="status" value="${filters.status}"/>` : ''}
      <div class="search-wrap">
        <input type="text" name="search" placeholder="Search name or email…" value="${filters.search||''}"/>
      </div>
      <select name="sort" onchange="this.form.submit()">
        <option value="newest" ${filters.sort==='newest'?'selected':''}>NEWEST FIRST</option>
        <option value="oldest" ${filters.sort==='oldest'?'selected':''}>OLDEST FIRST</option>
        <option value="name"   ${filters.sort==='name'?'selected':''}>NAME A–Z</option>
        <option value="commit" ${filters.sort==='commit'?'selected':''}>COMMITMENT ↓</option>
      </select>
      <button type="submit" style="background:var(--blue);border:none;border-radius:4px;color:#000;font-family:'Rajdhani',sans-serif;font-size:11px;letter-spacing:2px;padding:10px 18px;cursor:pointer">SEARCH</button>
    </form>
    <a class="export-btn" href="/admin/export">&#8681; EXPORT CSV</a>
  </div>

  ${rows.length === 0 ? '<div class="empty">NO SUBMISSIONS FOUND</div>' : `
  <table>
    <thead><tr>
      <th>#</th><th>NAME</th><th>EMAIL</th><th>AGE</th><th>LOCATION</th><th style="text-align:center">COMMIT</th><th>STATUS</th><th>DATE</th>
    </tr></thead>
    <tbody>${tableRows}</tbody>
  </table>`}
</div>
</body></html>`;
}

// ─────────────────────────────────────────────────────────────────
// Detail page
// ─────────────────────────────────────────────────────────────────
function detailPage(r, username) {
  const parseArr = (v) => { try { return JSON.parse(v||'[]').join(', ') || '—'; } catch { return v||'—'; } };
  const val = (v) => v || '<span style="color:var(--muted)">—</span>';
  const rating = (v, lbl) => `
    <div style="display:flex;align-items:center;gap:12px">
      <span style="font-family:'Cormorant Garamond',serif;font-size:36px;font-weight:700;color:var(--blue)">${v||'—'}</span>
      <span style="color:var(--muted);font-size:13px">/10 &nbsp; ${lbl}</span>
    </div>`;

  const sections = [
    { title:'Personal Information', color:'var(--blue)', fields:[
      ['Full Name', `${r.first_name||''} ${r.last_name||''}`],
      ['Email', r.email], ['Phone', r.phone], ['Age', r.age],
      ['Location', r.location], ['Occupation', r.occupation],
      ['Relationship', r.relationship], ['Referral', r.referral]
    ]},
    { title:'Spirituality — Mind & Soul', color:'#a855f7', fields:[
      ['Purpose Rating', rating(r.purpose_rating,'Purpose & Meaning')],
      ['Clarity Rating', rating(r.clarity_rating,'Mental Clarity & Focus')],
      ['Current Practices', parseArr(r.practices)],
      ['Biggest Challenge', r.spiritual_challenge],
      ['Fulfilled Life Vision', r.spiritual_goal]
    ]},
    { title:'Health — Body & Vitality', color:'#22c55e', fields:[
      ['Weight', r.weight], ['Height', r.height], ['Body Goal', r.body_goal],
      ['Health Rating', rating(r.health_rating,'Overall Health')],
      ['Exercise Frequency', r.exercise_days], ['Sleep', r.sleep],
      ['Health Focus Areas', parseArr(r.health_focus)],
      ['Medical Notes', r.medical_notes]
    ]},
    { title:'Wealth — Success & Legacy', color:'#f59e0b', fields:[
      ['Financial Status', r.financial_status], ['Income Source', r.income_source],
      ['Financial Confidence', rating(r.wealth_rating,'Financial Confidence')],
      ['Wealth Focus Areas', parseArr(r.wealth_focus)],
      ['12-Month Financial Goal', r.financial_goal],
      ['Financial Freedom Vision', r.financial_vision]
    ]},
    { title:'Coaching Goals & Commitment', color:'#00b4ff', fields:[
      ['Coaching Style', r.coach_style], ['Session Format', r.session_format],
      ['Availability', r.availability],
      ['#1 Reason for Coaching', r.main_reason],
      ['90-Day Success Vision', r.success_vision],
      ['Commitment Rating', rating(r.commitment_rating,'Commitment to Change')]
    ]}
  ];

  const sectionHTML = sections.map(s => `
    <div style="background:var(--panel);border:1px solid var(--border);border-radius:6px;overflow:hidden;margin-bottom:20px">
      <div style="padding:18px 24px;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:12px">
        <div style="width:3px;height:20px;background:${s.color};border-radius:2px;flex-shrink:0"></div>
        <span style="font-family:'Rajdhani',sans-serif;font-size:12px;letter-spacing:3px;color:var(--white)">${s.title.toUpperCase()}</span>
      </div>
      <div style="padding:24px;display:grid;grid-template-columns:1fr 1fr;gap:20px">
        ${s.fields.map(([lbl,v]) => `
          <div>
            <div style="font-family:'Rajdhani',sans-serif;font-size:10px;letter-spacing:3px;color:var(--muted);margin-bottom:6px">${lbl.toUpperCase()}</div>
            <div style="font-size:14px;line-height:1.6">${val(v)}</div>
          </div>`).join('')}
      </div>
    </div>`).join('');

  const statusOpts = ['new','reviewed','contacted','closed'].map(s =>
    `<option value="${s}" ${r.status===s?'selected':''}>${s.charAt(0).toUpperCase()+s.slice(1)}</option>`
  ).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${r.first_name} ${r.last_name} — LCFM Admin</title>${FONTS}
<style>
${BASE_CSS}
.topbar{background:var(--dark);border-bottom:1px solid var(--border);padding:0 32px;height:60px;display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;z-index:100}
.logo{font-family:'Cormorant Garamond',serif;font-size:20px;font-weight:700;letter-spacing:2px}
.logo span{color:var(--blue)}
.nav-links{display:flex;gap:8px;align-items:center}
.nav-links a{font-family:'Rajdhani',sans-serif;font-size:11px;letter-spacing:2px;color:var(--muted);padding:6px 14px;border-radius:4px;transition:all .2s}
.nav-links a:hover{color:var(--white);background:var(--panel)}
.layout{display:grid;grid-template-columns:1fr 300px;gap:24px;padding:40px;align-items:start}
.sidebar{display:flex;flex-direction:column;gap:16px;position:sticky;top:76px}
.card{background:var(--panel);border:1px solid var(--border);border-radius:6px;padding:24px}
.card-title{font-family:'Rajdhani',sans-serif;font-size:10px;letter-spacing:3px;color:var(--muted);margin-bottom:16px}
select{width:100%;background:var(--panel2);border:1px solid var(--border);border-radius:4px;color:var(--white);font-family:'Rajdhani',sans-serif;font-size:12px;letter-spacing:2px;padding:12px 14px;outline:none;cursor:pointer;margin-bottom:10px}
textarea{width:100%;background:var(--panel2);border:1px solid var(--border);border-radius:4px;color:var(--white);font-family:'Lato',sans-serif;font-size:13px;padding:12px 14px;outline:none;resize:vertical;min-height:120px;line-height:1.6;margin-bottom:10px}
textarea:focus,select:focus{border-color:var(--blue)}
.btn-save{width:100%;background:var(--blue);border:none;border-radius:4px;color:#000;font-family:'Rajdhani',sans-serif;font-size:12px;font-weight:700;letter-spacing:3px;padding:13px;cursor:pointer}
.btn-del{width:100%;background:transparent;border:1px solid rgba(239,68,68,.3);border-radius:4px;color:var(--red);font-family:'Rajdhani',sans-serif;font-size:11px;letter-spacing:2px;padding:11px;cursor:pointer;transition:all .2s}
.btn-del:hover{background:rgba(239,68,68,.08);border-color:var(--red)}
.back-link{display:inline-flex;align-items:center;gap:8px;font-family:'Rajdhani',sans-serif;font-size:11px;letter-spacing:3px;color:var(--muted);margin-bottom:24px;transition:color .2s}
.back-link:hover{color:var(--blue)}
@media(max-width:900px){.layout{grid-template-columns:1fr}.sidebar{position:static}}
</style>
</head>
<body>
<div class="topbar">
  <div class="logo">LIFE <span>CHOICES</span></div>
  <div class="nav-links">
    <a href="/auth/change-password">CHANGE PASSWORD</a>
    <a href="/auth/logout" style="color:var(--red)!important">LOGOUT</a>
  </div>
</div>
<div class="layout">
  <div>
    <a class="back-link" href="/admin">&#8592; &nbsp; ALL SUBMISSIONS</a>
    <div style="margin-bottom:28px">
      <div style="font-family:'Rajdhani',sans-serif;font-size:11px;letter-spacing:4px;color:var(--blue);margin-bottom:6px">SUBMISSION #${r.id}</div>
      <h1 style="font-family:'Cormorant Garamond',serif;font-size:40px;font-weight:700;line-height:1;margin-bottom:6px">${r.first_name||''} ${r.last_name||''}</h1>
      <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin-top:12px">
        ${statusBadge(r.status)}
        <span style="color:var(--muted);font-size:13px">${r.email||''}</span>
        <span style="color:var(--muted);font-size:12px;font-family:'Rajdhani',sans-serif;letter-spacing:2px">${new Date(r.submitted_at).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</span>
      </div>
    </div>
    ${sectionHTML}
  </div>

  <div class="sidebar">
    <div class="card">
      <div class="card-title">UPDATE STATUS</div>
      <form method="POST" action="/admin/submission/${r.id}/status">
        <select name="status">${statusOpts}</select>
        <button class="btn-save" type="submit">SAVE STATUS</button>
      </form>
    </div>
    <div class="card">
      <div class="card-title">COACH NOTES</div>
      <form method="POST" action="/admin/submission/${r.id}/notes">
        <textarea name="notes" placeholder="Add private notes about this client…">${r.notes||''}</textarea>
        <button class="btn-save" type="submit">SAVE NOTES</button>
      </form>
    </div>
    <div class="card">
      <div class="card-title">DANGER ZONE</div>
      <form method="POST" action="/admin/submission/${r.id}/delete" onsubmit="return confirm('Permanently delete this submission? This cannot be undone.')">
        <button class="btn-del" type="submit">DELETE SUBMISSION</button>
      </form>
    </div>
  </div>
</div>
</body></html>`;
}
