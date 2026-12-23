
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
const ADMIN = process.env.ADMIN_USERNAME || "BD2281";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SECRET = process.env.SESSION_SECRET;

if (!ADMIN_PASSWORD || !SECRET) {
  throw new Error("Set ADMIN_PASSWORD and SESSION_SECRET in Render.");
}

app.use(session({
  name: "bdvip.sid",
  secret: SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: "auto",
    sameSite: "lax",
    maxAge: 86400000
  }
}));

const FILE = path.join(__dirname, "bdvip-data.json");

let db = {
  users: [],
  requests: [],
  transactions: [],
  channels: { bKash: "", Nagad: "", Rocket: "" },
  gamesEnabled: {}
};

if (fs.existsSync(FILE)) {
  db = JSON.parse(fs.readFileSync(FILE, "utf8"));
}

db.users ||= [];
db.requests ||= [];
db.transactions ||= [];

// পুরোনো ডেটার সেটিংস থাকলে সেগুলোও ধরে রাখবে
db.channels ||= db.settings?.channels || {
  bKash: "", Nagad: "", Rocket: ""
};
db.gamesEnabled ||= {};

function save() {
  const tmp = FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, FILE);
}

function id() {
  return crypto.randomBytes(12).toString("hex");
}

function esc(v = "") {
  return String(v).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[c]);
}

function me(req) {
  return db.users.find(u => u.id === req.session.userId);
}

function auth(req, res, next) {
  if (!me(req)) return res.redirect("/login");
  next();
}

// আলাদা Admin Authentication
function admin(req, res, next) {
  const u = me(req);

  if (!u || !u.admin) {
    return res.redirect("/admin/login");
  }

  next();
}

function transaction(u, type, amount, note) {
  db.transactions.unshift({
    id: id(),
    userId: u.id,
    username: u.username,
    type,
    amount,
    note,
    date: new Date().toISOString()
  });
}

const games = [
  ["Lucky Slots", "🎰"],
  ["Rocket Rise", "🚀"],
  ["Dice Challenge", "🎲"],
  ["Lucky Wheel", "🎡"],
  ["Card Match", "🃏"],
  ["Gem Puzzle", "💎"],
  ["Golden Spin", "✨"],
  ["Star Catcher", "⭐"],
  ["Treasure Box", "🎁"],
  ["Number Rush", "🔢"],
  ["Color Match", "🌈"],
  ["Coin Flip", "🪙"],
  ["Diamond Drop", "💠"],
  ["Magic Dice", "🎲"],
  ["Fruit Match", "🍒"],
  ["Lucky Seven", "7️⃣"],
  ["Neon Blocks", "🟪"],
  ["Gold Hunter", "🏆"],
  ["Sky Runner", "🛩️"],
  ["Mystery Chest", "🧰"]
];

games.forEach((g, i) => {
  if (db.gamesEnabled[i] === undefined) {
    db.gamesEnabled[i] = true;
  }
});

