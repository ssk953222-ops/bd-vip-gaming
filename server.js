

const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
app.set("trust proxy", 1);
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

const PORT = process.env.PORT || 3000;
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "BD2281";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SESSION_SECRET = process.env.SESSION_SECRET;

if (!ADMIN_PASSWORD || !SESSION_SECRET) {
  throw new Error("Set ADMIN_PASSWORD and SESSION_SECRET in Render Environment.");
}

app.use(session({
  name: "bdvip.sid",
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: "auto",
    sameSite: "lax",
    maxAge: 24 * 60 * 60 * 1000
  }
}));

// JSON data storage
const DATA_FILE = path.join(__dirname, "bdvip-data.json");

let db = { users: [], requests: [], transactions: [] };

if (fs.existsSync(DATA_FILE)) {
  try {
    db = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch {
    throw new Error("Database file is damaged. Do not overwrite it.");
  }
}

db.users ||= [];
db.requests ||= [];
db.transactions ||= [];

function save() {
  const temp = DATA_FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(db, null, 2));
  fs.renameSync(temp, DATA_FILE);
}

function id() {
  return crypto.randomBytes(12).toString("hex");
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[c]);
}

function currentUser(req) {
  return db.users.find(u => u.id === req.session.userId);
}

function auth(req, res, next) {
  if (!currentUser(req)) return res.redirect("/login");
  next();
}

function admin(req, res, next) {
  const u = currentUser(req);
  if (!u || !u.admin) return res.status(403).send("Admin access denied");
  next();
}

function addTransaction(user, type, amount, note) {
  db.transactions.unshift({
    id: id(),
    userId: user.id,
    username: user.username,
    type,
    amount,
    note,
    date: new Date().toISOString()
  });
}

