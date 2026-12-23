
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
const SESSION_SECRET = process.env.SESSION_SECRET;

if (!ADMIN_PASSWORD || !SESSION_SECRET) {
  throw new Error("Set ADMIN_PASSWORD and SESSION_SECRET in Render.");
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

const DATA_FILE = path.join(__dirname, "bdvip-data.json");

function loadDB() {
  if (!fs.existsSync(DATA_FILE)) {
    return {
      users: [],
      transactions: [],
      referrals: [],
      requests: [],
      gamesHistory: []
    };
  }

  const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));

  for (const key of [
    "users", "transactions", "referrals",
    "requests", "gamesHistory"
  ]) {
    if (!Array.isArray(data[key])) data[key] = [];
  }

  return data;
}

const db = loadDB();

function save() {
  const temp = DATA_FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(db, null, 2));
  fs.renameSync(temp, DATA_FILE);
}

function id() {
  return crypto.randomBytes(16).toString("hex");
}

function gameId() {
  let code;
  do {
    code = String(100000 + crypto.randomInt(900000));
  } while (db.users.some(u => u.gameId === code));
  return code;
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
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
  if (!u || !u.admin) return res.status(403).send("Access denied");
  next();
}

function transaction(user, type, amount, note) {
  db.transactions.push({
    id: id(),
    userId: user.id,
    username: user.username,
    type,
    amount,
    note,
    date: new Date().toISOString()
  });
}

function page(title, content, user = null) {
  const nav = user ? `
    <nav>
      <a href="/dashboard">HOME</a>
      <a href="/games">GAMES</a>
      <a href="/account">ACCOUNT</a>
      <a href="/history">HISTORY</a>
      ${user.admin ? '<a href="/admin">ADMIN</a>' : ""}
      <a href="/logout">LOGOUT</a>
    </nav>` : `
    <nav><a href="/login">LOGIN</a><a href="/register">REGISTER</a></nav>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHTML(title)} | BD VIP GAMING</title>
<style>
*{box-sizing:border-box}
body{
 margin:0;background:#080b13;color:#fff;
 font-family:Arial,sans-serif;
}
header{
 padding:22px 12px;text-align:center;
 background:linear-gradient(120deg,#171b2c,#080b13);
 border-bottom:1px solid #9e7b2b;
}
header h1{color:#f5cf68;letter-spacing:2px;margin:0}
nav{
 display:flex;gap:9px;justify-content:center;
 flex-wrap:wrap;padding:14px;
 background:#111625;
}
a{color:#f5cf68;text-decoration:none}
nav a{
 padding:9px 12px;border:1px solid #705923;
 border-radius:8px;font-size:12px;
}
main{max-width:1000px;margin:22px auto;padding:12px}
.card{
 background:linear-gradient(145deg,#171e30,#101522);
 border:1px solid #594922;border-radius:16px;
 padding:20px;margin:14px 0;
 box-shadow:0 8px 25px #0008;
}
h2,h3{color:#f5cf68}
input,select{
 width:100%;padding:13px;margin:8px 0 15px;
 background:#080d18;color:white;
 border:1px solid #69572d;border-radius:8px;
}
button{
 background:linear-gradient(120deg,#f5d47a,#b88b32);
 color:#16110a;border:0;padding:12px 17px;
 border-radius:8px;font-weight:bold;cursor:pointer;
 margin:4px;
}
button.secondary{background:#25344e;color:white}
button.danger{background:#8d2929;color:white}
.muted{color:#aeb8c9;font-size:13px}
.grid{
 display:grid;grid-template-columns:repeat(2,minmax(0,1fr));
 gap:12px;
}
.game{
 min-height:140px;display:flex;flex-direction:column;
 justify-content:center;align-items:center;text-align:center;
 background:linear-gradient(145deg,#202b43,#101522);
 border:1px solid #8d7135;border-radius:14px;
 padding:15px;transition:.2s;
}
.game:hover{transform:translateY(-4px);border-color:#ffe18b}
.game .emoji{font-size:36px;margin-bottom:10px}
.stat{color:#f5cf68;font-size:23px;font-weight:bold}
label{color:#e6d6a8}
table{width:100%;border-collapse:collapse;font-size:13px}
td,th{padding:10px;border-bottom:1px solid #343c4d;text-align:left}
footer{text-align:center;color:#8490a3;padding:25px}
@media(min-width:650px){.grid{grid-template-columns:repeat(3,1fr)}}
</style>
</head>
<body>
<header><h1>👑 BD VIP GAMING</h1><p>PREMIUM VIRTUAL GAME LOUNGE</p></header>
${nav}
<main>${content}</main>
<footer>BD VIP GAMING · Virtual Coins Only</footer>
</body></html>`;
}

