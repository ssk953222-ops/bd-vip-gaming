const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_ID = process.env.ADMIN_ID || "BD2281";
const ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD_HASH;
const SESSION_SECRET = process.env.SESSION_SECRET;
const DB_FILE = path.join(__dirname, "data.json");

if (!ADMIN_PASSWORD_HASH || !SESSION_SECRET) {
  console.error("Missing ADMIN_PASSWORD_HASH or SESSION_SECRET. See README.md");
  process.exit(1);
}

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "20kb" }));
app.use(express.urlencoded({ extended: false }));
app.use(session({
  name: "bdvip.sid",
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 1000 * 60 * 60 * 8 }
}));
app.use("/api/", rateLimit({ windowMs: 15 * 60 * 1000, limit: 120, standardHeaders: true, legacyHeaders: false }));
app.use(express.static(path.join(__dirname, "public")));

function loadDB() {
  if (!fs.existsSync(DB_FILE)) {
    const initial = { users: {}, transactions: [], settings: { demoMode: true } };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
  try { return JSON.parse(fs.readFileSync(DB_FILE, "utf8")); }
  catch { throw new Error("data.json is invalid. Restore a valid backup."); }
}
let db = loadDB();
function saveDB() {
  const tmp = DB_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, DB_FILE);
}
function cleanUser(user) {
  return { phone: user.phone, coins: user.coins, createdAt: user.createdAt };
}
function requireAuth(req, res, next) {
  if (!req.session.account) return res.status(401).json({ error: "লগইন প্রয়োজন" });
  next();
}
function requireAdmin(req, res, next) {
  if (!req.session.account || req.session.account.role !== "admin")
    return res.status(403).json({ error: "শুধু অ্যাডমিনের অনুমতি আছে" });
  next();
}
function addTx(type, account, amount, note, status = "pending") {
  const tx = { id: "TX" + Date.now() + Math.random().toString(36).slice(2, 7).toUpperCase(),
    type, account, amount, note: String(note || "").slice(0, 120), status, createdAt: new Date().toISOString() };
  db.transactions.unshift(tx);
  return tx;
}

app.post("/api/register", async (req, res) => {
  const phone = String(req.body.phone || "").trim();
  const password = String(req.body.password || "");
  if (!/^01\d{9}$/.test(phone) || password.length < 8)
    return res.status(400).json({ error: "সঠিক ১১ সংখ্যার নম্বর ও কমপক্ষে ৮ অক্ষরের পাসওয়ার্ড দিন" });
  if (db.users[phone]) return res.status(409).json({ error: "এই নম্বরে অ্যাকাউন্ট আছে" });
  db.users[phone] = { phone, passwordHash: await bcrypt.hash(password, 12), coins: 1000, createdAt: new Date().toISOString() };
  saveDB();
  req.session.account = { role: "user", id: phone };
  res.json({ ok: true, user: cleanUser(db.users[phone]) });
});

app.post("/api/login", async (req, res) => {
  const phone = String(req.body.phone || "").trim();
  const password = String(req.body.password || "");
  const user = db.users[phone];
  if (!user || !(await bcrypt.compare(password, user.passwordHash)))
    return res.status(401).json({ error: "মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়" });
  req.session.account = { role: "user", id: phone };
  res.json({ ok: true, user: cleanUser(user) });
});

app.post("/api/admin/login", async (req, res) => {
  const id = String(req.body.id || "");
  const password = String(req.body.password || "");
  if (id !== ADMIN_ID || !(await bcrypt.compare(password, ADMIN_PASSWORD_HASH)))
    return res.status(401).json({ error: "Admin ID অথবা password সঠিক নয়" });
  req.session.account = { role: "admin", id: ADMIN_ID };
  res.json({ ok: true, admin: ADMIN_ID });
});

app.post("/api/logout", (req, res) => req.session.destroy(() => res.json({ ok: true })));

app.get("/api/me", requireAuth, (req, res) => {
  if (req.session.account.role === "admin") return res.json({ role: "admin", id: ADMIN_ID });
  const user = db.users[req.session.account.id];
  if (!user) return res.status(401).json({ error: "অ্যাকাউন্ট পাওয়া যায়নি" });
  res.json({ role: "user", user: cleanUser(user) });
});

