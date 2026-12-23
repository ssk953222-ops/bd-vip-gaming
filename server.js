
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
  console.error("ERROR: Set ADMIN_PASSWORD and SESSION_SECRET in Render.");
  process.exit(1);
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
    maxAge: 7 * 24 * 60 * 60 * 1000
  }
}));

// DATABASE
const DATA_FILE = path.join(__dirname, "bdvip-data.json");

function loadDB() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
      return {
        users: Array.isArray(data.users) ? data.users : [],
        transactions: Array.isArray(data.transactions) ? data.transactions : []
      };
    }
  } catch (error) {
    console.error("Database read error:", error);
  }

  return { users: [], transactions: [] };
}

let db = loadDB();

function saveDB() {
  const temp = DATA_FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(db, null, 2));
  fs.renameSync(temp, DATA_FILE);
}

function makeId() {
  return crypto.randomBytes(12).toString("hex");
}

function makeGameId() {
  let result;
  do {
    result = String(100000 + Math.floor(Math.random() * 900000));
  } while (db.users.some(u => u.gameId === result));
  return result;
}

function clean(value) {
  return String(value || "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function money(value) {
  return Number(value || 0).toLocaleString("en-US");
}

function currentUser(req) {
  return db.users.find(u => u.id === req.session.userId && !u.blocked);
}

function auth(req, res, next) {
  if (!currentUser(req)) return res.redirect("/login");
  next();
}

function admin(req, res, next) {
  const user = currentUser(req);
  if (!user || user.role !== "admin") {
    return res.status(403).send("Access denied");
  }
  next();
}

function addTransaction(userId, type, amount, note) {
  db.transactions.unshift({
    id: makeId(),
    userId,
    type,
    amount,
    note,
    date: new Date().toISOString()
  });

  if (db.transactions.length > 5000) {
    db.transactions.length = 5000;
  }
}

function page(title, content, user = null) {
  const nav = user
    ? `<nav>
        <a href="/dashboard">HOME</a>
        <a href="/games">GAMES</a>
        <a href="/account">ACCOUNT</a>
        <a href="/history">HISTORY</a>
        ${user.role === "admin" ? '<a href="/admin">ADMIN</a>' : ""}
        <form method="post" action="/logout" style="display:inline">
          <button class="logout">LOGOUT</button>
        </form>
      </nav>`
    : `<nav><a href="/login">LOGIN</a><a href="/register">REGISTER</a></nav>`;

  return `<!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${clean(title)} | BD VIP GAMING</title>
    <style>
      *{box-sizing:border-box}
      body{
        margin:0;background:#090611;color:#fff;
        font-family:Arial,sans-serif;
        background-image:radial-gradient(ellipse at top,#29104b 0%,#090611 65%);
        min-height:100vh
      }
      header{
        text-align:center;padding:23px 10px;
        background:linear-gradient(120deg,#160b2d,#35104f,#160b2d);
        border-bottom:1px solid #d5a63d
      }
      header h1{margin:0;color:#ffd76b;font-size:27px;letter-spacing:2px}
      header p{color:#c9a9ef;margin:7px 0 0;font-size:12px}
      nav{
        display:flex;justify-content:center;gap:9px;flex-wrap:wrap;
        padding:12px;background:#100b1c;border-bottom:1px solid #34224d
      }
      nav a,.logout{
        color:#f7d77b;text-decoration:none;font-size:11px;
        font-weight:bold;padding:9px 11px;border-radius:8px;
        background:#211433;border:1px solid #62428a
      }
      .logout{cursor:pointer}
      main{max-width:950px;margin:20px auto;padding:12px}
      .card{
        background:linear-gradient(145deg,#211333,#120d20);
        border:1px solid #694b89;border-radius:16px;
        padding:19px;margin:13px 0;
        box-shadow:0 8px 25px #0008
      }
      h2{color:#ffd66d;margin-top:0}
      h3{color:#dcbaff}
      .gold{color:#ffd76b}
      .muted{color:#b9a9ca;font-size:13px}
      .balance{
        background:linear-gradient(120deg,#53308a,#a36b28);
        border:1px solid #ffe09a;border-radius:15px;
        padding:20px;text-align:center
      }
      .balance strong{font-size:30px;color:#fff}
      .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
      .game{
        text-align:center;padding:20px 8px;
        border-radius:13px;background:#26163c;
        border:1px solid #9160bb;color:#ffe09a;
        font-weight:bold
      }
      input,select{
        display:block;width:100%;padding:13px;margin:9px 0 15px;
        background:#0c0915;color:#fff;border:1px solid #76549b;
        border-radius:9px;font-size:15px
      }
      label{color:#d9c4ef;font-size:13px}
      button,.btn{
        display:inline-block;padding:12px 18px;
        background:linear-gradient(120deg,#9d6a21,#f3cf72);
        border:0;border-radius:9px;color:#190f20;
        font-weight:bold;cursor:pointer;text-decoration:none;
        margin:4px 2px
      }
      .danger{background:#8b263c;color:white}
      .success{color:#72e8a5}
      .error{color:#ff7b89}
      .tablewrap{overflow-x:auto}
      table{width:100%;border-collapse:collapse;font-size:12px}
      th,td{padding:11px;text-align:left;border-bottom:1px solid #49335e}
      th{color:#ffd76b}
      .small{font-size:11px}
      footer{text-align:center;padding:25px;color:#9585a8;font-size:11px}
      @media(max-width:520px){
        .grid{grid-template-columns:1fr 1fr}
        header h1{font-size:22px}
        main{padding:8px}
        .card{padding:14px}
      }
    </style>
  </head>
  <body>
    <header>
      <h1>👑 BD VIP GAMING</h1>
      <p>PREMIUM VIRTUAL GAMING EXPERIENCE</p>
    </header>
    ${nav}
    <main>${content}</main>
    <footer>BD VIP GAMING · Virtual Coins Only · Play Responsibly</footer>
  </body>
  </html>`;
}

// INITIAL ADMIN
async function setupAdmin() {
  let existing = db.users.find(
    u => u.username.toLowerCase() === ADMIN_USERNAME.toLowerCase()
  );

  if (!existing) {
    db.users.push({
      id: makeId(),
      username: ADMIN_USERNAME,
      password: await bcrypt.hash(ADMIN_PASSWORD, 12),
      gameId: makeGameId(),
      role: "admin",
      coins: 0,
      bonusCoins: 0,
      blocked: false,
      createdAt: new Date().toISOString()
    });
    saveDB();
    console.log("Super Admin created:", ADMIN_USERNAME);
  } else {
    existing.role = "admin";
    if (existing.coins == null) existing.coins = 0;
    if (existing.bonusCoins == null) existing.bonusCoins = 0;
    saveDB();
    console.log("Existing Super Admin found.");
  }
}

function ensureFields(user) {
  if (user.coins == null) user.coins = 0;
  if (user.bonusCoins == null) user.bonusCoins = 0;
  if (user.blocked == null) user.blocked = false;
}

// HOME
app.get("/", (req, res) => {
  const user = currentUser(req);
  if (user) return res.redirect("/dashboard");

  res.send(page("Welcome", `
    <div class="card" style="text-align:center;padding:35px 15px">
      <h2>WELCOME TO <span class="gold">BD VIP GAMING</span></h2>
      <p class="muted">Your premium virtual gaming destination.</p>
      <a class="btn" href="/register">CREATE ACCOUNT</a>
      <a class="btn" href="/login">LOGIN</a>
    </div>
    <div class="grid">
      <div class="game">🎰 ROYAL SLOT</div>
      <div class="game">🚀 ROCKET CRASH</div>
      <div class="game">🎡 ROULETTE</div>
      <div class="game">💎 TREASURE MINES</div>
    </div>
  `));
});

// REGISTER
app.get("/register", (req, res) => {
  res.send(page("Register", `
    <div class="card">
      <h2>CREATE ACCOUNT</h2>
      <form method="post" action="/register">
        <label>Username</label>
        <input name="username" minlength="3" maxlength="24"
          pattern="[A-Za-z0-9_]+" required>
        <label>Mobile Number (Optional)</label>
        <input name="mobile" maxlength="20">
        <label>Email (Optional)</label>
        <input name="email" type="email">
        <label>Password</label>
        <input name="password" type="password" minlength="8" required>
        <label>Referral Game ID (Optional)</label>
        <input name="referral" maxlength="6">
        <button type="submit">REGISTER NOW</button>
      </form>
      <p class="muted">Already registered? <a href="/login">Login</a></p>
    </div>
  `));
});

app.post("/register", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const mobile = String(req.body.mobile || "").trim();
  const email = String(req.body.email || "").trim();
  const password = String(req.body.password || "");
  const referral = String(req.body.referral || "").trim();

  if (!/^[A-Za-z0-9_]{3,24}$/.test(username)) {
    return res.send(page("Error", `<div class="card error">Invalid username.</div>`));
  }

  if (password.length < 8 || password.length > 100) {
    return res.send(page("Error", `<div class="card error">Password must be 8-100 characters.</div>`));
  }

  if (db.users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
    return res.send(page("Error", `<div class="card error">Username already exists.</div>`));
  }

  if (mobile && db.users.some(u => u.mobile === mobile)) {
    return res.send(page("Error", `<div class="card error">Mobile number already registered.</div>`));
  }

  if (email && db.users.some(u => u.email && u.email.toLowerCase() === email.toLowerCase())) {
    return res.send(page("Error", `<div class="card error">Email already registered.</div>`));
  }

  if (referral && !db.users.some(u => u.gameId === referral)) {
    return res.send(page("Error", `<div class="card error">Invalid referral Game ID.</div>`));
  }

  const user = {
    id: makeId(),
    username,
    mobile,
    email,
    password: await bcrypt.hash(password, 12),
    gameId: makeGameId(),
    role: "user",
    coins: 100,
    bonusCoins: 0,
    blocked: false,
    referral,
    createdAt: new Date().toISOString()
  };

  db.users.push(user);
  addTransaction(user.id, "WELCOME", 100, "Free welcome virtual coins");
  saveDB();

  req.session.userId = user.id;
  res.redirect("/dashboard");
});