function errorPage(message) {
  return page("Notice", `
    <div class="card">
      <h2>NOTICE</h2>
      <p>${escapeHTML(message)}</p>
      <a href="javascript:history.back()">Go Back</a>
    </div>`);
}

function ensureUserFields(u) {
  if (typeof u.coins !== "number") u.coins = 0;
  if (typeof u.bonusCoins !== "number") u.bonusCoins = 0;
  if (!Array.isArray(u.paymentAccounts)) u.paymentAccounts = [];
  if (typeof u.phoneVerified !== "boolean") u.phoneVerified = false;
  if (typeof u.wageredCoins !== "number") u.wageredCoins = 0;
}

db.users.forEach(ensureUserFields);

async function setupAdmin() {
  let a = db.users.find(u =>
    u.admin || u.username.toLowerCase() === ADMIN.toLowerCase()
  );

  const hash = await bcrypt.hash(ADMIN_PASSWORD, 12);

  if (!a) {
    a = {
      id: id(),
      username: ADMIN,
      mobile: "",
      password: hash,
      coins: 0,
      bonusCoins: 0,
      admin: true,
      gameId: "000000",
      phoneVerified: true,
      wageredCoins: 0,
      paymentAccounts: [],
      created: new Date().toISOString()
    };
    db.users.push(a);
  } else {
    a.admin = true;
    a.password = hash;
  }

  save();
}

const GAMES = [
  ["slot", "Royal Slot", "🎰"],
  ["crash", "Rocket Crash", "🚀"],
  ["roulette", "Royal Roulette", "🎡"],
  ["blackjack", "Blackjack 21", "🃏"],
  ["baccarat", "Baccarat", "♦️"],
  ["plinko", "Mega Plinko", "🔮"],
  ["mines", "Treasure Mines", "💎"],
  ["boxing", "Boxing Champion", "🥊"],
  ["football", "Football Champion", "⚽"],
  ["cricket", "Cricket Super Over", "🏏"]
];

app.get("/", (req, res) => res.redirect(
  currentUser(req) ? "/dashboard" : "/login"
));

app.get("/register", (req, res) => {
  res.send(page("Register", `
  <div class="card">
    <h2>CREATE YOUR ACCOUNT</h2>
    <form method="post" action="/register">
      <label>Username</label>
      <input name="username" minlength="3" maxlength="24" required>
      <label>Mobile Number</label>
      <input name="mobile" inputmode="numeric"
        pattern="01[3-9][0-9]{8}" maxlength="11" required>
      <label>Password</label>
      <input type="password" name="password" minlength="8" required>
      <label>Referral ID (Optional)</label>
      <input name="referral" inputmode="numeric"
        pattern="[0-9]{6}" maxlength="6"
        placeholder="Leave blank if you don't have one">
      <p class="muted">Referral ID is optional.</p>
      <button type="submit">CREATE ACCOUNT</button>
    </form>
    <p class="muted">100 virtual welcome coins.</p>
    <a href="/login">Member Login</a>
  </div>`));
});

