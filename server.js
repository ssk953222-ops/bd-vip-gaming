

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
  console.error("Set ADMIN_PASSWORD and SESSION_SECRET in Render environment.");
}

app.use(session({
  secret: SESSION_SECRET || crypto.randomBytes(32).toString("hex"),
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 24 * 60 * 60 * 1000
  }
}));

const DATA_DIR = process.env.DATA_DIR || __dirname;
const DB_FILE = path.join(DATA_DIR, "bdvip-data.json");

function loadDB() {
  try {
    if (fs.existsSync(DB_FILE)) {
      return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    }
  } catch (e) {
    console.error("Database read error:", e);
  }

  return {
    users: [],
    transactions: [],
    settings: {
      siteName: "BD VIP GAMING",
      primary: "#f5c451",
      background: "#090b13",
      accent: "#9c55ff",
      welcome: "WELCOME TO BD VIP GAMING"
    }
  };
}

let db = loadDB();

function saveDB() {
  const temp = DB_FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(db, null, 2));
  fs.renameSync(temp, DB_FILE);
}

const games = [
  ["Neon Slots", "🎰", "Slots"],
  ["Royal Spin", "👑", "Slots"],
  ["Lucky Wheel", "🎡", "Arcade"],
  ["Diamond Dice", "🎲", "Dice"],
  ["Rocket Run", "🚀", "Arcade"],
  ["Mines Quest", "💣", "Arcade"],
  ["Golden Plinko", "🟡", "Arcade"],
  ["Card Master", "🃏", "Cards"],
  ["Blackjack Table", "♠️", "Cards"],
  ["Royal Poker", "♦️", "Cards"],
  ["Lucky 7", "🍀", "Slots"],
  ["Treasure Hunt", "💎", "Arcade"],
  ["Dragon Spin", "🐉", "Slots"],
  ["Star Crash", "⭐", "Arcade"],
  ["Magic Dice", "🎲", "Dice"],
  ["Jungle Quest", "🌴", "Arcade"],
  ["Mega Wheel", "🎯", "Arcade"],
  ["Mystic Cards", "🪄", "Cards"],
  ["Fire Slots", "🔥", "Slots"],
  ["Diamond Rush", "💠", "Arcade"]
];

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  }[c]));
}

function money(n) {
  return Number(n || 0).toLocaleString("en-US");
}

function userById(id) {
  return db.users.find(u => u.id === id);
}

function currentUser(req) {
  return req.session.userId ? userById(req.session.userId) : null;
}

function isAdmin(req) {
  return req.session.isAdmin === true;
}