function page(title, body, u = null) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | BD VIP GAMING</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#080b12;color:#fff;font-family:Arial,sans-serif}
header{background:#111827;border-bottom:1px solid #b68a3a;padding:16px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.brand{font-size:21px;font-weight:900;color:#f3ce79}
nav{display:flex;gap:12px;flex-wrap:wrap}
a{color:#f3ce79;text-decoration:none}
main{max-width:1050px;margin:auto;padding:15px}
.hero{text-align:center;padding:35px 15px;border:1px solid #b68a3a;border-radius:18px;background:linear-gradient(130deg,#171f30,#392a15,#151b29)}
h1,h2,h3{color:#f3ce79}
.card{background:linear-gradient(145deg,#1a2231,#10151e);border:1px solid #66502b;border-radius:15px;padding:17px;margin:13px 0}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px}
input,select{width:100%;padding:13px;margin:7px 0 13px;background:#090e18;color:white;border:1px solid #65512e;border-radius:9px}
button,.btn{display:inline-block;padding:12px 17px;border:0;border-radius:9px;background:linear-gradient(110deg,#a87823,#f4d98c);color:#17120a;font-weight:bold;cursor:pointer}
.red{background:#9b3030;color:white}
.coin{font-size:29px;color:#f3ce79;font-weight:bold}
.muted{color:#aeb6c3;font-size:13px}
.game{text-align:center;min-height:140px}
.emoji{font-size:39px;animation:float 2s infinite ease-in-out}
@keyframes float{50%{transform:translateY(-8px) rotate(5deg)}}
table{width:100%;border-collapse:collapse;overflow-wrap:anywhere}
td,th{padding:10px;border-bottom:1px solid #444;text-align:left}
footer{text-align:center;color:#777;padding:25px}
@media(max-width:500px){header{align-items:flex-start;flex-direction:column}.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
</head>
<body>
<header>
<div class="brand">👑 BD VIP GAMING</div>
<nav>
${u ? `
<a href="/dashboard">HOME</a>
<a href="/games">GAMES</a>
<a href="/wallet">WALLET</a>
<a href="/account">ACCOUNT</a>
${u.admin ? '<a href="/admin">ADMIN</a>' : ''}
<a href="/history">HISTORY</a>
<a href="/logout">LOGOUT</a>
` : `
<a href="/login">LOGIN</a>
<a href="/register">REGISTER</a>
<a href="/admin/login">ADMIN LOGIN</a>
`}
</nav>
</header>
<main>${body}</main>
<footer>BD VIP GAMING · Virtual coin entertainment</footer>
</body>
</html>`;
}

function errorPage(msg) {
  return page("Notice",
    `<div class="card">${esc(msg)}<p><a href="javascript:history.back()">Go Back</a></p></div>`,
    null
  );
}

// Admin account তৈরি বা আপডেট
async function setupAdmin() {
  let u = db.users.find(
    x => x.username.toLowerCase() === ADMIN.toLowerCase()
  );

  const hash = await bcrypt.hash(ADMIN_PASSWORD, 12);

  if (!u) {
    u = {
      id: id(),
      username: ADMIN,
      password: hash,
      coins: 0,
      admin: true,
      paymentAccounts: [],
      created: new Date().toISOString()
    };
    db.users.push(u);
  } else {
    u.password = hash;
    u.admin = true;
    u.coins = Number(u.coins) || 0;
  }

  save();
}

// Home
app.get("/", (req, res) => {
  res.redirect(me(req) ? "/dashboard" : "/login");
});

// Member Registration
app.get("/register", (req, res) => {
  res.send(page("Register", `
  <div class="card">
  <h2>Create Account</h2>
  <form method="post">
  <label>Username</label>
  <input name="username" minlength="3" maxlength="24" required>
  <label>Mobile Number</label>
  <input name="mobile" inputmode="numeric" pattern="01[3-9][0-9]{8}" maxlength="11" required>
  <label>Password</label>
  <input type="password" name="password" minlength="8" required>
  <button>REGISTER</button>
  </form>
  <a href="/login">Member Login</a>
  </div>
  `));
});

app.post("/register", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const mobile = String(req.body.mobile || "").trim();
  const password = String(req.body.password || "");

  if (!/^[a-zA-Z0-9_]{3,24}$/.test(username) ||
      !/^01[3-9][0-9]{8}$/.test(mobile) ||
      password.length < 8) {
    return res.status(400).send(errorPage("Invalid registration information."));
  }

  if (username.toLowerCase() === ADMIN.toLowerCase()) {
    return res.status(409).send(errorPage("This username is reserved."));
  }

  if (db.users.some(u =>
    u.username.toLowerCase() === username.toLowerCase() ||
    u.mobile === mobile
  )) {
    return res.status(409).send(errorPage("Account already exists."));
  }

  const u = {
    id: id(),
    username,
    mobile,
    password: await bcrypt.hash(password, 12),
    coins: 100,
    admin: false,
    paymentAccounts: [],
    created: new Date().toISOString()
  };

  db.users.push(u);
  transaction(u, "WELCOME", 100, "Welcome virtual coins");
  save();

  req.session.regenerate(err => {
    if (err) return res.status(500).send("Session error");
    req.session.userId = u.id;
    res.redirect("/dashboard");
  });
});

// Member Login
app.get("/login", (req, res) => {
  res.send(page("Member Login", `
  <div class="card">
  <h2>Member Login</h2>
  <form method="post">
  <label>Username or Mobile</label>
  <input name="identity" required>
  <label>Password</label>
  <input type="password" name="password" required>
  <button>LOGIN</button>
  </form>
  <a href="/register">Create Account</a>
  <p><a href="/admin/login">Super Admin Login</a></p>
  </div>
  `));
});

app.post("/login", async (req, res) => {
  const identity = String(req.body.identity || "").toLowerCase();
  const password = String(req.body.password || "");

  const u = db.users.find(x =>
    x.username.toLowerCase() === identity ||
    x.mobile === identity
  );

  if (!u || u.admin || !(await bcrypt.compare(password, u.password))) {
    return res.status(401).send(errorPage("Wrong member login information."));
  }

  req.session.regenerate(err => {
    if (err) return res.status(500).send("Login error");
    req.session.userId = u.id;
    res.redirect("/dashboard");
  });
});

// আলাদা Super Admin Login
app.get("/admin/login", (req, res) => {
  if (me(req)?.admin) return res.redirect("/admin");

  res.send(page("Super Admin Login", `
  <div class="card">
  <h2>👑 SUPER ADMIN LOGIN</h2>
  <p class="muted">BD VIP GAMING CONTROL CENTER</p>
  <form method="post" action="/admin/login">
  <label>Admin Username</label>
  <input name="identity" value="${esc(ADMIN)}" required>
  <label>Admin Password</label>
  <input type="password" name="password" required>
  <button>ADMIN LOGIN</button>
  </form>
  <p><a href="/login">Member Login</a></p>
  </div>
  `));
});

app.post("/admin/login", async (req, res) => {
  const identity = String(req.body.identity || "").trim();
  const password = String(req.body.password || "");

  const u = db.users.find(x =>
    x.username.toLowerCase() === ADMIN.toLowerCase() && x.admin
  );

  if (
    identity.toLowerCase() !== ADMIN.toLowerCase() ||
    !u ||
    !(await bcrypt.compare(password, u.password))
  ) {
    return res.status(401).send(
      page("Admin Login", `
      <div class="card">
      <h2>Admin Login Failed</h2>
      <p>Wrong Admin ID or Password.</p>
      <a class="btn" href="/admin/login">TRY AGAIN</a>
      </div>
      `)
    );
  }

  req.session.regenerate(err => {
    if (err) return res.status(500).send("Admin session error");
    req.session.userId = u.id;
    res.redirect("/admin");
  });
});

// Dashboard
app.get("/dashboard", auth, (req, res) => {
  const u = me(req);
  res.send(page("Dashboard", `
  <section class="hero">
  <h1>WELCOME TO BD VIP GAMING</h1>
  <p class="muted">PREMIUM VIRTUAL GAME LOUNGE</p>
  <div class="coin">🪙 ${Number(u.coins).toLocaleString()} COINS</div>
  <p>Member: ${esc(u.username)}</p>
  </section>
  <div class="grid">
  <a class="card btn" href="/games">🎮 GAME LOBBY</a>
  <a class="card btn" href="/wallet">💳 WALLET CENTER</a>
  <a class="card btn" href="/account">👤 MY ACCOUNT</a>
  <a class="card btn" href="/history">📜 HISTORY</a>
  </div>
  `, u));
});

// Account
app.get("/account", auth, (req, res) => {
  const u = me(req);
  res.send(page("My Account", `
  <div class="card">
  <h2>MY ACCOUNT</h2>
  <p>Username: ${esc(u.username)}</p>
  <p>Mobile: ${esc(u.mobile || "")}</p>
  <p class="coin">${u.coins} Coins</p>
  </div>
  <div class="card">
  <h2>ADD PAYMENT ACCOUNT</h2>
  <form method="post" action="/account/add">
  <label>Provider</label>
  <select name="provider">
  <option>bKash</option><option>Nagad</option><option>Rocket</option>
  </select>
  <label>Account Holder Name</label>
  <input name="holder" maxlength="60" required>
  <label>Mobile Number</label>
  <input name="number" pattern="01[3-9][0-9]{8}" maxlength="11" required>
  <button>SUBMIT FOR REVIEW</button>
  </form>
  </div>
  <div class="card"><h2>MY ACCOUNTS</h2>
  ${(u.paymentAccounts || []).map(a => `
  <p>${esc(a.provider)} · ${esc(a.holder)} · ${esc(a.number)} — ${esc(a.status)}</p>
  `).join("") || "No account added"}
  </div>
  `, u));
});

app.post("/account/add", auth, (req, res) => {
  const u = me(req);
  const provider = String(req.body.provider || "");
  const holder = String(req.body.holder || "").trim();
  const number = String(req.body.number || "").trim();

  if (!["bKash", "Nagad", "Rocket"].includes(provider) ||
      !holder || holder.length > 60 ||
      !/^01[3-9][0-9]{8}$/.test(number)) {
    return res.status(400).send(errorPage("Invalid account details."));
  }

  u.paymentAccounts ||= [];
  u.paymentAccounts.push({
    id: id(), provider, holder, number,
    status: "PENDING",
    created: new Date().toISOString()
  });

  save();
  res.redirect("/account");
});

// Games
app.get("/games", auth, (req, res) => {
  const u = me(req);
  res.send(page("Games", `
  <h2>🎮 PREMIUM GAME LOBBY</h2>
  <p class="coin">🪙 ${u.coins.toLocaleString()}</p>
  <div class="grid">
  ${games.map((g, i) => db.gamesEnabled[i] ? `
  <a class="card game" href="/play/${i}">
  <div class="emoji">${g[1]}</div>
  <b>${g[0]}</b><p class="muted">PLAY NOW</p>
  </a>` : "").join("")}
  </div>
  `, u));
});

app.get("/play/:game", auth, (req, res) => {
  const u = me(req);
  const i = Number(req.params.game);
  const g = games[i];

  if (!g || !db.gamesEnabled[i]) {
    return res.status(404).send("Game unavailable");
  }

  res.send(page(g[0], `
  <div class="card" style="text-align:center">
  <h2>${g[1]} ${g[0]}</h2>
  <div class="emoji" style="font-size:75px">${g[1]}</div>
  <p class="coin">${u.coins} COINS</p>
  <form method="post">
  <label>Bet Coins (10–1000)</label>
  <input type="number" name="bet" min="10" max="1000" required>
  <button>PLAY ROUND</button>
  </form>
  <p class="muted">Virtual coins only. No cash value or payout.</p>
  </div>
  `, u));
});

app.post("/play/:game", auth, (req, res) => {
  const u = me(req);
  const i = Number(req.params.game);
  const g = games[i];
  const bet = Number(req.body.bet);

  if (!g || !db.gamesEnabled[i] ||
      !Number.isSafeInteger(bet) || bet < 10 || bet > 1000) {
    return res.status(400).send(errorPage("Invalid game or bet."));
  }

  if (u.coins < bet) {
    return res.status(400).send(errorPage("Not enough coins."));
  }

  u.coins -= bet;
  const win = crypto.randomInt(100) < 35;
  const prize = win ? bet * 2 : 0;
  u.coins += prize;

  transaction(
    u,
    win ? "GAME WIN" : "GAME LOSS",
    win ? prize - bet : -bet,
    g[0]
  );

  save();

  res.send(page("Result", `
  <div class="card" style="text-align:center">
  <h2>${win ? "🎉 YOU WIN!" : "TRY AGAIN!"}</h2>
  <div class="emoji">${g[1]}</div>
  <h2>${win ? "+" + prize : "-" + bet} Coins</h2>
  <p class="coin">Balance: ${u.coins}</p>
  <a class="btn" href="/play/${i}">PLAY AGAIN</a>
  <a class="btn" href="/games">GAMES</a>
  </div>
  `, u));
});

// Wallet
app.get("/wallet", auth, (req, res) => {
  const u = me(req);
  res.send(page("Wallet", `
  <div class="card">
  <h2>DEPOSIT REQUEST</h2>
  <p class="muted">Admin contact details</p>
  <div class="grid">
  ${["bKash", "Nagad", "Rocket"].map(p => `
  <div class="card"><b>${p}</b><p>${esc(db.channels[p] || "Not configured")}</p></div>
  `).join("")}
  </div>
  <form method="post" action="/wallet/deposit">
  <label>Coin Amount</label>
  <input type="number" name="amount" min="1" max="1000000" required>
  <label>Transaction ID / Reference</label>
  <input name="reference" minlength="4" maxlength="80" required>
  <button>SUBMIT DEPOSIT REQUEST</button>
  </form>
  <p class="muted">Virtual coins are credited only after admin review. This site does not process payments.</p>
  </div>
  <div class="card">
  <h2>COIN RETURN REQUEST</h2>
  <form method="post" action="/wallet/cashout">
  <label>Coin Amount</label>
  <input type="number" name="amount" min="1" max="${u.coins}" required>
  <label>Game ID</label>
  <input name="gameId" minlength="2" maxlength="80" required>
  <button>SUBMIT REQUEST</button>
  </form>
  <p class="muted">Virtual coin adjustment only. No money withdrawal.</p>
  </div>
  <div class="card"><h2>MY REQUESTS</h2>
  ${db.requests.filter(r => r.userId === u.id).map(r => `
  <p>${esc(r.type)} · ${r.amount} coins · ${esc(r.status)}</p>
  `).join("") || "No requests"}
  </div>
  `, u));
});

app.post("/wallet/deposit", auth, (req, res) => {
  const u = me(req);
  const amount = Number(req.body.amount);
  const reference = String(req.body.reference || "").trim();

  if (!Number.isSafeInteger(amount) || amount < 1 ||
      amount > 1000000 || reference.length < 4 || reference.length > 80) {
    return res.status(400).send(errorPage("Invalid deposit request."));
  }

  if (db.requests.some(r =>
    r.type === "DEPOSIT" &&
    String(r.reference || "").toLowerCase() === reference.toLowerCase()
  )) {
    return res.status(409).send(errorPage("Reference already submitted."));
  }

  db.requests.unshift({
    id: id(), type: "DEPOSIT", userId: u.id,
    username: u.username, amount, reference,
    status: "PENDING", date: new Date().toISOString()
  });

  save();
  res.redirect("/wallet");
});

app.post("/wallet/cashout", auth, (req, res) => {
  const u = me(req);
  const amount = Number(req.body.amount);
  const gameId = String(req.body.gameId || "").trim();

  if (!Number.isSafeInteger(amount) || amount < 1 ||
      amount > u.coins || gameId.length < 2 || gameId.length > 80) {
    return res.status(400).send(errorPage("Invalid coin return request."));
  }

  db.requests.unshift({
    id: id(), type: "COIN_RETURN", userId: u.id,
    username: u.username, amount, gameId,
    status: "PENDING", date: new Date().toISOString()
  });

  save();
  res.redirect("/wallet");
});

// History
app.get("/history", auth, (req, res) => {
  const u = me(req);
  const rows = db.transactions.filter(t => t.userId === u.id)
    .slice(0, 100).map(t => `
    <tr><td>${esc(t.type)}</td><td>${t.amount}</td>
    <td>${esc(t.note)}</td>
    <td>${new Date(t.date).toLocaleString()}</td></tr>
    `).join("");

  res.send(page("History", `
  <div class="card"><h2>TRANSACTION HISTORY</h2>
  <table>
  <tr><th>Type</th><th>Coins</th><th>Details</th><th>Date</th></tr>
  ${rows || "<tr><td colspan='4'>No transactions</td></tr>"}
  </table></div>
  `, u));
});

// Admin Dashboard
app.get("/admin", admin, (req, res) => {
  const u = me(req);
  const users = db.users.filter(x => !x.admin);

  res.send(page("Admin Panel", `
  <div class="hero">
  <h1>👑 BD2281 SUPER ADMIN</h1>
  <p>BD VIP GAMING CONTROL CENTER</p>
  <p>Total Users: ${users.length}</p>
  <p>Pending Requests: ${db.requests.filter(r => r.status === "PENDING").length}</p>
  </div>

  <div class="card"><h2>PAYMENT CONTACT NUMBERS</h2>
  <form method="post" action="/admin/channels">
  ${["bKash", "Nagad", "Rocket"].map(p => `
  <label>${p} Number</label>
  <input name="${p}" value="${esc(db.channels[p] || "")}" pattern="01[3-9][0-9]{8}" maxlength="11" inputmode="numeric">
  `).join("")}
  <button>SAVE NUMBERS</button>
  </form></div>

  <div class="card"><h2>USER COIN CONTROL</h2>
  <form method="post" action="/admin/coins">
  <label>Select User</label>
  <select name="userId">
  ${users.map(x => `<option value="${esc(x.id)}">${esc(x.username)} (${x.coins})</option>`).join("")}
  </select>
  <label>Amount</label>
  <input type="number" name="amount" min="1" max="1000000" required>
  <label>Action</label>
  <select name="action"><option value="add">ADD</option><option value="remove">REMOVE</option></select>
  <label>Reason</label>
  <input name="note" maxlength="100" required>
  <button>UPDATE COINS</button>
  </form></div>

  <div class="card"><h2>ACCOUNT VERIFICATION</h2>
  ${users.flatMap(x => (x.paymentAccounts || []).map(a => `
  <div class="card">
  ${esc(x.username)} · ${esc(a.provider)} · ${esc(a.holder)} · ${esc(a.number)}
  <p>Status: ${esc(a.status)}</p>
  ${a.status === "PENDING" ? `
  <form method="post" action="/admin/account/${encodeURIComponent(x.id)}/${encodeURIComponent(a.id)}/verify"><button>VERIFY</button></form>
  <form method="post" action="/admin/account/${encodeURIComponent(x.id)}/${encodeURIComponent(a.id)}/reject"><button class="red">REJECT</button></form>
  ` : ""}
  </div>
  `)).join("") || "No account requests"}
  </div>

  <div class="card"><h2>DEPOSIT & COIN RETURN REQUESTS</h2>
  ${db.requests.map(r => `
  <div class="card">
  <b>${esc(r.username)}</b> · ${esc(r.type)} · ${r.amount} Coins
  <p>${esc(r.reference || r.gameId || "")}</p>
  <b>${esc(r.status)}</b>
  ${r.status === "PENDING" ? `
  <form method="post" action="/admin/requests/${encodeURIComponent(r.id)}/approve"><button>APPROVE</button></form>
  <form method="post" action="/admin/requests/${encodeURIComponent(r.id)}/reject"><button class="red">REJECT</button></form>
  ` : ""}
  </div>
  `).join("") || "No requests"}
  </div>

  <div class="card"><h2>GAME CONTROL</h2>
  ${games.map((g, i) => `
  <form method="post" action="/admin/games/${i}/toggle">
  ${g[1]} ${g[0]} — ${db.gamesEnabled[i] ? "ON" : "OFF"}
  <button>${db.gamesEnabled[i] ? "DISABLE" : "ENABLE"}</button>
  </form>
  `).join("")}</div>

  <div class="card"><h2>ALL USERS</h2>
  <table><tr><th>Username</th><th>Mobile</th><th>Coins</th></tr>
  ${users.map(x => `
  <tr><td>${esc(x.username)}</td>
  <td>${esc(x.mobile || "")}</td><td>${Number(x.coins) || 0}</td></tr>
  `).join("")}
  </table></div>

  <p><a class="btn" href="/logout">ADMIN LOGOUT</a></p>
  `, u));
});

// Admin: Save payment numbers
app.post("/admin/channels", admin, (req, res) => {
  for (const p of ["bKash", "Nagad", "Rocket"]) {
    const n = String(req.body[p] || "").trim();

    if (n && !/^01[3-9][0-9]{8}$/.test(n)) {
      return res.status(400).send(errorPage("Invalid 11-digit " + p + " number."));
    }

    db.channels[p] = n;
  }

  save();
  res.redirect("/admin");
});

// Admin: Add or remove coins
app.post("/admin/coins", admin, (req, res) => {
  const u = db.users.find(x =>
    x.id === req.body.userId && !x.admin
  );

  const amount = Number(req.body.amount);
  const action = req.body.action;
  const note = String(req.body.note || "").trim();

  if (!u || !Number.isSafeInteger(amount) || amount < 1 ||
      amount > 1000000 || !["add", "remove"].includes(action)) {
    return res.status(400).send(errorPage("Invalid coin update."));
  }

  if (action === "remove" && u.coins < amount) {
    return res.status(400).send(errorPage("Insufficient user balance."));
  }

  u.coins += action === "add" ? amount : -amount;

  transaction(
    u,
    action === "add" ? "ADMIN ADD" : "ADMIN REMOVE",
    action === "add" ? amount : -amount,
    note
  );

  save();
  res.redirect("/admin");
});

// Admin: Verify or reject account
app.post("/admin/account/:userId/:accountId/:decision", admin, (req, res) => {
  const u = db.users.find(x => x.id === req.params.userId);
  const a = u && (u.paymentAccounts || []).find(
    x => x.id === req.params.accountId
  );

  if (!a || a.status !== "PENDING" ||
      !["verify", "reject"].includes(req.params.decision)) {
    return res.status(400).send(errorPage("Account already reviewed or not found."));
  }

  a.status = req.params.decision === "verify" ? "VERIFIED" : "REJECTED";
  a.reviewedAt = new Date().toISOString();

  save();
  res.redirect("/admin");
});

// Admin: Approve or reject requests
app.post("/admin/requests/:id/:decision", admin, (req, res) => {
  const r = db.requests.find(x => x.id === req.params.id);
  const decision = req.params.decision;

  if (!r || r.status !== "PENDING" ||
      !["approve", "reject"].includes(decision)) {
    return res.status(400).send(errorPage("Request already processed."));
  }

  const u = db.users.find(x => x.id === r.userId && !x.admin);
  if (!u) return res.status(404).send(errorPage("User not found."));

  if (decision === "approve") {
    if (r.type === "DEPOSIT") {
      u.coins += r.amount;
      transaction(u, "ADMIN APPROVED COIN CREDIT", r.amount, "Request " + r.id);
    } else if (r.type === "COIN_RETURN") {
      if (u.coins < r.amount) {
        return res.status(400).send(errorPage("Insufficient balance."));
      }

      u.coins -= r.amount;
      transaction(u, "COIN RETURN APPROVED", -r.amount, "Game ID " + r.gameId);
    } else {
      return res.status(400).send(errorPage("Unknown request type."));
    }

    r.status = "APPROVED";
  } else {
    r.status = "REJECTED";
  }

  r.reviewedAt = new Date().toISOString();
  save();
  res.redirect("/admin");
});

// Admin: Enable / disable games
app.post("/admin/games/:id/toggle", admin, (req, res) => {
  const i = Number(req.params.id);

  if (!Number.isInteger(i) || !games[i]) {
    return res.status(404).send(errorPage("Game not found."));
  }

  db.gamesEnabled[i] = !db.gamesEnabled[i];
  save();
  res.redirect("/admin");
});

// Logout
app.get("/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("bdvip.sid");
    res.redirect("/login");
  });
});

// Start server
setupAdmin().then(() => {
  app.listen(PORT, () => {
    console.log("BD VIP GAMING running on " + PORT);
  });
}).catch(err => {
  console.error("Server startup error:", err);
  process.exit(1);
});
