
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
  throw new Error("ADMIN_PASSWORD and SESSION_SECRET are required.");
}

const FILE = path.join(__dirname, "bdvip-data.json");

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

let db = {
  users: [],
  requests: [],
  transactions: [],
  channels: { bKash: "", Nagad: "", Rocket: "" },
  gamesEnabled: {},
  referrals: [],
  otpRequests: []
};

if (fs.existsSync(FILE)) {
  db = JSON.parse(fs.readFileSync(FILE, "utf8"));
}

db.users ||= [];
db.requests ||= [];
db.transactions ||= [];
db.channels ||= db.settings?.channels || {
  bKash: "", Nagad: "", Rocket: ""
};
db.gamesEnabled ||= {};
db.referrals ||= [];
db.otpRequests ||= [];

function save() {
  const tmp = FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, FILE);
}

function id() {
  return crypto.randomBytes(16).toString("hex");
}

function gameId() {
  let n;
  do {
    n = String(crypto.randomInt(100000, 1000000));
  } while (db.users.some(u => u.gameId === n));
  return n;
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

function admin(req, res, next) {
  const u = me(req);
  if (!u || !u.admin) return res.redirect("/admin/login");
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

function safeCoins(u) {
  u.coins = Math.max(0, Number(u.coins) || 0);
  u.bonusCoins = Math.max(0, Number(u.bonusCoins) || 0);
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
  if (db.gamesEnabled[i] === undefined) db.gamesEnabled[i] = true;
});

for (const u of db.users) {
  safeCoins(u);
  u.paymentAccounts ||= [];
  u.wageredCoins ||= 0;
  u.phoneVerified ??= !!u.admin;
  u.gameId ||= u.admin ? "000000" : gameId();
  u.bonusCoins ||= 0;
}

function page(title, body, u = null) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#08080d">
<title>${esc(title)} | BD VIP GAMING</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:radial-gradient(ellipse at 50% -15%,#49351b,transparent 45%),#08080d;color:#fff;font-family:Arial,sans-serif;min-height:100vh}
header{position:sticky;top:0;z-index:10;background:#0b0b11f5;border-bottom:1px solid #9d7538;padding:14px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.brand{font-size:21px;font-weight:1000;color:#f5ca72;text-shadow:0 0 15px #bd8c35}
nav{display:flex;gap:7px;flex-wrap:wrap}
nav a{font-size:11px;font-weight:bold;padding:9px 10px;border:1px solid #49402e;border-radius:20px;color:#f5d99e}
main{max-width:1050px;margin:auto;padding:15px}
h1,h2,h3{color:#f5ca72}
.hero{text-align:center;padding:30px 15px;border:1px solid #b98b3e;border-radius:20px;background:linear-gradient(140deg,#171722,#392918,#10131d);box-shadow:0 0 25px #a8792630}
.card{background:linear-gradient(145deg,#20202a,#111119);border:1px solid #66502b;border-radius:16px;padding:17px;margin:13px 0;box-shadow:0 7px 22px #0005}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px}
input,select{width:100%;padding:13px;margin:7px 0 13px;background:#090e18;color:white;border:1px solid #65512e;border-radius:9px}
button,.btn{display:inline-block;padding:12px 17px;border:0;border-radius:10px;background:linear-gradient(110deg,#a87823,#f4d98c);color:#17120a;font-weight:bold;cursor:pointer;text-decoration:none}
.red{background:#9b3030;color:white}
.coin{font-size:28px;color:#39c9ff;font-weight:bold}
.bonus{color:#39df91;font-weight:bold}
.muted{color:#aeb6c3;font-size:13px;line-height:1.6}
.game{text-align:center;min-height:135px;transition:.2s}
.game:hover{transform:translateY(-4px);border-color:#f5ca72;box-shadow:0 0 20px #d5a64235}
.emoji{font-size:40px;display:block;animation:float 2s infinite ease-in-out}
@keyframes float{50%{transform:translateY(-8px) rotate(5deg)}}
table{width:100%;border-collapse:collapse;overflow-wrap:anywhere;font-size:13px}
td,th{padding:10px;border-bottom:1px solid #444;text-align:left}
th{color:#f5ca72}
footer{text-align:center;color:#888;padding:25px}
@media(max-width:500px){header{flex-direction:column}.grid{grid-template-columns:repeat(2,minmax(0,1fr))}nav{justify-content:center}nav a{font-size:10px;padding:8px}}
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
<a href="/admin/login">ADMIN</a>
`}
</nav>
</header>
<main>${body}</main>
<footer>👑 BD VIP GAMING · PREMIUM VIRTUAL GAME LOUNGE</footer>
</body>
</html>`;
}

function errorPage(msg) {
  return page("Notice", `<div class="card">${esc(msg)}<p><a href="javascript:history.back()">Go Back</a></p></div>`);
}

async function setupAdmin() {
  let u = db.users.find(x =>
    x.username.toLowerCase() === ADMIN.toLowerCase()
  );
  const hash = await bcrypt.hash(ADMIN_PASSWORD, 12);

  if (!u) {
    u = {
      id: id(), username: ADMIN, password: hash,
      coins: 0, bonusCoins: 0, admin: true,
      phoneVerified: true, paymentAccounts: [],
      gameId: "000000", created: new Date().toISOString()
    };
    db.users.push(u);
  } else {
    u.password = hash;
    u.admin = true;
    u.phoneVerified = true;
  }
  save();
}

// HOME
app.get("/", (req, res) => {
  res.redirect(me(req) ? "/dashboard" : "/login");
});

// REGISTRATION
app.get("/register", (req, res) => {
  res.send(page("Register", `
  <div class="card">
  <h2>CREATE YOUR ACCOUNT</h2>
  <form method="post">
  <label>Username</label><input name="username" minlength="3" maxlength="24" required>
  <label>Mobile Number</label><input name="mobile" inputmode="numeric" pattern="01[3-9][0-9]{8}" maxlength="11" required>
  <label>Password</label><input type="password" name="password" minlength="8" required>
  <label>Referral ID (Optional)</label><input name="referral" inputmode="numeric" pattern="[0-9]{6}" maxlength="6">
  <button>REGISTER</button>
  </form>
  <p class="muted">New accounts receive 100 virtual welcome coins. Phone verification is required for referral rewards.</p>
  <a href="/login">Member Login</a>
  </div>`));
});

app.post("/register", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const mobile = String(req.body.mobile || "").trim();
  const password = String(req.body.password || "");
  const referralCode = String(req.body.referral || "").trim();

  if (!/^[a-zA-Z0-9_]{3,24}$/.test(username) ||
      !/^01[3-9][0-9]{8}$/.test(mobile) || password.length < 8) {
    return res.status(400).send(errorPage("Invalid registration information."));
  }

  if (username.toLowerCase() === ADMIN.toLowerCase() ||
      db.users.some(u => u.username.toLowerCase() === username.toLowerCase() || u.mobile === mobile)) {
    return res.status(409).send(errorPage("Username or mobile already exists."));
  }

  let referrer = null;
  if (referralCode) {
    referrer = db.users.find(u => !u.admin && u.gameId === referralCode);
    if (!referrer) return res.status(400).send(errorPage("Invalid Referral ID."));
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

// LOGIN
app.get("/login", (req, res) => {
  res.send(page("Login", `
  <div class="card"><h2>MEMBER LOGIN</h2>
  <form method="post">
  <label>Username or Mobile</label><input name="identity" required>
  <label>Password</label><input type="password" name="password" required>
  <button>LOGIN</button>
  </form>
  <a href="/register">Create Account</a>
  </div>`));
});

app.post("/login", async (req, res) => {
  const identity = String(req.body.identity || "").toLowerCase();
  const password = String(req.body.password || "");
  const u = db.users.find(x =>
    x.username.toLowerCase() === identity || x.mobile === identity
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

// ADMIN LOGIN
app.get("/admin/login", (req, res) => {
  res.send(page("Admin Login", `
  <div class="card"><h2>👑 SUPER ADMIN LOGIN</h2>
  <form method="post">
  <label>Admin ID</label><input name="identity" value="${esc(ADMIN)}" required>
  <label>Password</label><input type="password" name="password" required>
  <button>ADMIN LOGIN</button>
  </form></div>`));
});

app.post("/admin/login", async (req, res) => {
  const identity = String(req.body.identity || "").trim();
  const password = String(req.body.password || "");
  const u = db.users.find(x =>
    x.username.toLowerCase() === ADMIN.toLowerCase() && x.admin
  );

  if (identity.toLowerCase() !== ADMIN.toLowerCase() ||
      !u || !(await bcrypt.compare(password, u.password))) {
    return res.status(401).send(errorPage("Wrong Admin ID or Password."));
  }

  req.session.regenerate(err => {
    if (err) return res.status(500).send("Session error");
    req.session.userId = u.id;
    res.redirect("/admin");
  });
});

// DASHBOARD
app.get("/dashboard", auth, (req, res) => {
  const u = me(req);
  res.send(page("Home", `
  <div class="hero">
  <h1>WELCOME TO BD VIP GAMING</h1>
  <p class="muted">PREMIUM VIRTUAL GAME LOUNGE</p>
  <p>MEMBER: ${esc(u.username)}</p>
  <p>GAME ID: <b>${esc(u.gameId)}</b></p>
  <div class="coin">🪙 ${u.coins.toLocaleString()} COINS</div>
  <p class="bonus">Bonus Coins: ${u.bonusCoins.toLocaleString()}</p>
  </div>
  <div class="grid">
  <a class="card btn" href="/games">🎮 GAME LOBBY</a>
  <a class="card btn" href="/wallet">💳 WALLET CENTER</a>
  <a class="card btn" href="/account">👤 MY ACCOUNT</a>
  <a class="card btn" href="/history">📜 HISTORY</a>
  </div>
  <div class="card">
  <h2>🎁 SHARE YOUR GAME ID</h2>
  <p>Your Referral ID: <b>${esc(u.gameId)}</b></p>
  <p class="muted">A successful verified referral may earn 1,000 virtual bonus coins after review.</p>
  <button onclick="navigator.clipboard.writeText('${esc(u.gameId)}').then(()=>alert('Game ID copied'))">SHARE / COPY MY GAME ID</button>
  </div>
  `, u));
});

// ACCOUNT
app.get("/account", auth, (req, res) => {
  const u = me(req);
  res.send(page("Account", `
  <div class="card">
  <h2>MY ACCOUNT</h2>
  <p>Username: ${esc(u.username)}</p>
  <p>Game / Referral ID: <b>${esc(u.gameId)}</b></p>
  <p>Mobile: ${esc(u.mobile || "")}</p>
  <p>Phone Verification: ${u.phoneVerified ? '<span class="bonus">VERIFIED</span>' : '<span style="color:#ffbd66">NOT VERIFIED</span>'}</p>
  <p class="coin">${u.coins.toLocaleString()} Coins</p>
  <p class="bonus">Bonus: ${u.bonusCoins.toLocaleString()}</p>
  </div>
  ${!u.phoneVerified ? `
  <div class="card">
  <h2>PHONE OTP VERIFICATION</h2>
  <p class="muted">SMS gateway must be configured before OTP delivery can work.</p>
  <form method="post" action="/phone/send-otp"><button>SEND OTP</button></form>
  <form method="post" action="/phone/verify-otp">
  <label>Six-digit OTP</label><input name="otp" inputmode="numeric" maxlength="6" required>
  <button>VERIFY PHONE</button>
  </form>
  </div>` : ""}
  <div class="card">
  <h2>ADD PAYMENT ACCOUNT DETAILS</h2>
  <p class="muted">These are contact details only, not payment processing.</p>
  <form method="post" action="/account/add">
  <select name="provider"><option>bKash</option><option>Nagad</option><option>Rocket</option></select>
  <input name="holder" placeholder="Account Holder Name" maxlength="60" required>
  <input name="number" placeholder="Mobile Number" pattern="01[3-9][0-9]{8}" maxlength="11" required>
  <button>SUBMIT FOR REVIEW</button>
  </form>
  ${(u.paymentAccounts || []).map(a => `<p>${esc(a.provider)} · ${esc(a.holder)} · ${esc(a.number)} · ${esc(a.status)}</p>`).join("")}
  </div>
  `, u));
});

// OTP: provider-specific API adapter required.
// Configure SMS_API_URL and SMS_API_TOKEN for your chosen provider.
app.post("/phone/send-otp", auth, async (req, res) => {
  const u = me(req);
  if (u.phoneVerified) return res.redirect("/account");

  if (!process.env.SMS_API_URL || !process.env.SMS_API_TOKEN) {
    return res.status(503).send(errorPage("SMS gateway is not configured. Phone verification is not available yet."));
  }

  const recent = db.otpRequests.find(x =>
    x.userId === u.id && Date.now() - new Date(x.created).getTime() < 60000
  );
  if (recent) return res.status(429).send(errorPage("Please wait before requesting another OTP."));

  const code = String(crypto.randomInt(100000, 1000000));
  const hash = crypto.createHash("sha256").update(code + SECRET).digest("hex");

  try {
    const response = await fetch(process.env.SMS_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + process.env.SMS_API_TOKEN
      },
      body: JSON.stringify({
        to: u.mobile,
        message: "Your BD VIP GAMING verification code is " + code
      })
    });

    if (!response.ok) {
      return res.status(502).send(errorPage("SMS provider rejected the request. Check provider API configuration."));
    }

    db.otpRequests = db.otpRequests.filter(x => x.userId !== u.id);
    db.otpRequests.push({
      userId: u.id,
      hash,
      expires: Date.now() + 5 * 60 * 1000,
      attempts: 0,
      created: new Date().toISOString()
    });
    save();
    res.redirect("/account");
  } catch {
    res.status(502).send(errorPage("Could not contact SMS provider."));
  }
});

app.post("/phone/verify-otp", auth, (req, res) => {
  const u = me(req);
  const code = String(req.body.otp || "");
  const record = db.otpRequests.find(x => x.userId === u.id);

  if (!record || !/^[0-9]{6}$/.test(code) ||
      Date.now() > record.expires || record.attempts >= 5) {
    return res.status(400).send(errorPage("OTP expired or unavailable. Request a new code."));
  }

  record.attempts++;
  const hash = crypto.createHash("sha256").update(code + SECRET).digest("hex");

  if (hash !== record.hash) {
    save();
    return res.status(400).send(errorPage("Incorrect OTP."));
  }

  u.phoneVerified = true;
  db.otpRequests = db.otpRequests.filter(x => x.userId !== u.id);

  const ref = db.referrals.find(x =>
    x.referredUserId === u.id && x.status === "WAITING_FOR_VERIFICATION"
  );
  if (ref) ref.status = "WAITING_FOR_GAMEPLAY";

  save();
  res.redirect("/account");
});

// ADD PAYMENT ACCOUNT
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
    status: "PENDING", created: new Date().toISOString()
  });
  save();
  res.redirect("/account");
});

// GAMES
app.get("/games", auth, (req, res) => {
  const u = me(req);
  res.send(page("Games", `
  <h2>🎮 PREMIUM GAME LOBBY</h2>
  <p class="coin">${u.coins.toLocaleString()} COINS</p>
  <div class="grid">
  ${games.map((g, i) => db.gamesEnabled[i] ? `
  <a class="card game" href="/play/${i}">
  <span class="emoji">${g[1]}</span><b>${g[0]}</b>
  <p class="muted">PLAY NOW</p></a>` : "").join("")}
  </div>`, u));
});

app.get("/play/:game", auth, (req, res) => {
  const u = me(req);
  const i = Number(req.params.game);
  const g = games[i];
  if (!g || !db.gamesEnabled[i]) return res.status(404).send("Game unavailable");

  res.send(page(g[0], `
  <div class="card" style="text-align:center">
  <h2>${g[1]} ${g[0]}</h2>
  <div class="emoji" style="font-size:75px">${g[1]}</div>
  <p class="coin">${u.coins.toLocaleString()} COINS</p>
  <form method="post">
  <label>Virtual Coin Play Amount (10–10000)</label>
  <input type="number" name="bet" min="10" max="10000" required>
  <button>PLAY ROUND</button>
  </form>
  <p class="muted">Virtual entertainment only. No cash value or cash payout.</p>
  </div>`, u));
});

app.post("/play/:game", auth, (req, res) => {
  const u = me(req);
  const i = Number(req.params.game);
  const g = games[i];
  const bet = Number(req.body.bet);

  if (!g || !db.gamesEnabled[i] ||
      !Number.isSafeInteger(bet) || bet < 10 || bet > 10000) {
    return res.status(400).send(errorPage("Invalid game or amount."));
  }
  if (u.coins < bet) return res.status(400).send(errorPage("Not enough coins."));

  u.coins -= bet;
  u.wageredCoins = (Number(u.wageredCoins) || 0) + bet;

  // Referral qualification tracks virtual gameplay only.
  const referral = db.referrals.find(r =>
    r.referredUserId === u.id &&
    ["WAITING_FOR_GAMEPLAY", "WAITING_FOR_ADMIN"].includes(r.status)
  );
  if (referral) {
    referral.wagered = (Number(referral.wagered) || 0) + bet;
    if (u.phoneVerified && referral.wagered >= 3000) {
      referral.status = "WAITING_FOR_ADMIN";
    }
  }

  const win = crypto.randomInt(100) < 35;
  const prize = win ? bet * 2 : 0;
  u.coins += prize;

  transaction(u, win ? "GAME WIN" : "GAME LOSS", win ? prize - bet : -bet, g[0]);
  save();

  res.send(page("Game Result", `
  <div class="card" style="text-align:center">
  <h2>${win ? "🎉 YOU WIN!" : "TRY AGAIN!"}</h2>
  <div class="emoji">${g[1]}</div>
  <h2>${win ? "+" + prize : "-" + bet} Coins</h2>
  <p class="coin">Balance: ${u.coins.toLocaleString()}</p>
  <p class="muted">Referral qualifying gameplay: ${referral ? referral.wagered : 0} / 3000 virtual coins</p>
  <a class="btn" href="/play/${i}">PLAY AGAIN</a>
  <a class="btn" href="/games">GAMES</a>
  </div>`, u));
});

// WALLET
app.get("/wallet", auth, (req, res) => {
  const u = me(req);
  const packages = [100, 200, 300, 500, 1000, 2000, 3000, 5000, 10000, 25000];

  res.send(page("Wallet", `
  <div class="card">
  <h2>MY VIRTUAL WALLET</h2>
  <p class="coin">${u.coins.toLocaleString()} COINS</p>
  <p class="bonus">Bonus Coins: ${u.bonusCoins.toLocaleString()}</p>
  </div>
  <div class="card">
  <h2>VIRTUAL COIN REQUEST</h2>
  <p class="muted">Select a package. Admin review is required before coins are credited.</p>
  <div class="grid">
  ${packages.map(n => `<button type="button" onclick="document.getElementById('amount').value='${n}'">${n.toLocaleString()} Coins</button>`).join("")}
  </div>
  <form method="post" action="/wallet/deposit">
  <label>Coin Package</label>
  <input id="amount" type="number" name="amount" min="100" max="25000" required>
  <label>Transaction Reference (if applicable)</label>
  <input name="reference" minlength="4" maxlength="80" required>
  <button>SUBMIT REQUEST</button>
  </form>
  <p class="muted">Package bonus: 100 coins receives 50 bonus coins. Other packages receive 100% bonus coins. This is a virtual coin record only; the app does not process or verify payments.</p>
  </div>
  <div class="card">
  <h2>COIN RETURN REQUEST</h2>
  <form method="post" action="/wallet/cashout">
  <label>Coin Amount</label>
  <input type="number" name="amount" min="1" max="${u.coins}" required>
  <label>Game ID</label><input name="gameId" minlength="2" maxlength="80" required>
  <button>SUBMIT VIRTUAL COIN REQUEST</button>
  </form>
  <p class="muted">Virtual coin adjustment only. No money withdrawal.</p>
  </div>
  <div class="card"><h2>MY REQUESTS</h2>
  ${db.requests.filter(r => r.userId === u.id).map(r => `<p>${esc(r.type)} · ${r.amount} coins · ${esc(r.status)}</p>`).join("") || "No requests"}
  </div>`, u));
});

app.post("/wallet/deposit", auth, (req, res) => {
  const u = me(req);
  const amount = Number(req.body.amount);
  const reference = String(req.body.reference || "").trim();

  if (![100,200,300,500,1000,2000,3000,5000,10000,25000].includes(amount) ||
      reference.length < 4 || reference.length > 80) {
    return res.status(400).send(errorPage("Invalid coin package or reference."));
  }

  if (db.requests.some(r => r.type === "DEPOSIT" &&
      String(r.reference).toLowerCase() === reference.toLowerCase())) {
    return res.status(409).send(errorPage("Reference already submitted."));
  }

  const bonus = amount === 100 ? 50 : amount;
  db.requests.unshift({
    id: id(), type: "DEPOSIT", userId: u.id,
    username: u.username, amount, bonus, reference,
    status: "PENDING", date: new Date().toISOString()
  });
  save();
  res.redirect("/wallet");
});

app.post("/wallet/cashout", auth, (req, res) => {
  const u = me(req);
  const amount = Number(req.body.amount);
  const gameIdValue = String(req.body.gameId || "").trim();

  if (!Number.isSafeInteger(amount) || amount < 1 ||
      amount > u.coins || gameIdValue.length < 2 || gameIdValue.length > 80) {
    return res.status(400).send(errorPage("Invalid virtual coin request."));
  }

  db.requests.unshift({
    id: id(), type: "COIN_RETURN", userId: u.id,
    username: u.username, amount, gameId: gameIdValue,
    status: "PENDING", date: new Date().toISOString()
  });
  save();
  res.redirect("/wallet");
});

// HISTORY
app.get("/history", auth, (req, res) => {
  const u = me(req);
  const rows = db.transactions.filter(t => t.userId === u.id).slice(0, 100)
    .map(t => `<tr><td>${esc(t.type)}</td><td>${t.amount}</td><td>${esc(t.note)}</td><td>${new Date(t.date).toLocaleString()}</td></tr>`).join("");

  res.send(page("History", `
  <div class="card"><h2>TRANSACTION HISTORY</h2>
  <table><tr><th>Type</th><th>Coins</th><th>Details</th><th>Date</th></tr>
  ${rows || "<tr><td colspan='4'>No transactions</td></tr>"}
  </table></div>`, u));
});

// ADMIN DASHBOARD
app.get("/admin", admin, (req, res) => {
  const users = db.users.filter(x => !x.admin);
  const pending = db.requests.filter(r => r.status === "PENDING").length;

  res.send(page("Admin Panel", `
  <div class="hero">
  <h1>👑 BD2281 SUPER ADMIN</h1>
  <p>Total Users: ${users.length}</p>
  <p>Pending Requests: ${pending}</p>
  <p>Pending Referrals: ${db.referrals.filter(r => r.status === "WAITING_FOR_ADMIN").length}</p>
  </div>

  <div class="card"><h2>PAYMENT CONTACT SETTINGS</h2>
  <form method="post" action="/admin/channels">
  ${["bKash","Nagad","Rocket"].map(p => `<label>${p}</label><input name="${p}" value="${esc(db.channels[p] || "")}" pattern="01[3-9][0-9]{8}" maxlength="11">`).join("")}
  <button>SAVE CONTACTS</button>
  </form></div>

  <div class="card"><h2>USER COIN CONTROL</h2>
  <form method="post" action="/admin/coins">
  <select name="userId">${users.map(x => `<option value="${esc(x.id)}">${esc(x.username)} (${x.coins})</option>`).join("")}</select>
  <input type="number" name="amount" min="1" max="1000000" placeholder="Coin amount" required>
  <select name="action"><option value="add">ADD</option><option value="remove">REMOVE</option></select>
  <input name="note" maxlength="100" placeholder="Reason" required>
  <button>UPDATE COINS</button>
  </form></div>

  <div class="card"><h2>REFERRAL CONTROL</h2>
  <p class="muted">Reward: 1,000 virtual bonus coins. Qualification: phone OTP verified + 3,000 virtual gameplay coins + admin approval.</p>
  ${db.referrals.map(r => {
    const referrer = db.users.find(x => x.id === r.referrerId);
    return `<div class="card">
    <b>Referrer:</b> ${esc(referrer?.username || "Unknown")}<br>
    <b>New member:</b> ${esc(r.referredUsername)}<br>
    <b>Gameplay:</b> ${Number(r.wagered || 0)} / 3000<br>
    <b>Status:</b> ${esc(r.status)}
    ${r.status === "WAITING_FOR_ADMIN" ? `
    <form method="post" action="/admin/referral/${encodeURIComponent(r.id)}/approve"><button>APPROVE 1000 BONUS</button></form>
    <form method="post" action="/admin/referral/${encodeURIComponent(r.id)}/reject"><button class="red">REJECT</button></form>` : ""}
    </div>`;
  }).join("") || "No referrals"}
  </div>

  <div class="card"><h2>DEPOSIT & COIN REQUESTS</h2>
  ${db.requests.map(r => `<div class="card">
  <b>${esc(r.username)}</b> · ${esc(r.type)}
  <p>Coins: ${r.amount} · Bonus: ${r.bonus || 0}</p>
  <p>${esc(r.reference || r.gameId || "")}</p>
  <b>${esc(r.status)}</b>
  ${r.status === "PENDING" ? `
  <form method="post" action="/admin/requests/${encodeURIComponent(r.id)}/approve"><button>APPROVE</button></form>
  <form method="post" action="/admin/requests/${encodeURIComponent(r.id)}/reject"><button class="red">REJECT</button></form>` : ""}
  </div>`).join("") || "No requests"}
  </div>

  <div class="card"><h2>GAME CONTROL</h2>
  ${games.map((g,i) => `<form method="post" action="/admin/games/${i}/toggle">${g[1]} ${g[0]} — ${db.gamesEnabled[i] ? "ON" : "OFF"} <button>${db.gamesEnabled[i] ? "DISABLE" : "ENABLE"}</button></form>`).join("")}
  </div>

  <div class="card"><h2>ALL USERS</h2>
  <table><tr><th>User</th><th>Game ID</th><th>Mobile</th><th>Verified</th><th>Coins</th><th>Wagered</th></tr>
  ${users.map(x => `<tr><td>${esc(x.username)}</td><td>${esc(x.gameId)}</td><td>${esc(x.mobile || "")}</td><td>${x.phoneVerified ? "YES" : "NO"}</td><td>${x.coins}</td><td>${x.wageredCoins || 0}</td></tr>`).join("")}
  </table></div>
  <a class="btn" href="/logout">ADMIN LOGOUT</a>
  `));
});

// ADMIN CONTACTS
app.post("/admin/channels", admin, (req, res) => {
  for (const p of ["bKash","Nagad","Rocket"]) {
    const n = String(req.body[p] || "").trim();
    if (n && !/^01[3-9][0-9]{8}$/.test(n)) {
      return res.status(400).send(errorPage("Invalid " + p + " number."));
    }
    db.channels[p] = n;
  }
  save();
  res.redirect("/admin");
});

// ADMIN COINS
app.post("/admin/coins", admin, (req, res) => {
  const u = db.users.find(x => x.id === req.body.userId && !x.admin);
  const amount = Number(req.body.amount);
  const action = req.body.action;
  const note = String(req.body.note || "").trim();

  if (!u || !Number.isSafeInteger(amount) || amount < 1 ||
      amount > 1000000 || !["add","remove"].includes(action)) {
    return res.status(400).send(errorPage("Invalid coin update."));
  }
  if (action === "remove" && u.coins < amount) {
    return res.status(400).send(errorPage("Insufficient balance."));
  }

  u.coins += action === "add" ? amount : -amount;
  transaction(u, action === "add" ? "ADMIN ADD" : "ADMIN REMOVE",
    action === "add" ? amount : -amount, note);
  save();
  res.redirect("/admin");
});

// ADMIN REQUEST REVIEW
app.post("/admin/requests/:id/:decision", admin, (req, res) => {
  const r = db.requests.find(x => x.id === req.params.id);
  const decision = req.params.decision;

  if (!r || r.status !== "PENDING" ||
      !["approve","reject"].includes(decision)) {
    return res.status(400).send(errorPage("Request already reviewed."));
  }

  const u = db.users.find(x => x.id === r.userId && !x.admin);
  if (!u) return res.status(404).send(errorPage("User not found."));

  if (decision === "approve") {
    if (r.type === "DEPOSIT") {
      const bonus = Number(r.bonus) || 0;
      u.coins += r.amount;
      u.bonusCoins += bonus;
      transaction(u, "COIN PACKAGE", r.amount, "Approved package");
      if (bonus) transaction(u, "PACKAGE BONUS", bonus, "Package bonus");
    } else if (r.type === "COIN_RETURN") {
      if (u.coins < r.amount) return res.status(400).send(errorPage("Insufficient balance."));
      u.coins -= r.amount;
      transaction(u, "COIN RETURN", -r.amount, "Game ID " + r.gameId);
    } else {
      return res.status(400).send(errorPage("Unknown request."));
    }
    r.status = "APPROVED";
  } else {
    r.status = "REJECTED";
  }

  r.reviewedAt = new Date().toISOString();
  save();
  res.redirect("/admin");
});

// ADMIN REFERRAL APPROVAL
app.post("/admin/referral/:id/:decision", admin, (req, res) => {
  const r = db.referrals.find(x => x.id === req.params.id);
  const decision = req.params.decision;

  if (!r || r.status !== "WAITING_FOR_ADMIN" ||
      !["approve","reject"].includes(decision)) {
    return res.status(400).send(errorPage("Referral is not eligible or already reviewed."));
  }

  const referred = db.users.find(x => x.id === r.referredUserId);
  const referrer = db.users.find(x => x.id === r.referrerId);

  if (!referred || !referrer || !referred.phoneVerified ||
      Number(r.wagered) < 3000) {
    return res.status(400).send(errorPage("Referral qualification not complete."));
  }

  if (decision === "approve") {
    const alreadyRewarded = db.referrals.some(x =>
      x.id !== r.id && x.referrerId === r.referrerId &&
      x.referredUserId === r.referredUserId && x.status === "APPROVED"
    );
    if (alreadyRewarded) return res.status(409).send(errorPage("Referral already rewarded."));

    // Avoid multiple rewards for the same verified phone.
    const duplicatePhoneReward = db.referrals.some(x => {
      if (x.id === r.id || x.status !== "APPROVED") return false;
      const other = db.users.find(y => y.id === x.referredUserId);
      return other && other.mobile === referred.mobile;
    });
    if (duplicatePhoneReward) return res.status(409).send(errorPage("This phone has already received a referral reward."));

    // One reward per recorded device identifier; no covert fingerprinting.
    const device = referred.deviceId;
    if (device && db.referrals.some(x => {
      if (x.id === r.id || x.status !== "APPROVED") return false;
      const other = db.users.find(y => y.id === x.referredUserId);
      return other && other.deviceId === device;
    })) {
      return res.status(409).send(errorPage("This device has already received a referral reward."));
    }

    referrer.coins += 1000;
    referrer.bonusCoins += 1000;
    transaction(referrer, "REFERRAL BONUS", 1000, "Referral " + referred.username);
    r.status = "APPROVED";
  } else {
    r.status = "REJECTED";
  }

  r.reviewedAt = new Date().toISOString();
  save();
  res.redirect("/admin");
});

// GAME ENABLE / DISABLE
app.post("/admin/games/:id/toggle", admin, (req, res) => {
  const i = Number(req.params.id);
  if (!Number.isInteger(i) || !games[i]) {
    return res.status(404).send(errorPage("Game not found."));
  }
  db.gamesEnabled[i] = !db.gamesEnabled[i];
  save();
  res.redirect("/admin");
});

// LOGOUT
app.get("/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("bdvip.sid");
    res.redirect("/login");
  });
});

// START
setupAdmin().then(() => {
  app.listen(PORT, () => {
    console.log("BD VIP GAMING running on port " + PORT);
  });
}).catch(err => {
  console.error("Server startup error:", err);
  process.exit(1);
});