function page(title, body, user = null) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHTML(title)} | BD VIP GAMING</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#08090d;color:#f8f3e7;font-family:Arial,sans-serif}
header{background:#11131a;border-bottom:1px solid #735522;padding:17px;display:flex;justify-content:space-between;align-items:center}
.brand{color:#e8bd60;font-size:21px;font-weight:900;letter-spacing:1px}
nav a{color:#e8bd60;text-decoration:none;margin-left:12px;font-size:13px}
main{max-width:1050px;margin:25px auto;padding:15px}
h1,h2,h3{color:#e8bd60}
.card{background:linear-gradient(145deg,#171923,#101116);border:1px solid #5c4827;border-radius:15px;padding:18px;margin:14px 0;box-shadow:0 8px 25px #0007}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:12px}
input,select{width:100%;padding:13px;margin:7px 0 13px;border-radius:8px;border:1px solid #554526;background:#090b10;color:white}
button,.btn{display:inline-block;background:linear-gradient(110deg,#a87823,#f3d17b);color:#17120a;border:0;padding:12px 17px;border-radius:8px;font-weight:bold;text-decoration:none;cursor:pointer}
.danger{background:#7d2525;color:white}
.muted{color:#a9a9a9;font-size:13px}
.coin{font-size:30px;color:#f3cf73;font-weight:bold}
.game{min-height:115px;text-align:center;display:flex;flex-direction:column;justify-content:center;align-items:center}
.game b{font-size:17px;color:#f3cf73;margin:8px}
table{width:100%;border-collapse:collapse;font-size:13px}
td,th{padding:10px;border-bottom:1px solid #39332a;text-align:left;overflow-wrap:anywhere}
.status{color:#e8bd60}
footer{text-align:center;color:#777;padding:25px}
@media(max-width:500px){header{flex-wrap:wrap;gap:10px}nav a{margin-left:6px}main{padding:10px}}
</style>
</head>
<body>
<header>
<div class="brand">👑 BD VIP GAMING</div>
<nav>
${user ? `<a href="/dashboard">HOME</a><a href="/games">GAMES</a><a href="/deposit">DEPOSIT</a>${user.admin ? '<a href="/admin">ADMIN</a>' : ''}<a href="/logout">LOGOUT</a>` : '<a href="/login">LOGIN</a><a href="/register">REGISTER</a>'}
</nav>
</header>
<main>${body}</main>
<footer>BD VIP GAMING · VIRTUAL COIN ENTERTAINMENT</footer>
</body></html>`;
}

// Create or verify Super Admin
async function setupAdmin() {
  let a = db.users.find(u => u.username === ADMIN_USERNAME);
  const hash = await bcrypt.hash(ADMIN_PASSWORD, 12);

  if (!a) {
    db.users.push({
      id: id(), username: ADMIN_USERNAME,
      password: hash, coins: 0, admin: true,
      created: new Date().toISOString()
    });
  } else {
    a.password = hash;
    a.admin = true;
  }
  save();
}

const games = [
  "Lucky Slots", "Rocket Rise", "Dice Challenge", "Lucky Wheel",
  "Card Match", "Gem Puzzle", "Golden Spin", "Star Catcher",
  "Treasure Box", "Number Rush", "Color Match", "Coin Flip",
  "Diamond Drop", "Magic Dice", "Fruit Match", "Lucky Seven",
  "Neon Blocks", "Gold Hunter", "Sky Runner", "Mystery Chest"
];

// Home
app.get("/", (req, res) => {
  const u = currentUser(req);
  if (u) return res.redirect("/dashboard");
  res.send(page("Welcome", `
  <section class="card" style="text-align:center;padding:45px 15px">
  <h1 style="font-size:34px">WELCOME TO BD VIP</h1>
  <p class="muted">PREMIUM VIRTUAL GAMING EXPERIENCE</p>
  <p>Play · Enjoy · Collect Virtual Coins</p>
  <a class="btn" href="/register">CREATE ACCOUNT</a>
  <a class="btn" href="/login">LOGIN</a>
  </section>`));
});

// Register
app.get("/register", (req, res) => {
  res.send(page("Register", `
  <div class="card"><h2>Create Account</h2>
  <form method="post">
  <label>Username</label><input name="username" minlength="3" maxlength="24" required>
  <label>Password</label><input type="password" name="password" minlength="8" required>
  <button>REGISTER</button></form><a href="/login">Already registered? Login</a></div>`));
});

app.post("/register", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");

  if (!/^[a-zA-Z0-9_]{3,24}$/.test(username) || password.length < 8)
    return res.status(400).send("Invalid username or password.");

  if (username.toLowerCase() === ADMIN_USERNAME.toLowerCase() ||
      db.users.some(u => u.username.toLowerCase() === username.toLowerCase()))
    return res.status(409).send("Username already exists.");

  const user = {
    id: id(), username,
    password: await bcrypt.hash(password, 12),
    coins: 100, admin: false,
    created: new Date().toISOString()
  };
  db.users.push(user);
  addTransaction(user, "WELCOME", 100, "Welcome virtual coins");
  save();
  req.session.userId = user.id;
  res.redirect("/dashboard");
});

// Login
app.get("/login", (req, res) => {
  res.send(page("Login", `
  <div class="card"><h2>Member Login</h2>
  <form method="post">
  <label>Username</label><input name="username" required>
  <label>Password</label><input type="password" name="password" required>
  <button>LOGIN</button></form><a href="/register">Create account</a></div>`));
});

app.post("/login", async (req, res) => {
  const username = String(req.body.username || "");
  const password = String(req.body.password || "");
  const u = db.users.find(x => x.username.toLowerCase() === username.toLowerCase());

  if (!u || !(await bcrypt.compare(password, u.password)))
    return res.status(401).send("Wrong username or password. <a href='/login'>Try again</a>");

  req.session.regenerate(err => {
    if (err) return res.status(500).send("Login error");
    req.session.userId = u.id;
    res.redirect(u.admin ? "/admin" : "/dashboard");
  });
});

// Dashboard
app.get("/dashboard", auth, (req, res) => {
  const u = currentUser(req);
  res.send(page("Dashboard", `
  <div class="card">
  <h2>WELCOME, ${escapeHTML(u.username)}</h2>
  <p class="muted">YOUR VIRTUAL COIN BALANCE</p>
  <div class="coin">🪙 ${u.coins.toLocaleString()} COINS</div>
  </div>
  <div class="grid">
  <a class="card btn" href="/games">🎮 PLAY GAMES</a>
  <a class="card btn" href="/deposit">＋ COIN REQUEST</a>
  <a class="card btn" href="/history">📜 HISTORY</a>
  </div>
  `, u));
});

// Games
app.get("/games", auth, (req, res) => {
  const u = currentUser(req);
  const cards = games.map((g, i) => `
  <div class="card game">
  <div style="font-size:29px">${["🎰","🚀","🎲","🎡","🃏","💎","✨","⭐","🎁","🔢"][i % 10]}</div>
  <b>${g}</b>
  <a class="btn" href="/play/${i}">PLAY</a>
  </div>`).join("");
  res.send(page("Games", `
  <h2>PREMIUM GAMES</h2>
  <p class="coin">🪙 ${u.coins.toLocaleString()}</p>
  <div class="grid">${cards}</div>
  `, u));
});

app.get("/play/:game", auth, (req, res) => {
  const u = currentUser(req);
  const i = Number(req.params.game);
  if (!Number.isInteger(i) || !games[i]) return res.status(404).send("Game not found");
  res.send(page(games[i], `
  <div class="card" style="text-align:center">
  <h2>${games[i]}</h2><div style="font-size:65px">🎮</div>
  <p class="coin">🪙 ${u.coins.toLocaleString()}</p>
  <form method="post">
  <label>Play Coins (10–10000)</label>
  <input type="number" name="bet" min="10" max="10000" required>
  <button>PLAY ROUND</button></form>
  <p class="muted">Virtual coins only. No cash value or cash-out.</p>
  </div>`, u));
});

app.post("/play/:game", auth, (req, res) => {
  const u = currentUser(req);
  const i = Number(req.params.game);
  const bet = Number(req.body.bet);

  if (!games[i] || !Number.isSafeInteger(bet) || bet < 10 || bet > 10000)
    return res.status(400).send("Invalid game or bet.");

  if (u.coins < bet) return res.status(400).send("Not enough coins.");

  u.coins -= bet;
  const win = crypto.randomInt(100) < 35;
  const prize = win ? bet * 2 : 0;
  u.coins += prize;

  addTransaction(u, win ? "GAME WIN" : "GAME LOSS",
    win ? prize - bet : -bet, games[i]);
  save();

  res.send(page("Game Result", `
  <div class="card" style="text-align:center">
  <h2>${win ? "🎉 YOU WIN!" : "TRY AGAIN!"}</h2>
  <p>${games[i]}</p>
  <h2>${win ? "+" + prize : "-" + bet} Coins</h2>
  <div class="coin">Balance: ${u.coins.toLocaleString()}</div>
  <a class="btn" href="/games">BACK TO GAMES</a>
  </div>`, u));
});

// Deposit request: virtual coin request only
app.get("/deposit", auth, (req, res) => {
  const u = currentUser(req);
  res.send(page("Deposit Center", `
  <div class="card">
  <h2>DEPOSIT CENTER</h2>
  <form method="post">
  <label>Requested Coin Amount</label>
  <input type="number" name="amount" min="1" max="1000000" required>
  <label>Transaction ID / Reference</label>
  <input name="reference" minlength="4" maxlength="80" required>
  <button>SUBMIT REQUEST</button>
  </form>
  <p class="muted">Your request will be reviewed by the administrator.</p>
  </div>
  <div class="card"><h3>My Requests</h3>
  ${db.requests.filter(r => r.userId === u.id).map(r =>
    `<p>${r.amount} Coins · <span class="status">${escapeHTML(r.status)}</span></p>`
  ).join("") || "No requests yet"}
  </div>`, u));
});

app.post("/deposit", auth, (req, res) => {
  const u = currentUser(req);
  const amount = Number(req.body.amount);
  const reference = String(req.body.reference || "").trim();

  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1000000 ||
      reference.length < 4 || reference.length > 80)
    return res.status(400).send("Invalid request.");

  if (db.requests.some(r => r.reference.toLowerCase() === reference.toLowerCase()))
    return res.status(409).send("Reference already submitted.");

  db.requests.unshift({
    id: id(), userId: u.id, username: u.username,
    amount, reference, status: "PENDING",
    date: new Date().toISOString()
  });
  save();
  res.redirect("/deposit");
});

// History
app.get("/history", auth, (req, res) => {
  const u = currentUser(req);
  const rows = db.transactions.filter(t => t.userId === u.id).slice(0, 100)
    .map(t => `<tr><td>${escapeHTML(t.type)}</td><td>${t.amount}</td><td>${escapeHTML(t.note)}</td><td>${new Date(t.date).toLocaleString()}</td></tr>`).join("");

  res.send(page("History", `
  <div class="card"><h2>TRANSACTION HISTORY</h2>
  <table><tr><th>Type</th><th>Coins</th><th>Details</th><th>Date</th></tr>
  ${rows || "<tr><td colspan='4'>No transactions</td></tr>"}</table></div>
  `, u));
});

// Admin
app.get("/admin", auth, admin, (req, res) => {
  const u = currentUser(req);
  const users = db.users.filter(x => !x.admin);
  const requests = db.requests.filter(r => r.status === "PENDING");

  res.send(page("Admin Panel", `
  <div class="card">
  <h2>👑 BD2281 SUPER ADMIN</h2>
  <div class="grid">
  <div><p class="muted">TOTAL USERS</p><h2>${users.length}</h2></div>
  <div><p class="muted">PENDING REQUESTS</p><h2>${requests.length}</h2></div>
  </div></div>

  <div class="card"><h2>COIN MANAGEMENT</h2>
  <form method="post" action="/admin/coins">
  <label>Select User</label><select name="userId" required>
  ${users.map(x => `<option value="${x.id}">${escapeHTML(x.username)} (${x.coins} coins)</option>`).join("")}
  </select>
  <label>Amount</label><input type="number" name="amount" min="1" max="1000000" required>
  <label>Action</label><select name="action"><option value="add">ADD COINS</option><option value="remove">REMOVE COINS</option></select>
  <label>Reason</label><input name="note" maxlength="100" required>
  <button>UPDATE COINS</button></form></div>

  <div class="card"><h2>DEPOSIT REQUESTS</h2>
  ${db.requests.map(r => `<div class="card">
  <b>${escapeHTML(r.username)}</b> · ${r.amount} Coins
  <p>Reference: ${escapeHTML(r.reference)}</p>
  <p>Status: ${escapeHTML(r.status)}</p>
  ${r.status === "PENDING" ? `
  <form method="post" action="/admin/requests/${r.id}/approve"><button>APPROVE</button></form>
  <form method="post" action="/admin/requests/${r.id}/reject"><button class="danger">REJECT</button></form>` : ""}
  </div>`).join("") || "No requests"}
  </div>

  <div class="card"><h2>ALL USERS</h2>
  <table><tr><th>Username</th><th>Coins</th></tr>
  ${users.map(x => `<tr><td>${escapeHTML(x.username)}</td><td>${x.coins}</td></tr>`).join("")}
  </table></div>
  `, u));
});

// Admin coin adjustment
app.post("/admin/coins", auth, admin, (req, res) => {
  const user = db.users.find(x => x.id === req.body.userId && !x.admin);
  const amount = Number(req.body.amount);
  const action = req.body.action;
  const note = String(req.body.note || "").trim().slice(0, 100);

  if (!user || !Number.isSafeInteger(amount) || amount < 1 ||
      amount > 1000000 || !["add", "remove"].includes(action))
    return res.status(400).send("Invalid coin update.");

  if (action === "remove" && user.coins < amount)
    return res.status(400).send("User does not have enough coins.");

  user.coins += action === "add" ? amount : -amount;
  addTransaction(user, action === "add" ? "ADMIN ADD" : "ADMIN REMOVE",
    action === "add" ? amount : -amount, note);
  save();
  res.redirect("/admin");
});

// Approve request exactly once
app.post("/admin/requests/:id/approve", auth, admin, (req, res) => {
  const r = db.requests.find(x => x.id === req.params.id);
  if (!r || r.status !== "PENDING") return res.status(400).send("Request already processed.");

  const user = db.users.find(x => x.id === r.userId && !x.admin);
  if (!user) return res.status(404).send("User not found.");

  user.coins += r.amount;
  r.status = "APPROVED";
  r.reviewedAt = new Date().toISOString();
  addTransaction(user, "REQUEST APPROVED", r.amount, "Request " + r.id);
  save();
  res.redirect("/admin");
});

app.post("/admin/requests/:id/reject", auth, admin, (req, res) => {
  const r = db.requests.find(x => x.id === req.params.id);
  if (!r || r.status !== "PENDING") return res.status(400).send("Request already processed.");
  r.status = "REJECTED";
  r.reviewedAt = new Date().toISOString();
  save();
  res.redirect("/admin");
});

// Logout
app.get("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/"));
});

// Start
setupAdmin().then(() => {
  app.listen(PORT, () => console.log("BD VIP GAMING running on " + PORT));
}).catch(err => {
  console.error(err);
  process.exit(1);
});