app.post("/register", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const mobile = String(req.body.mobile || "").trim();
  const password = String(req.body.password || "");
  const referralCode = String(req.body.referral || "").trim();

  if (!/^[a-zA-Z0-9_]{3,24}$/.test(username) ||
      !/^01[3-9][0-9]{8}$/.test(mobile) ||
      password.length < 8) {
    return res.status(400).send(errorPage("Invalid registration information."));
  }

  if (username.toLowerCase() === ADMIN.toLowerCase() ||
      db.users.some(u =>
        u.username.toLowerCase() === username.toLowerCase() ||
        u.mobile === mobile
      )) {
    return res.status(409).send(errorPage("Username or mobile already exists."));
  }

  let referrer = null;

  if (referralCode) {
    if (!/^[0-9]{6}$/.test(referralCode)) {
      return res.status(400).send(errorPage("Referral ID must contain 6 digits."));
    }
    referrer = db.users.find(u => !u.admin && u.gameId === referralCode);
    if (!referrer) {
      return res.status(400).send(errorPage("Invalid referral ID."));
    }
  }

  const u = {
    id: id(),
    username,
    mobile,
    password: await bcrypt.hash(password, 12),
    coins: 100,
    bonusCoins: 0,
    admin: false,
    gameId: gameId(),
    phoneVerified: false,
    wageredCoins: 0,
    referredBy: referrer ? referrer.id : null,
    paymentAccounts: [],
    created: new Date().toISOString()
  };

  db.users.push(u);
  transaction(u, "WELCOME", 100, "Welcome virtual coins");

  if (referrer) {
    db.referrals.push({
      id: id(),
      referrerId: referrer.id,
      referredUserId: u.id,
      referredUsername: u.username,
      status: "WAITING_FOR_VERIFICATION",
      wagered: 0,
      bonus: 1000,
      date: new Date().toISOString()
    });
  }

  save();
  req.session.regenerate(err => {
    if (err) return res.status(500).send("Session error");
    req.session.userId = u.id;
    res.redirect("/account");
  });
});

app.get("/login", (req, res) => {
  res.send(page("Login", `
  <div class="card">
    <h2>MEMBER LOGIN</h2>
    <form method="post" action="/login">
      <label>Username</label><input name="username" required>
      <label>Password</label><input type="password" name="password" required>
      <button>LOGIN</button>
    </form>
    <a href="/register">Create Account</a>
  </div>`));
});

app.post("/login", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");
  const u = db.users.find(x =>
    x.username.toLowerCase() === username.toLowerCase()
  );

  if (!u || !(await bcrypt.compare(password, u.password))) {
    return res.status(401).send(errorPage("Wrong username or password."));
  }

  req.session.regenerate(err => {
    if (err) return res.status(500).send("Session error");
    req.session.userId = u.id;
    res.redirect(u.admin ? "/admin" : "/dashboard");
  });
});

app.get("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/login"));
});

app.get("/dashboard", auth, (req, res) => {
  const u = currentUser(req);
  res.send(page("Home", `
  <div class="card">
    <h2>WELCOME, ${escapeHTML(u.username)}</h2>
    <p>Your Game ID: <strong>${escapeHTML(u.gameId)}</strong></p>
    <p>Virtual Coin Balance</p>
    <div class="stat">${u.coins.toLocaleString()}</div>
    <a href="/games"><button>ENTER GAME LOUNGE</button></a>
    <a href="/account"><button class="secondary">MY ACCOUNT</button></a>
  </div>
  <div class="card">
    <h3>PREMIUM GAME LOUNGE</h3>
    <p>10 animated virtual games are ready.</p>
  </div>`, u));
});

app.get("/account", auth, (req, res) => {
  const u = currentUser(req);
  res.send(page("Account", `
  <div class="card">
    <h2>MY ACCOUNT</h2>
    <p>Username: ${escapeHTML(u.username)}</p>
    <p>Mobile: ${escapeHTML(u.mobile)}</p>
    <p>Game ID: ${escapeHTML(u.gameId)}</p>
    <p>Phone verified: ${u.phoneVerified ? "YES" : "NO"}</p>
    <div class="stat">${u.coins.toLocaleString()} coins</div>
  </div>
  <div class="card">
    <h3>REFERRAL</h3>
    <p>Share your Game ID: ${escapeHTML(u.gameId)}</p>
    <p class="muted">Referral rewards are subject to verification and admin review.</p>
  </div>`, u));
});