// LOGIN
app.get("/login", (req, res) => {
  res.send(page("Login", `
    <div class="card">
      <h2>ACCOUNT LOGIN</h2>
      <form method="post" action="/login">
        <label>Username</label>
        <input name="username" required>
        <label>Password</label>
        <input name="password" type="password" required>
        <button type="submit">LOGIN</button>
      </form>
      <p class="muted">New user? <a href="/register">Register</a></p>
    </div>
  `));
});

app.post("/login", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");

  const user = db.users.find(
    u => u.username.toLowerCase() === username.toLowerCase()
  );

  if (!user || user.blocked || !(await bcrypt.compare(password, user.password))) {
    return res.send(page("Login Error", `
      <div class="card error">Incorrect login details or account blocked.
      <p><a href="/login">Try again</a></p></div>
    `));
  }

  req.session.regenerate(err => {
    if (err) return res.status(500).send("Session error");
    req.session.userId = user.id;
    res.redirect("/dashboard");
  });
});

// LOGOUT
app.post("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/login"));
});

// DASHBOARD
app.get("/dashboard", auth, (req, res) => {
  const u = currentUser(req);
  ensureFields(u);

  res.send(page("Dashboard", `
    <div class="card">
      <h2>WELCOME, ${clean(u.username)} 👑</h2>
      <p class="muted">Your Game ID: <b class="gold">${clean(u.gameId)}</b></p>
      <p class="muted">Account: ${u.role === "admin" ? "SUPER ADMIN" : "PLAYER"}</p>
    </div>
    <div class="balance">
      <p>MAIN COIN BALANCE</p>
      <strong>${money(u.coins)}</strong>
      <p>Bonus Coins: ${money(u.bonusCoins)}</p>
    </div>
    <div class="grid">
      <a class="game" href="/games">🎮<br>GAMES</a>
      <a class="game" href="/account">👤<br>ACCOUNT</a>
      <a class="game" href="/history">📜<br>HISTORY</a>
      ${u.role === "admin" ? '<a class="game" href="/admin">👑<br>ADMIN PANEL</a>' : ""}
    </div>
  `, u));
});

