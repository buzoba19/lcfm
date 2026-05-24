# Life Choices For Men — Wellness Coaching Intake

A full-stack web application with a public intake form and a secure admin dashboard for managing submissions.

---

## 📁 Project Structure

```
lcfm/
├── server.js          # Express server entry point
├── db.js              # SQLite database + schema
├── package.json       # Dependencies
├── .env.example       # Environment variable template
├── public/
│   └── index.html     # Public intake form (served to clients)
├── routes/
│   ├── intake.js      # Form submission route
│   ├── auth.js        # Login / logout / change password
│   └── admin.js       # Admin dashboard routes
├── middleware/
│   └── auth.js        # Session auth guard
└── data/              # Auto-created — holds SQLite databases
```

---

## 🚀 Quick Start (Local)

### 1. Install Node.js
Download Node.js 18+ from https://nodejs.org

### 2. Install dependencies
```bash
cd lcfm
npm install
```

### 3. Start the server
```bash
npm start
```

The app will be live at: **http://localhost:3000**

### 4. Admin panel
Visit: **http://localhost:3000/admin**

Default credentials:
- **Username:** `admin`
- **Password:** `Admin@LCFM2024!`

⚠️ **Change the password immediately** at `/admin/change-password`

---

## 🌐 Hosting (Production Deployment)

### Option A — Render.com (Recommended, Free Tier Available)

1. Push your project to GitHub
2. Go to https://render.com → New Web Service
3. Connect your GitHub repo
4. Set:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Environment:** `Node`
5. Add environment variable:
   - `SESSION_SECRET` → a long random string (e.g. generate at https://randomkeygen.com)
6. Click Deploy

### Option B — Railway.app

1. Go to https://railway.app → New Project → Deploy from GitHub
2. Add environment variable: `SESSION_SECRET=your-random-string`
3. Railway auto-detects Node and deploys

### Option C — VPS / DigitalOcean / Linode

```bash
# On your server:
git clone your-repo
cd lcfm
npm install
SESSION_SECRET=your-secret-here node server.js

# For production, use PM2 to keep it running:
npm install -g pm2
SESSION_SECRET=your-secret-here pm2 start server.js --name lcfm
pm2 save
pm2 startup
```

### Option D — Traditional Web Hosting with cPanel Node.js
1. Upload all files via FTP
2. In cPanel → Node.js → Create Application
3. Set application root to your folder
4. Set startup file to `server.js`
5. Add `SESSION_SECRET` environment variable

---

## ⚙️ Environment Variables

Copy `.env.example` to `.env` and fill in:

```env
PORT=3000
SESSION_SECRET=replace-this-with-a-long-random-string
```

To use `.env` files, install dotenv:
```bash
npm install dotenv
```
Then add `require('dotenv').config()` at the top of `server.js`.

---

## 🔐 Admin Features

| Feature | Description |
|---------|-------------|
| **Login** | Secure session-based authentication |
| **Dashboard** | View all submissions with stats |
| **Filter** | Filter by status: New / Reviewed / Contacted / Closed |
| **Search** | Search by name or email |
| **Sort** | Sort by date, name, or commitment rating |
| **Detail View** | Full submission breakdown by section |
| **Status Update** | Mark submissions as Reviewed / Contacted / Closed |
| **Coach Notes** | Add private notes to any submission |
| **Export CSV** | Download all submissions as a spreadsheet |
| **Delete** | Remove individual submissions |
| **Change Password** | Update admin password securely |

---

## 🗃️ Database

- **Engine:** SQLite (file-based, zero configuration)
- **Location:** `data/lcfm.db`
- **Sessions:** `data/sessions.db`

The database is created automatically on first run.

**To back up your data**, simply copy the `data/` folder.

---

## 🔒 Security Notes

1. **Change the default admin password** immediately after first login
2. Set a strong `SESSION_SECRET` in production
3. The `data/` directory is not served publicly
4. All admin routes require authentication
5. Passwords are hashed with bcrypt (12 rounds)
6. Sessions expire after 8 hours

---

## 📊 Exporting Data

Go to `/admin` and click **EXPORT CSV** to download all submissions as a `.csv` file, compatible with Excel, Google Sheets, or any CRM.

---

## 🛠️ Changing the Admin Username

Connect to the SQLite database:
```bash
# Install sqlite3 CLI if needed
npx better-sqlite3

# Or use the DB Browser for SQLite app (GUI)
# Open: data/lcfm.db
# Run: UPDATE admins SET username = 'yournewname' WHERE id = 1;
```