app.get("/games", auth, (req, res) => {
  const u = currentUser(req);
  const cards = GAMES.map(g => `
    <a class="game" href="/play/${g[0]}">
      <div class="emoji">${g[2]}</div>
      <h3>${g[1]}</h3>
      <span class="muted">PLAY WITH VIRTUAL COINS</span>
    </a>`).join("");

  res.send(page("Games", `
    <div class="card">
      <h2>PREMIUM GAME LOUNGE</h2>
      <p>Balance: <strong>${u.coins.toLocaleString()} coins</strong></p>
      <div class="grid">${cards}</div>
    </div>`, u));
});

function calculateGame(key, stake) {
  let win = false;
  let multiplier = 0;

  switch (key) {
    case "slot":
      win = crypto.randomInt(100) < 38;
      multiplier = win ? [1.5, 2, 3, 5][crypto.randomInt(4)] : 0;
      break;
    case "crash":
      win = crypto.randomInt(100) < 55;
      multiplier = win ? [1.2, 1.5, 2, 3][crypto.randomInt(4)] : 0;
      break;
    case "roulette":
      win = crypto.randomInt(100) < 35;
      multiplier = win ? 2 : 0;
      break;
    case "blackjack":
      win = crypto.randomInt(100) < 42;
      multiplier = win ? 2 : 0;
      break;
    case "baccarat":
      win = crypto.randomInt(100) < 45;
      multiplier = win ? 1.9 : 0;
      break;
    case "plinko":
      win = crypto.randomInt(100) < 45;
      multiplier = win ? [1.2, 1.5, 2, 4][crypto.randomInt(4)] : 0;
      break;
    case "mines":
      win = crypto.randomInt(100) < 45;
      multiplier = win ? 2 : 0;
      break;
    case "boxing":
    case "football":
    case "cricket":
      win = crypto.randomInt(100) < 45;
      multiplier = win ? 2 : 0;
      break;
    default:
      throw new Error("Unknown game");
  }

  return {
    win,
    payout: win ? Math.floor(stake * multiplier) : 0,
    multiplier
  };
}

app.get("/play/:game", auth, (req, res) => {
  const u = currentUser(req);
  const g = GAMES.find(x => x[0] === req.params.game);
  if (!g) return res.status(404).send(errorPage("Game not found."));

  res.send(page(g[1], `
  <div class="card">
    <h2>${g[2]} ${g[1]}</h2>
    <p>Balance: <strong>${u.coins.toLocaleString()} coins</strong></p>
    <form method="post" action="/play/${g[0]}">
      <label>Bet Amount (10 - 10000 virtual coins)</label>
      <input type="number" name="stake" min="10" max="10000"
        step="1" required>
      <button type="submit">PLAY NOW</button>
    </form>
    <p class="muted">This is a virtual-coin game only. No real-money payout.</p>
    <a href="/games">Back to Games</a>
  </div>`, u));
});

app.post("/play/:game", auth, (req, res) => {
  const u = currentUser(req);
  const key = req.params.game;
  const g = GAMES.find(x => x[0] === key);
  const stake = Number(req.body.stake);

  if (!g) return res.status(404).send(errorPage("Game not found."));
  if (!Number.isSafeInteger(stake) || stake < 10 || stake > 10000) {
    return res.status(400).send(errorPage("Bet must be 10 to 10000 coins."));
  }
  if (u.coins < stake) {
    return res.status(400).send(errorPage("Not enough virtual coins."));
  }

  const result = calculateGame(key, stake);
  u.coins -= stake;
  u.coins += result.payout;
  u.wageredCoins += stake;

  transaction(u, "GAME_BET", -stake, g[1] + " bet");
  if (result.payout) {
    transaction(u, "GAME_WIN", result.payout, g[1] + " virtual coin win");
  }

  db.gamesHistory.push({
    id: id(),
    userId: u.id,
    game: g[1],
    stake,
    payout: result.payout,
    result: result.win ? "WIN" : "LOSS",
    multiplier: result.multiplier,
    date: new Date().toISOString()
  });

  save();

  res.send(page(g[1] + " Result", `
  <div class="card">
    <h2>${result.win ? "🎉 YOU WIN!" : "BETTER LUCK NEXT TIME"}</h2>
    <div class="stat">${result.win ? "+" : "-"}${result.win ? result.payout - stake : stake} coins</div>
    <p>Bet: ${stake} coins</p>
    <p>Returned: ${result.payout} coins</p>
    <p>Balance: <strong>${u.coins.toLocaleString()} coins</strong></p>
    <a href="/play/${key}"><button>PLAY AGAIN</button></a>
    <a href="/games"><button class="secondary">ALL GAMES</button></a>
  </div>`, u));
});