// ACCOUNT
app.get("/account", auth, (req, res) => {
  const u = currentUser(req);

  res.send(page("Account", `
    <div class="card">
      <h2>MY ACCOUNT</h2>
      <p>Username: <b>${clean(u.username)}</b></p>
      <p>Game ID: <b class="gold">${clean(u.gameId)}</b></p>
      <p>Mobile: ${clean(u.mobile || "Not added")}</p>
      <p>Email: ${clean(u.email || "Not added")}</p>
      <p>Main Coins: ${money(u.coins)}</p>
      <p>Bonus Coins: ${money(u.bonusCoins)}</p>
      <p>VIP Level: Bronze</p>
      <p class="muted">Phone verification is not enabled in this first version.</p>
    </div>
  `, u));
});

// GAMES - DEMO HUB
app.get("/games", auth, (req, res) => {
  const u = currentUser(req);
  const games = [
    ["🎰", "Royal Slot"],
    ["🚀", "Rocket Crash"],
    ["🎡", "Royal Roulette"],
    ["🃏", "Blackjack 21"],
    ["♦️", "Baccarat"],
    ["💎", "Mega Plinko"],
    ["⛏️", "Treasure Mines"],
    ["🥊", "Boxing Champion"],
    ["⚽", "Football Champion"],
    ["🏏", "Cricket Super Over"]
  ];

  res.send(page("Games", `
    <div class="card">
      <h2>PREMIUM GAME ARENA</h2>
      <p class="muted">Demo game area. Animated game mechanics will be added in the next phase.</p>
      <p>Main Coins: <b class="gold">${money(u.coins)}</b></p>
    </div>
    <div class="grid">
      ${games.map(g => `<div class="game">${g[0]}<br>${g[1]}<p class="small">COMING SOON</p></div>`).join("")}
    </div>
  `, u));
});