app.get("/api/transactions", requireAuth, (req, res) => {
  const rows = req.session.account.role === "admin"
    ? db.transactions
    : db.transactions.filter(t => t.account === req.session.account.id);
  res.json(rows.slice(0, 100));
});

// Demo-only coin request. No real payment is collected or verified.
app.post("/api/demo-deposit-request", requireAuth, (req, res) => {
  if (req.session.account.role !== "user") return res.status(400).json({ error: "ইউজার অ্যাকাউন্ট প্রয়োজন" });
  const amount = Number(req.body.amount);
  const reference = String(req.body.reference || "").trim();
  if (!Number.isInteger(amount) || amount < 1 || amount > 10000 || reference.length > 80)
    return res.status(400).json({ error: "পরিমাণ বা রেফারেন্স সঠিক নয়" });
  const tx = addTx("demo_deposit", req.session.account.id, amount, "ডেমো রেফারেন্স: " + reference);
  saveDB();
  res.json({ ok: true, transaction: tx, message: "ডেমো কয়েন অনুরোধ অ্যাডমিনের কাছে পাঠানো হয়েছে" });
});

app.post("/api/demo-withdraw-request", requireAuth, (req, res) => {
  if (req.session.account.role !== "user") return res.status(400).json({ error: "ইউজার অ্যাকাউন্ট প্রয়োজন" });
  const amount = Number(req.body.amount);
  const user = db.users[req.session.account.id];
  if (!Number.isInteger(amount) || amount < 1 || amount > user.coins)
    return res.status(400).json({ error: "পরিমাণ সঠিক নয় বা কয়েন অপর্যাপ্ত" });
  const tx = addTx("demo_withdraw", user.phone, amount, "ডেমো উত্তোলন অনুরোধ");
  saveDB();
  res.json({ ok: true, transaction: tx, message: "ডেমো অনুরোধ অ্যাডমিনের কাছে পাঠানো হয়েছে" });
});

app.get("/api/admin/overview", requireAdmin, (req, res) => {
  res.json({
    totalUsers: Object.keys(db.users).length,
    totalCoins: Object.values(db.users).reduce((sum, u) => sum + u.coins, 0),
    pending: db.transactions.filter(t => t.status === "pending").length,
    transactions: db.transactions.slice(0, 100),
    users: Object.values(db.users).map(cleanUser)
  });
});

app.post("/api/admin/transactions/:id/:decision", requireAdmin, (req, res) => {
  const tx = db.transactions.find(t => t.id === req.params.id);
  if (!tx || tx.status !== "pending") return res.status(404).json({ error: "Pending request পাওয়া যায়নি" });
  if (!["approve", "reject"].includes(req.params.decision)) return res.status(400).json({ error: "সিদ্ধান্ত সঠিক নয়" });
  if (req.params.decision === "approve") {
    const user = db.users[tx.account];
    if (!user) return res.status(404).json({ error: "ইউজার পাওয়া যায়নি" });
    if (tx.type === "demo_deposit") user.coins += tx.amount;
    if (tx.type === "demo_withdraw") {
      if (user.coins < tx.amount) return res.status(400).json({ error: "ইউজারের কয়েন অপর্যাপ্ত" });
      user.coins -= tx.amount;
    }
    tx.status = "approved";
  } else tx.status = "rejected";
  tx.reviewedAt = new Date().toISOString();
  saveDB();
  res.json({ ok: true, transaction: tx });
});

app.post("/api/admin/users/:phone/coins", requireAdmin, (req, res) => {
  const user = db.users[req.params.phone];
  const delta = Number(req.body.delta);
  if (!user || !Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 1000000)
    return res.status(400).json({ error: "ইউজার বা কয়েন পরিমাণ সঠিক নয়" });
  if (user.coins + delta < 0) return res.status(400).json({ error: "ব্যালেন্স শূন্যের নিচে যেতে পারবে না" });
  user.coins += delta;
  addTx("admin_adjustment", user.phone, Math.abs(delta), (delta > 0 ? "Admin + " : "Admin - ") + Math.abs(delta), "approved");
  saveDB();
  res.json({ ok: true, user: cleanUser(user) });
});

app.get("/api/admin/ping", requireAdmin, (req, res) => res.json({ ok: true, admin: ADMIN_ID }));
app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

app.listen(PORT, () => console.log(`BD VIP demo server running on http://localhost:${PORT}`));