app.get("/history", auth, (req, res) => {
  const u = currentUser(req);
  const rows = db.gamesHistory
    .filter(x => x.userId === u.id)
    .slice(-50).reverse()
    .map(x => `<tr>
      <td>${escapeHTML(x.game)}</td>
      <td>${x.stake}</td>
      <td>${x.payout}</td>
      <td>${escapeHTML(x.result)}</td>
      <td>${new Date(x.date).toLocaleString()}</td>
    </tr>`).join("");

  res.send(page("History", `
  <div class="card">
    <h2>GAME HISTORY</h2>
    <table>
      <tr><th>Game</th><th>Bet</th><th>Returned</th><th>Result</th><th>Date</th></tr>
      ${rows || "<tr><td colspan='5'>No games played yet.</td></tr>"}
    </table>
  </div>`, u));
});

app.get("/admin", auth, admin, (req, res) => {
  const users = db.users.filter(u => !u.admin);
  const rows = users.map(u => `
    <tr>
      <td>${escapeHTML(u.username)}</td>
      <td>${escapeHTML(u.mobile || "")}</td>
      <td>${u.coins}</td>
      <td>
        <form method="post" action="/admin/coins">
          <input type="hidden" name="userId" value="${escapeHTML(u.id)}">
          <input type="number" name="amount" placeholder="+/- coins" required>
          <button>UPDATE</button>
        </form>
      </td>
    </tr>`).join("");

  res.send(page("Admin", `
  <div class="card">
    <h2>👑 SUPER ADMIN PANEL</h2>
    <p>Total members: ${users.length}</p>
    <table>
      <tr><th>User</th><th>Mobile</th><th>Coins</th><th>Coin Control</th></tr>
      ${rows || "<tr><td colspan='4'>No users yet.</td></tr>"}
    </table>
  </div>
  <div class="card">
    <h3>Recent Transactions</h3>
    <p>Total transactions: ${db.transactions.length}</p>
    <a href="/admin/transactions">View transactions</a>
  </div>`, currentUser(req)));
});

app.post("/admin/coins", auth, admin, (req, res) => {
  const user = db.users.find(u =>
    u.id === String(req.body.userId || "") && !u.admin
  );
  const amount = Number(req.body.amount);

  if (!user || !Number.isSafeInteger(amount) ||
      amount === 0 || Math.abs(amount) > 1000000) {
    return res.status(400).send(errorPage("Invalid coin adjustment."));
  }
  if (user.coins + amount < 0) {
    return res.status(400).send(errorPage("Balance cannot be negative."));
  }

  user.coins += amount;
  transaction(user, "ADMIN_ADJUSTMENT", amount, "Admin coin adjustment");
  save();
  res.redirect("/admin");
});

app.get("/admin/transactions", auth, admin, (req, res) => {
  const rows = db.transactions.slice(-100).reverse().map(t => `
    <tr>
      <td>${escapeHTML(t.username)}</td>
      <td>${escapeHTML(t.type)}</td>
      <td>${t.amount}</td>
      <td>${escapeHTML(t.note)}</td>
      <td>${new Date(t.date).toLocaleString()}</td>
    </tr>`).join("");

  res.send(page("Transactions", `
    <div class="card">
      <h2>TRANSACTION HISTORY</h2>
      <table>
        <tr><th>User</th><th>Type</th><th>Amount</th><th>Note</th><th>Date</th></tr>
        ${rows || "<tr><td colspan='5'>No transactions.</td></tr>"}
      </table>
    </div>`, currentUser(req)));
});

app.use((req, res) => {
  res.status(404).send(errorPage("Page not found."));
});

setupAdmin().then(() => {
  app.listen(PORT, () => {
    console.log("BD VIP GAMING running on port " + PORT);
  });
}).catch(err => {
  console.error("Startup failed:", err);
  process.exit(1);
});

