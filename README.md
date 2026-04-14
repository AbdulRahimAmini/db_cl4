# 🕊️ موسسه خیریه رفاه یتیم — Orphan Welfare Management System

A full-stack web application for managing orphan records, scores, schools, graduates, and book inventory.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Vanilla HTML/CSS/JS (RTL, Farsi/English) |
| Backend | Node.js + Express |
| Database | MongoDB (via Mongoose) |
| Auth | JWT (in-memory, bcrypt hashed passwords) |
| Hosting | Render (free tier) |

---

## 🚀 Step-by-Step Deployment

### Step 1 — MongoDB Atlas (Free Database)

1. Go to [mongodb.com/atlas](https://www.mongodb.com/atlas) → **Try Free**
2. Create a cluster (free **M0** tier is fine)
3. Create a **Database User** (username + password — save these!)
4. Under **Network Access** → Add IP Address → **Allow Access from Anywhere** (`0.0.0.0/0`)
5. Click **Connect** → **Drivers** → copy your connection string:
   ```
   mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/orphan_mgmt?retryWrites=true&w=majority
   ```
   Replace `<username>` and `<password>` with what you set in step 3.

---

### Step 2 — GitHub

1. Create a new **public** repository at [github.com/new](https://github.com/new)  
   Name it e.g. `orphan-management`

2. In your terminal (or GitHub Desktop):
   ```bash
   cd orphan-mgmt
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/orphan-management.git
   git push -u origin main
   ```

---

### Step 3 — Render (Free Hosting)

1. Go to [render.com](https://render.com) → Sign up / Log in
2. Click **New +** → **Web Service**
3. Connect your GitHub account → select your `orphan-management` repo
4. Configure:
   - **Name**: `orphan-management` (or anything you like)
   - **Region**: closest to your users
   - **Branch**: `main`
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
5. Under **Environment Variables**, add:
   | Key | Value |
   |-----|-------|
   | `MONGODB_URI` | *(paste your Atlas connection string from Step 1)* |
   | `JWT_SECRET` | *(any random string, e.g. `myS3cr3tK3y_2024!`)* |
   | `NODE_ENV` | `production` |

6. Click **Create Web Service** → Render builds and deploys automatically
7. Your app will be live at: `https://orphan-management.onrender.com` (or similar)

> ⚠️ **Free tier note**: Render free services sleep after 15 min of inactivity.  
> First request after sleep takes ~30 seconds to wake up. Upgrade to Starter ($7/mo) to avoid this.

---

## 🔑 Default Login Credentials

| Username | Password | Role |
|----------|----------|------|
| `admin`  | `admin123` | Administrator (full access) |
| `editor` | `edit123`  | Editor (add/edit records) |
| `viewer` | `view123`  | Viewer (read-only) |

**⚠️ Change these passwords immediately after first login!**

---

## 📦 Project Structure

```
orphan-mgmt/
├── server.js          # Express API server + MongoDB models
├── package.json
├── render.yaml        # Render deployment config
├── .gitignore
├── README.md
└── public/
    └── index.html     # Full frontend (5000+ lines, RTL/LTR)
```

---

## 🗄️ API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/auth/login` | Login → returns JWT |
| `GET` | `/api/orphans` | List all orphans |
| `PUT` | `/api/orphans` | Bulk replace all orphans |
| `PUT` | `/api/orphans/:id` | Update single orphan |
| `DELETE` | `/api/orphans/:id` | Delete orphan |
| `GET/PUT` | `/api/schools` | Schools list |
| `GET/PUT` | `/api/scores` | Scores data |
| `GET/PUT` | `/api/graduates` | Graduates data |
| `GET/PUT` | `/api/books` | Book inventory |
| `GET/PUT` | `/api/book-tx` | Book transactions |
| `GET/PUT` | `/api/config/:key` | Config (subjects, season_days) |
| `GET/POST/PUT/DELETE` | `/api/users` | User management (admin only) |

All endpoints (except login) require `Authorization: Bearer <token>` header.

---

## 🔧 Local Development

```bash
# 1. Install dependencies
npm install

# 2. Create .env file
echo "MONGODB_URI=mongodb://localhost:27017/orphan_mgmt" > .env
echo "JWT_SECRET=dev_secret_123" >> .env
echo "PORT=3000" >> .env

# 3. Start server
npm start

# 4. Open browser
open http://localhost:3000
```

---

## ✨ Features

- 👥 **Orphan Records** — Full profiles with photos, attachments, health status
- 📊 **Dashboard** — Stats, charts, age/grade distribution  
- 📝 **Scores** — Per-subject monthly grades with rankings
- 🏫 **Schools** — School management with enrollment tracking
- 🎓 **Graduates** — Graduate tracking system
- 📚 **Book Warehouse** — Inventory, purchase & sale invoices
- 👤 **User Management** — Role-based access (admin/editor/viewer)
- 🌐 **Bilingual** — Farsi (RTL) + English
- 📤 **Excel Export** — Export filtered records
- 🖨️ **Print** — Print tables and invoices