// TRANSACTION HISTORY
app.get("/history", auth, (req, res) => {
  const u = currentUser(req);
  const rows = db.transactions
    .filter(t => t.userId === u.id)
    .slice(0, 100)
    .map(t => `<tr>
      <td>${clean(t.type)}</td>
      <td>${money(t.amount)}</td>
      <td>${clean(t.note)}</td>
      <td>${new Date(t.date).toLocaleString()}</td>
    </tr>`).join("");

  res.send(page("History", `
    <div class="card">
      <h2>TRANSACTION HISTORY</h2>
      <div class="tablewrap"><table>
        <tr><th>TYPE</th><th>COINS</th><th>DETAILS</th><th>DATE</th></tr>
        ${rows || "<tr><td colspan='4'>No transactions yet.</td></tr>"}
      </table></div>
    </div>
  `, u));
});

// ADMIN PANEL
app.get("/admin", auth, admin, (req, res) => {
  const users = db.users.filter(u => u.role !== "admin");

  const rows = users.map(u => `
    <tr>
      <td>${clean(u.username)}<br><span class="muted">${clean(u.gameId)}</span></td>
      <td>${money(u.coins)}</td>
      <td>${u.blocked ? "BLOCKED" : "ACTIVE"}</td>
      <td>
        <form method="post" action="/admin/coins">
          <input type="hidden" name="id" value="${clean(u.id)}">
          <input name="amount" type="number" min="1" max="1000000" placeholder="Coins" required>
          <select name="action">
            <option value="add">ADD</option>
            <option value="remove">REMOVE</option>
          </select>
          <button>UPDATE</button>
        </form>
        <form method="post" action="/admin/block">
          <input type="hidden" name="id" value="${clean(u.id)}">
          <button class="${u.blocked ? "" : "danger"}">
            ${u.blocked ? "UNBLOCK" : "BLOCK"}
          </button>
        </form>
      </td>
    </tr>
  `).join("");

  res.send(page("Admin", `
    <div class="card">
      <h2>👑 SUPER ADMIN PANEL</h2>
      <div class="grid">
        <div class="game">TOTAL USERS<br><h2>${users.length}</h2></div>
        <div class="game">TRANSACTIONS<br><h2>${db.transactions.length}</h2></div>
      </div>
    </div>
    <div class="card">
      <h2>USER MANAGEMENT</h2>
      <div class="tablewrap"><table>
        <tr><th>USER</th><th>COINS</th><th>STATUS</th><th>CONTROL</th></tr>
        ${rows || "<tr><td colspan='4'>No users registered.</td></tr>"}
      </table></div>
    </div>
  `, currentUser(req)));
});

// ADMIN COIN CONTROL
app.post("/admin/coins", auth, admin, (req, res) => {
  const target = db.users.find(u => u.id === req.body.id && u.role !== "admin");
  const amount = Number(req.body.amount);
  const action = req.body.action;

  if (!target || !Number.isSafeInteger(amount) || amount < 1 || amount > 1000000) {
    return res.status(400).send("Invalid user or coin amount.");
  }

  ensureFields(target);

  if (action === "add") {
    target.coins += amount;
    addTransaction(target.id, "ADMIN_ADD", amount, "Virtual coins granted by admin");
  } else if (action === "remove") {
    if (target.coins < amount) return res.status(400).send("Insufficient balance.");
    target.coins -= amount;
    addTransaction(target.id, "ADMIN_REMOVE", -amount, "Virtual coins adjusted by admin");
  } else {
    return res.status(400).send("Invalid action.");
  }

  saveDB();
  res.redirect("/admin");
});

// ADMIN BLOCK / UNBLOCK
app.post("/admin/block", auth, admin, (req, res) => {
  const target = db.users.find(u => u.id === req.body.id && u.role !== "admin");
  if (!target) return res.status(404).send("User not found.");

  target.blocked = !target.blocked;
  saveDB();
  res.redirect("/admin");
});

// HEALTH CHECK
app.get("/health", (req, res) => {
  res.json({ status: "ok", app: "BD VIP GAMING" });
});

// START
setupAdmin().then(() => {
  app.listen(PORT, () => {
    console.log("BD VIP GAMING running on port", PORT);
  });
}).catch(error => {
  console.error("Startup error:", error);
  process.exit(1);
});