function page(title, content, user = null) {
  const s = db.settings;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | ${esc(s.siteName)}</title>
<style>
:root {
 --gold:${esc(s.primary)};
 --bg:${esc(s.background)};
 --accent:${esc(s.accent)};
 --panel:#151927;
 --muted:#9ca6ba;
}
*{box-sizing:border-box}
body{
 margin:0;background:radial-gradient(ellipse at top,#202039 0%,var(--bg) 60%);
 color:#fff;font-family:Arial,sans-serif;min-height:100vh
}
a{color:var(--gold);text-decoration:none}
header{
 padding:16px;display:flex;align-items:center;justify-content:space-between;
 gap:10px;border-bottom:1px solid #ffffff18;background:#090b13dd;
 position:sticky;top:0;z-index:5;backdrop-filter:blur(12px)
}
.brand{font-weight:900;color:var(--gold);letter-spacing:1px}
nav{display:flex;gap:12px;flex-wrap:wrap;font-size:13px}
main{width:min(1100px,94%);margin:22px auto 60px}
.hero{
 padding:28px 18px;text-align:center;border:1px solid #f5c45155;
 border-radius:22px;background:linear-gradient(135deg,#25203b,#111827);
 box-shadow:0 0 35px #f5c45113;overflow:hidden
}
.hero h1{color:var(--gold);font-size:clamp(25px,6vw,42px);margin:8px}
.hero p{color:var(--muted)}
.card{
 background:linear-gradient(145deg,#1a2030,#111522);
 border:1px solid #ffffff15;border-radius:17px;padding:18px;
 box-shadow:0 12px 30px #0004
}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:13px}
.game{
 min-height:155px;text-align:center;position:relative;overflow:hidden;
 transition:.25s;cursor:pointer
}
.game:hover{transform:translateY(-5px);border-color:var(--gold);box-shadow:0 0 24px #f5c45130}
.game .emoji{font-size:42px;display:block;margin:8px;animation:float 2.5s ease-in-out infinite}
@keyframes float{0%,100%{transform:translateY(0) rotate(-3deg)}50%{transform:translateY(-8px) rotate(3deg)}}
button,.btn{
 display:inline-block;border:0;border-radius:10px;padding:12px 17px;
 background:linear-gradient(135deg,var(--gold),#ff9e35);
 color:#17120a;font-weight:800;cursor:pointer;margin:4px
}
button:hover,.btn:hover{filter:brightness(1.1)}
input,select{
 width:100%;padding:13px;margin:7px 0 14px;border-radius:9px;
 border:1px solid #ffffff25;background:#0b1020;color:white
}
label{font-size:13px;color:var(--muted)}
h2,h3{color:var(--gold)}
.muted{color:var(--muted);font-size:13px}
.balance{font-size:27px;color:var(--gold);font-weight:900}
.row{display:flex;gap:12px;flex-wrap:wrap}
.row>*{flex:1}
table{width:100%;border-collapse:collapse;font-size:13px}
td,th{padding:11px 7px;border-bottom:1px solid #ffffff18;text-align:left}
.notice{padding:12px;border-radius:10px;background:#ffffff0c;margin:12px 0}
.good{color:#70e6a1}.bad{color:#ff8585}
footer{text-align:center;color:var(--muted);padding:25px;font-size:12px}
.small{font-size:12px}
.game-screen{text-align:center;padding:25px 12px}
.reel{font-size:55px;letter-spacing:8px;margin:25px 0;min-height:75px}
@media(max-width:520px){header{align-items:flex-start;flex-direction:column}.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
</head>
<body>
<header>
 <div class="brand">💎 ${esc(s.siteName)}</div>
 <nav>
  <a href="/">Home</a>
  ${user ? `<a href="/dashboard">Dashboard</a><a href="/games">Games</a><a href="/wallet">Wallet</a><a href="/history">History</a><a href="/logout">Logout</a>` : `<a href="/login">Login</a><a href="/register">Register</a>`}
  ${isAdminFromPage(user) ? `<a href="/admin">Admin</a>` : ""}
 </nav>
</header>
<main>${content}</main>
<footer>BD VIP GAMING • Virtual coins only • Play responsibly</footer>
</body></html>`;
}

function isAdminFromPage(user) {
  return user && user.role === "admin";
}

function requireLogin(req, res, next) {
  if (!currentUser(req)) return res.redirect("/login");
  next();
}

function requireAdmin(req, res, next) {
  if (!isAdmin(req)) return res.redirect("/admin/login");
  next();
}

function addTransaction(userId, type, amount, note) {
  db.transactions.unshift({
    id: crypto.randomUUID(),
    userId,
    type,
    amount,
    note,
    date: new Date().toISOString()
  });
}

function notice(message, good = true) {
  return `<div class="notice ${good ? "good" : "bad"}">${esc(message)}</div>`;
}

app.get("/", (req, res) => {
  const u = currentUser(req);
  res.send(page("Home", `
  <section class="hero">
   <div style="font-size:48px;animation:float 3s infinite">🌹</div>
   <h1>${esc(db.settings.welcome)}</h1>
   <p>Enter the world of premium virtual gaming.</p>
   ${u ? `<a class="btn" href="/dashboard">ENTER GAME LOBBY</a>` : `<a class="btn" href="/register">CREATE ACCOUNT</a> <a class="btn" href="/login">LOGIN</a>`}
  </section>
  <h2>✨ Premium Game Collection</h2>
  <div class="grid">${games.slice(0, 8).map((g, i) => `
   <a class="card game" href="${u ? "/games" : "/login"}">
    <span class="emoji">${g[1]}</span><b>${esc(g[0])}</b>
    <p class="muted">${esc(g[2])}</p>
   </a>`).join("")}
  </div>
  <div class="notice">This platform uses virtual coins only. Coins have no cash value and cannot be exchanged for money.</div>
  `, u));
});

app.get("/register", (req, res) => {
  res.send(page("Register", `
  <div class="card" style="max-width:470px;margin:auto">
   <h2>CREATE ACCOUNT</h2>
   <form method="post" action="/register">
    <label>Username</label><input name="username" minlength="3" maxlength="24" required>
    <label>Mobile number (no OTP)</label><input name="mobile" maxlength="20" required>
    <label>Password</label><input type="password" name="password" minlength="8" required>
    <label>Referral ID (optional)</label><input name="referral" placeholder="Optional referral username">
    <button type="submit">CREATE ACCOUNT</button>
   </form>
   <p class="muted">Already registered? <a href="/login">Login here</a></p>
  </div>
  `));
});

app.post("/register", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const mobile = String(req.body.mobile || "").trim();
  const password = String(req.body.password || "");
  const referral = String(req.body.referral || "").trim();

  if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) {
    return res.send(page("Register", notice("Username must be 3-24 letters, numbers or underscores.", false)));
  }
  if (mobile.length < 6 || mobile.length > 20 || password.length < 8) {
    return res.send(page("Register", notice("Enter a valid mobile number and password of at least 8 characters.", false)));
  }
  if (db.users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
    return res.send(page("Register", notice("Username already exists.", false)));
  }
  if (db.users.some(u => u.mobile === mobile)) {
    return res.send(page("Register", notice("Mobile number already registered.", false)));
  }

  const user = {
    id: crypto.randomUUID(),
    username,
    mobile,
    password: await bcrypt.hash(password, 12),
    coins: 100,
    role: "user",
    vip: "Bronze",
    blocked: false,
    referral: null,
    referredBy: null,
    createdAt: new Date().toISOString(),
    lastDaily: null
  };

  if (referral) {
    const refUser = db.users.find(u => u.username.toLowerCase() === referral.toLowerCase());
    if (refUser && refUser.username.toLowerCase() !== username.toLowerCase()) {
      user.referredBy = refUser.id;
      refUser.coins += 25;
      addTransaction(refUser.id, "Referral bonus", 25, "New user referral");
    }
  }

  db.users.push(user);
  addTransaction(user.id, "Welcome bonus", 100, "New account bonus");
  saveDB();

  req.session.userId = user.id;
  res.redirect("/dashboard");
});

app.get("/login", (req, res) => {
  res.send(page("Login", `
  <div class="card" style="max-width:440px;margin:auto">
   <h2>USER LOGIN</h2>
   <form method="post" action="/login">
    <label>Username</label><input name="username" required>
    <label>Password</label><input type="password" name="password" required>
    <button>LOGIN</button>
   </form>
   <p class="muted">New here? <a href="/register">Create account</a></p>
  </div>`));
});

app.post("/login", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");
  const user = db.users.find(u => u.username.toLowerCase() === username.toLowerCase());

  if (!user || user.blocked || !(await bcrypt.compare(password, user.password))) {
    return res.send(page("Login", notice("Incorrect login details or account blocked.", false)));
  }

  req.session.regenerate(err => {
    if (err) return res.status(500).send("Session error");
    req.session.userId = user.id;
    res.redirect("/dashboard");
  });
});

app.get("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/"));
});

app.get("/dashboard", requireLogin, (req, res) => {
  const u = currentUser(req);
  const history = db.transactions.filter(t => t.userId === u.id).slice(0, 5);
  res.send(page("Dashboard", `
  <section class="hero">
   <h1>WELCOME, ${esc(u.username)}</h1>
   <p>Your virtual gaming dashboard</p>
   <div class="balance">🪙 ${money(u.coins)} COINS</div>
   <p>VIP Level: ${esc(u.vip)}</p>
  </section>
  <div class="grid" style="margin-top:16px">
   <a class="card" href="/games"><h3>🎮 Games</h3><p class="muted">Explore 20 games</p></a>
   <a class="card" href="/wallet"><h3>💰 Wallet</h3><p class="muted">View virtual coin balance</p></a>
   <a class="card" href="/history"><h3>📜 History</h3><p class="muted">View coin activity</p></a>
   <div class="card"><h3>👑 VIP</h3><p>${esc(u.vip)}</p></div>
  </div>
  <div class="card" style="margin-top:16px">
   <h3>🎁 Daily Bonus</h3>
   <p class="muted">Claim 20 free virtual coins once every day.</p>
   <form method="post" action="/daily"><button>CLAIM DAILY BONUS</button></form>
  </div>
  <div class="card" style="margin-top:16px">
   <h3>Recent Activity</h3>
   ${history.map(t => `<p class="muted">${esc(t.type)} · ${money(t.amount)} coins</p>`).join("") || "<p>No activity yet.</p>"}
  </div>
  `, u));
});

app.post("/daily", requireLogin, (req, res) => {
  const u = currentUser(req);
  const today = new Date().toISOString().slice(0, 10);
  if (u.lastDaily === today) return res.redirect("/dashboard");
  u.lastDaily = today;
  u.coins += 20;
  addTransaction(u.id, "Daily bonus", 20, "Daily virtual coin bonus");
  saveDB();
  res.redirect("/dashboard");
});

app.get("/games", requireLogin, (req, res) => {
  const u = currentUser(req);
  res.send(page("Games", `
  <section class="hero">
   <h1>💎 PREMIUM GAME LOBBY</h1>
   <div class="balance">${money(u.coins)} COINS</div>
   <p>Choose a game and play with virtual coins.</p>
  </section>
  <div class="grid" style="margin-top:18px">
  ${games.map((g, i) => `
   <a class="card game" href="/game/${i}">
    <span class="emoji">${g[1]}</span>
    <b>${esc(g[0])}</b>
    <p class="muted">${esc(g[2])}</p>
    <span class="small">PLAY NOW →</span>
   </a>`).join("")}
  </div>
  `, u));
});

app.get("/game/:id", requireLogin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || !games[id]) return res.redirect("/games");
  const u = currentUser(req);
  const g = games[id];

  res.send(page(g[0], `
  <div class="card game-screen">
   <div style="font-size:52px">${g[1]}</div>
   <h2>${esc(g[0])}</h2>
   <div class="balance">${money(u.coins)} COINS</div>
   <div class="reel" id="reel">✨ 🎮 ✨</div>
   <form method="post" action="/play/${id}">
    <label>Choose virtual coin amount (10-10000)</label>
    <input type="number" name="bet" min="10" max="10000" value="10" required>
    <button type="submit">PLAY ROUND</button>
   </form>
   <p class="muted">This demo game uses a random result. A win returns 2x the virtual coin stake; a loss consumes the stake.</p>
   <a href="/games">← Back to games</a>
  </div>
  <script>
   const reel=document.getElementById("reel");
   const icons=["🎰","💎","⭐","🍀","🔥","👑","🎲"];
   setInterval(()=>{reel.textContent=icons[Math.floor(Math.random()*icons.length)]+" "+icons[Math.floor(Math.random()*icons.length)]+" "+icons[Math.floor(Math.random()*icons.length)]},500);
  </script>
  `, u));
});

app.post("/play/:id", requireLogin, (req, res) => {
  const id = Number(req.params.id);
  const u = currentUser(req);
  if (!Number.isInteger(id) || !games[id]) return res.redirect("/games");

  const bet = Number(req.body.bet);
  if (!Number.isSafeInteger(bet) || bet < 10 || bet > 10000) {
    return res.send(page("Game", notice("Bet must be between 10 and 10000 coins.", false), u));
  }
  if (bet > u.coins) {
    return res.send(page("Game", notice("Not enough virtual coins.", false), u));
  }

  // Secure random result; administrators cannot set or alter individual outcomes.
  const win = crypto.randomInt(0, 100) < 45;
  u.coins -= bet;
  let net = -bet;

  if (win) {
    const payout = bet * 2;
    u.coins += payout;
    net = bet;
  }

  addTransaction(u.id, win ? "Game win" : "Game loss", net, games[id][0]);
  saveDB();

  res.send(page("Game Result", `
  <div class="card game-screen">
   <div style="font-size:65px">${win ? "🏆" : "🎮"}</div>
   <h1 class="${win ? "good" : "bad"}">${win ? "YOU WON!" : "ROUND OVER"}</h1>
   <h2>${esc(games[id][0])}</h2>
   <p>${win ? "Virtual coins returned: " + money(bet * 2) : "Virtual coins used: " + money(bet)}</p>
   <div class="balance">Balance: ${money(u.coins)}</div>
   <a class="btn" href="/game/${id}">PLAY AGAIN</a>
   <a class="btn" href="/games">GAME LOBBY</a>
  </div>`, u));
});

app.get("/wallet", requireLogin, (req, res) => {
  const u = currentUser(req);
  res.send(page("Wallet", `
  <div class="card">
   <h2>🪙 VIRTUAL COIN WALLET</h2>
   <div class="balance">${money(u.coins)} COINS</div>
   <p class="muted">These coins are for entertainment inside this demo platform only. They have no cash value.</p>
   <a class="btn" href="/history">VIEW HISTORY</a>
  </div>`, u));
});

app.get("/history", requireLogin, (req, res) => {
  const u = currentUser(req);
  const list = db.transactions.filter(t => t.userId === u.id).slice(0, 100);
  res.send(page("History", `
  <div class="card">
   <h2>📜 COIN HISTORY</h2>
   <table><tr><th>Activity</th><th>Coins</th><th>Date</th></tr>
   ${list.map(t => `<tr><td>${esc(t.type)}<br><span class="muted">${esc(t.note)}</span></td><td>${money(t.amount)}</td><td>${esc(new Date(t.date).toLocaleDateString())}</td></tr>`).join("")}
   </table>
  </div>`, u));
});

// ADMIN LOGIN
app.get("/admin/login", (req, res) => {
  res.send(page("Admin Login", `
  <div class="card" style="max-width:440px;margin:auto">
   <h2>🔐 ADMIN LOGIN</h2>
   <form method="post" action="/admin/login">
    <label>Admin username</label><input name="username" required>
    <label>Admin password</label><input type="password" name="password" required>
    <button>LOGIN AS ADMIN</button>
   </form>
  </div>`));
});

app.post("/admin/login", (req, res) => {
  const username = String(req.body.username || "");
  const password = String(req.body.password || "");

  if (!ADMIN_PASSWORD ||
      username !== ADMIN_USERNAME ||
      password !== ADMIN_PASSWORD) {
    return res.send(page("Admin Login", notice("Invalid admin login.", false)));
  }

  req.session.regenerate(err => {
    if (err) return res.status(500).send("Session error");
    req.session.isAdmin = true;
    req.session.adminName = ADMIN_USERNAME;
    res.redirect("/admin");
  });
});

app.get("/admin/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/"));
});

app.get("/admin", requireAdmin, (req, res) => {
  res.send(page("Admin Panel", `
  <section class="hero">
   <h1>👑 ADMIN CONTROL PANEL</h1>
   <p>Welcome ${esc(ADMIN_USERNAME)}</p>
   <div class="balance">${db.users.length} USERS</div>
  </section>
  <div class="grid" style="margin-top:15px">
   <div class="card"><h3>Users</h3><div class="balance">${db.users.length}</div></div>
   <div class="card"><h3>Total Transactions</h3><div class="balance">${db.transactions.length}</div></div>
  </div>
  <div class="card" style="margin-top:15px">
   <h2>👥 USER MANAGEMENT</h2>
   <table><tr><th>User</th><th>Coins</th><th>Action</th></tr>
   ${db.users.map(u => `<tr>
    <td>${esc(u.username)}<br><span class="muted">${esc(u.mobile)}</span><br><span class="small">${u.blocked ? "BLOCKED" : "ACTIVE"}</span></td>
    <td>${money(u.coins)}</td>
    <td>
     <form method="post" action="/admin/coins">
      <input type="hidden" name="id" value="${esc(u.id)}">
      <input type="number" name="amount" placeholder="+/- coins" required>
      <input name="note" placeholder="Reason (optional)">
      <button>Add / Remove</button>
     </form>
     <form method="post" action="/admin/block">
      <input type="hidden" name="id" value="${esc(u.id)}">
      <button>${u.blocked ? "Unblock" : "Block"}</button>
     </form>
    </td>
   </tr>`).join("")}
   </table>
  </div>
  <div class="card" style="margin-top:15px">
   <h2>🎨 GLOBAL THEME SETTINGS</h2>
   <p class="muted">Saved changes will appear for all visitors.</p>
   <form method="post" action="/admin/theme">
    <label>Website name</label><input name="siteName" value="${esc(db.settings.siteName)}" required>
    <label>Welcome text</label><input name="welcome" value="${esc(db.settings.welcome)}" required>
    <label>Gold / Primary color</label><input name="primary" type="color" value="${esc(db.settings.primary)}">
    <label>Background color</label><input name="background" type="color" value="${esc(db.settings.background)}">
    <label>Accent color</label><input name="accent" type="color" value="${esc(db.settings.accent)}">
    <button>SAVE GLOBAL THEME</button>
   </form>
  </div>
  <p><a href="/admin/logout">Admin logout</a></p>
  `));
});

app.post("/admin/coins", requireAdmin, (req, res) => {
  const u = userById(String(req.body.id || ""));
  const amount = Number(req.body.amount);
  if (!u || !Number.isSafeInteger(amount) || amount === 0 || Math.abs(amount) > 1000000) {
    return res.redirect("/admin");
  }
  if (u.coins + amount < 0) return res.redirect("/admin");

  u.coins += amount;
  addTransaction(u.id, "Admin coin adjustment", amount,
    String(req.body.note || "Admin adjustment").slice(0, 100));
  saveDB();
  res.redirect("/admin");
});

app.post("/admin/block", requireAdmin, (req, res) => {
  const u = userById(String(req.body.id || ""));
  if (u) {
    u.blocked = !u.blocked;
    saveDB();
  }
  res.redirect("/admin");
});

app.post("/admin/theme", requireAdmin, (req, res) => {
  const validColor = v => /^#[0-9a-fA-F]{6}$/.test(String(v || ""));
  const { primary, background, accent } = req.body;

  if (validColor(primary)) db.settings.primary = primary;
  if (validColor(background)) db.settings.background = background;
  if (validColor(accent)) db.settings.accent = accent;

  db.settings.siteName = String(req.body.siteName || "BD VIP GAMING").slice(0, 40);
  db.settings.welcome = String(req.body.welcome || "WELCOME TO BD VIP GAMING").slice(0, 80);
  saveDB();
  res.redirect("/admin");
});

app.use((req, res) => {
  res.status(404).send(page("Not Found", `
   <div class="card"><h2>404 - Page not found</h2><a href="/">Go home</a></div>
  `, currentUser(req)));
});

app.listen(PORT, () => {
  console.log("BD VIP GAMING running on port " + PORT);
});
