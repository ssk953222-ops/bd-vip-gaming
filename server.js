

/**
 * BD VIP GAMING
 * Premium virtual coin gaming website
 *
 * Install:
 * npm install express express-session bcryptjs
 *
 * Render Environment:
 * ADMIN_USERNAME=BD2281
 * ADMIN_PASSWORD=your-secret-password
 * SESSION_SECRET=your-long-random-secret
 */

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
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
const SESSION_SECRET = process.env.SESSION_SECRET || "";

if (!ADMIN_PASSWORD || !SESSION_SECRET) {
  console.error("Set ADMIN_PASSWORD and SESSION_SECRET in Render.");
}

app.use(session({
  name: "bdvip.sid",
  secret: SESSION_SECRET || crypto.randomBytes(48).toString("hex"),
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000
  }
}));

const DATA_FILE = path.join(__dirname, "bdvip-data.json");

const freshDB = () => ({
  users: [],
  transactions: [],
  gamesHistory: [],
  referrals: [],
  bonusRequests: []
});

function loadDB() {
  if (!fs.existsSync(DATA_FILE)) {
    const fresh = freshDB();
    fs.writeFileSync(DATA_FILE, JSON.stringify(fresh, null, 2));
    return fresh;
  }

  const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  const db = { ...freshDB(), ...data };

  for (const key of Object.keys(freshDB())) {
    if (!Array.isArray(db[key])) db[key] = [];
  }

  return db;
}

let db = loadDB();

function save() {
  const temp = DATA_FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(db, null, 2));
  fs.renameSync(temp, DATA_FILE);
}

const uid = () => crypto.randomBytes(12).toString("hex");
const now = () => new Date().toISOString();

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function money(value) {
  return Math.max(0, Number(value) || 0).toLocaleString("en-US");
}

function gameId() {
  let id;
  do {
    id = String(Math.floor(100000 + Math.random() * 900000));
  } while (db.users.some(u => u.gameId === id));
  return id;
}

function currentUser(req) {
  return db.users.find(u => u.id === req.session.userId) || null;
}

function auth(req, res, next) {
  if (!currentUser(req)) return res.redirect("/login");
  next();
}

function admin(req, res, next) {
  const user = currentUser(req);
  if (!user || !user.isAdmin) {
    return res.status(403).send("Admin access required");
  }
  next();
}

function addTransaction(user, type, amount, note) {
  db.transactions.unshift({
    id: uid(),
    userId: user.id,
    type,
    amount,
    note,
    createdAt: now()
  });
}

function addCoins(user, amount, note, type = "ADMIN_REWARD") {
  const n = Math.floor(Number(amount));

  if (!Number.isFinite(n) || n < 1 || n > 1000000) {
    throw new Error("Invalid coin amount");
  }

  user.coins = (Number(user.coins) || 0) + n;
  addTransaction(user, type, n, note);
}

function normalizeUser(user) {
  user.coins = Number(user.coins) || 0;
  user.bonusCoins = Number(user.bonusCoins) || 0;
  user.gameId = user.gameId || gameId();
  user.isAdmin = Boolean(user.isAdmin);
  user.phoneVerified = Boolean(user.phoneVerified);
  user.lastGameAt = user.lastGameAt || {};
  user.createdAt = user.createdAt || now();
}

db.users.forEach(normalizeUser);

async function setupAdmin() {
  if (!ADMIN_PASSWORD) return;

  let user = db.users.find(
    u => u.isAdmin || u.username === ADMIN
  );

  if (!user) {
    user = {
      id: uid(),
      username: ADMIN,
      phone: "",
      passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12),
      gameId: gameId(),
      coins: 0,
      bonusCoins: 0,
      phoneVerified: true,
      isAdmin: true,
      lastGameAt: {},
      createdAt: now()
    };

    db.users.push(user);
  } else {
    user.username = ADMIN;
    user.isAdmin = true;

    if (!user.passwordHash) {
      user.passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    }
  }

  save();
}

setupAdmin().catch(console.error);

const GAMES = [
  ["royal-slot", "Royal Slot", "🎰", "Spin the royal reels"],
  ["rocket-crash", "Rocket Dash", "🚀", "Launch the rocket"],
  ["roulette", "Royal Wheel", "🎡", "Spin the colourful wheel"],
  ["blackjack", "Card Master", "🂡", "Play the card challenge"],
  ["baccarat", "Card Reveal", "🃏", "Reveal the cards"],
  ["plinko", "Mega Plinko", "🔮", "Drop the bouncing ball"],
  ["mines", "Treasure Tiles", "💎", "Find hidden gems"],
  ["boxing", "Boxing Champ", "🥊", "Complete boxing training"],
  ["football", "Football Star", "⚽", "Take a penalty shot"],
  ["cricket", "Cricket Super Over", "🏏", "Play a batting challenge"]
];

const CSS = `
*{box-sizing:border-box}
body{
 margin:0;
 background:radial-gradient(circle at top,#281347,#090714 65%);
 color:white;
 font-family:Arial,sans-serif;
 min-height:100vh
}
a{text-decoration:none;color:inherit}
.wrap{max-width:1100px;margin:auto;padding:16px}
.top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.brand{font-size:23px;font-weight:1000;color:#f6c85f}
.nav{display:flex;gap:7px;flex-wrap:wrap}
.nav a,.tag{
 padding:9px 12px;
 background:#201735;
 border:1px solid #49365f;
 border-radius:30px;
 font-size:12px
}
.hero{
 margin-top:20px;
 padding:30px;
 border:1px solid #76519a;
 border-radius:23px;
 background:linear-gradient(120deg,#32164f,#17112d,#402047);
 box-shadow:0 15px 45px #0008
}
.hero h1{font-size:clamp(32px,7vw,52px);margin:12px 0}
.gold{color:#f6c85f}
.muted{color:#aaa2bd}
.stats,.games{
 display:grid;
 grid-template-columns:repeat(auto-fit,minmax(145px,1fr));
 gap:13px;
 margin:18px 0
}
.stat,.panel,.game{
 padding:17px;
 border:1px solid #382b52;
 border-radius:17px;
 background:linear-gradient(145deg,#211833,#100d1d);
 box-shadow:0 9px 25px #0005
}
.stat small{color:#aaa2bd}
.stat strong{display:block;color:#f6c85f;font-size:23px;margin-top:7px}
.game{
 min-height:155px;
 display:flex;
 flex-direction:column;
 justify-content:space-between;
 transition:.2s
}
.game:hover{
 transform:translateY(-5px);
 border-color:#f6c85f;
 box-shadow:0 10px 30px #8b5cf655
}
.emoji{font-size:38px;filter:drop-shadow(0 0 12px #a77aff)}
.btn{
 display:inline-block;
 padding:12px 17px;
 border:0;
 border-radius:11px;
 background:linear-gradient(110deg,#f6c85f,#e69b36);
 color:#25132b;
 font-weight:bold;
 cursor:pointer
}
.secondary{background:#302244;color:white;border:1px solid #654b82}
.danger{background:#92334e;color:white}
.form{display:grid;gap:13px;max-width:480px}
.field{display:grid;gap:7px}
.field input{
 padding:13px;
 background:#0e0b19;
 border:1px solid #49365f;
 border-radius:10px;
 color:white;
 width:100%
}
.game-stage{
 min-height:260px;
 border:1px solid #654b82;
 border-radius:20px;
 background:radial-gradient(circle,#392253,#100c1c);
 display:grid;
 place-items:center;
 text-align:center;
 padding:20px
}
.big{font-size:75px;animation:bob 1.4s infinite}
@keyframes bob{
 50%{transform:translateY(-13px) rotate(5deg)}
}
@keyframes spin{to{transform:rotate(720deg)}}
.spin{animation:spin 1.4s ease-out}
.result{font-size:24px;color:#f6c85f;font-weight:bold;margin:12px}
.meter{height:12px;background:#090714;border-radius:20px;overflow:hidden;margin:15px auto;max-width:380px}
.meter i{display:block;height:100%;width:0;background:linear-gradient(90deg,#8b5cf6,#f6c85f)}
.notice{padding:13px;background:#2a1e3d;border-radius:12px;margin:12px 0}
table{width:100%;border-collapse:collapse;min-width:500px}
th,td{text-align:left;padding:11px;border-bottom:1px solid #382b52}
th{color:#f6c85f}
.table-wrap{overflow:auto}
.footer{text-align:center;padding:30px;color:#827995;font-size:12px}
@media(max-width:600px){
 .wrap{padding:12px}
 .nav{width:100%}
 .nav a{flex:1;text-align:center}
 .hero{padding:22px}
}
`;

function page(title, content, user = null) {
  const links = user
    ? `<a href="/dashboard">HOME</a>
       <a href="/games">GAMES</a>
       <a href="/wallet">WALLET</a>
       <a href="/history">HISTORY</a>
       <a href="/account">ACCOUNT</a>
       ${user.isAdmin ? '<a href="/admin">ADMIN</a>' : ""}
       <a href="/logout">LOGOUT</a>`
    : `<a href="/login">LOGIN</a><a href="/register">REGISTER</a>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHTML(title)} - BD VIP GAMING</title>
<style>${CSS}</style>
</head>
<body>
<div class="wrap">
<header class="top">
<a class="brand" href="/">👑 BD VIP GAMING</a>
<nav class="nav">${links}</nav>
</header>
${content}
<footer class="footer">BD VIP GAMING · Virtual points only · No cash value</footer>
</div>
</body>
</html>`;
}

function gamesGrid() {
  return `<div class="games">${
    GAMES.map(g => `
      <a class="game" href="/game/${g[0]}">
        <span class="emoji">${g[2]}</span>
        <b>${g[1]}</b>
        <small class="muted">${g[3]}</small>
        <span class="tag">PLAY GAME →</span>
      </a>
    `).join("")
  }</div>`;
}

function dashboard(user) {
  return `
  <section class="hero">
    <div class="gold">WELCOME TO THE ARENA</div>
    <h1>PLAY. TRAIN.<br><span class="gold">EARN POINTS.</span></h1>
    <p class="muted">Enjoy ten animated mini-games and collect virtual reward points.</p>
    <a class="btn" href="/games">EXPLORE GAMES</a>
    <a class="btn secondary" href="/wallet">MY WALLET</a>
  </section>
  <div class="stats">
    <div class="stat"><small>MAIN BALANCE</small><strong>${money(user.coins)} 🪙</strong></div>
    <div class="stat"><small>BONUS BALANCE</small><strong>${money(user.bonusCoins)} ✨</strong></div>
    <div class="stat"><small>GAME ID</small><strong>${escapeHTML(user.gameId)}</strong></div>
  </div>
  <h2>FEATURED GAMES</h2>
  ${gamesGrid()}`;
}

app.get("/", (req, res) => {
  const user = currentUser(req);

  res.send(user
    ? page("Home", dashboard(user), user)
    : page("Welcome", `
      <section class="hero">
        <div class="gold">PREMIUM VIRTUAL GAME HUB</div>
        <h1>BD VIP<br><span class="gold">GAMING</span></h1>
        <p class="muted">Ten colourful mini-games. A personal points wallet.</p>
        <a class="btn" href="/register">CREATE ACCOUNT</a>
        <a class="btn secondary" href="/login">LOGIN</a>
      </section>
      <h2>OUR GAMES</h2>
      ${gamesGrid()}
    `)
  );
});

app.get("/register", (req, res) => {
  res.send(page("Register", `
    <section class="panel">
      <h2>CREATE ACCOUNT</h2>
      <p class="muted">Get 100 free welcome coins.</p>
      <form class="form" method="POST">
        <div class="field">
          <label>Username</label>
          <input name="username" minlength="3" maxlength="24"
          pattern="[A-Za-z0-9_]+" required>
        </div>
        <div class="field">
          <label>Mobile Number</label>
          <input name="phone" pattern="01[3-9][0-9]{8}"
          placeholder="01XXXXXXXXX" required>
        </div>
        <div class="field">
          <label>Password</label>
          <input type="password" name="password"
          minlength="8" required>
        </div>
        <div class="field">
          <label>Referral Game ID (Optional)</label>
          <input name="referral" maxlength="6" pattern="[0-9]{6}">
        </div>
        <button class="btn">REGISTER NOW</button>
      </form>
    </section>
  `));
});

app.post("/register", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const phone = String(req.body.phone || "").trim();
  const password = String(req.body.password || "");
  const referral = String(req.body.referral || "").trim();

  if (!/^[A-Za-z0-9_]{3,24}$/.test(username)) {
    return res.status(400).send("Invalid username");
  }

  if (!/^01[3-9]\d{8}$/.test(phone)) {
    return res.status(400).send("Invalid Bangladesh mobile number");
  }

  if (password.length < 8) {
    return res.status(400).send("Password must be at least 8 characters");
  }

  if (db.users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
    return res.status(409).send("Username already exists");
  }

  if (db.users.some(u => u.phone === phone)) {
    return res.status(409).send("Phone already registered");
  }

  const referrer = referral
    ? db.users.find(u => u.gameId === referral && !u.isAdmin)
    : null;

  if (referral && !referrer) {
    return res.status(400).send("Referral ID not found");
  }

  const user = {
    id: uid(),
    username,
    phone,
    passwordHash: await bcrypt.hash(password, 12),
    gameId: gameId(),
    coins: 100,
    bonusCoins: 0,
    phoneVerified: false,
    isAdmin: false,
    createdAt: now(),
    lastGameAt: {},
    referredBy: referrer ? referrer.id : null
  };

  db.users.push(user);

  if (referrer) {
    db.referrals.push({
      id: uid(),
      referrerId: referrer.id,
      referredUserId: user.id,
      status: "WAITING_FOR_VERIFICATION",
      createdAt: now()
    });
  }

  addTransaction(user, "WELCOME_BONUS", 100, "Free welcome virtual coins");
  save();

  req.session.userId = user.id;
  res.redirect("/dashboard");
});

app.get("/login", (req, res) => {
  res.send(page("Login", `
    <section class="panel">
      <h2>LOGIN</h2>
      <form class="form" method="POST">
        <div class="field">
          <label>Username</label>
          <input name="username" required>
        </div>
        <div class="field">
          <label>Password</label>
          <input type="password" name="password" required>
        </div>
        <button class="btn">LOGIN</button>
      </form>
    </section>
  `));
});

app.post("/login", async (req, res) => {
  const username = String(req.body.username || "").trim().toLowerCase();
  const user = db.users.find(u => u.username.toLowerCase() === username);

  if (!user || !(await bcrypt.compare(
    String(req.body.password || ""),
    user.passwordHash || ""
  ))) {
    return res.status(401).send("Incorrect username or password");
  }

  req.session.userId = user.id;
  res.redirect("/dashboard");
});

app.get("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/"));
});

app.get("/dashboard", auth, (req, res) => {
  const user = currentUser(req);
  res.send(page("Dashboard", dashboard(user), user));
});

app.get("/games", auth, (req, res) => {
  res.send(page("Games", `
    <section class="hero">
      <div class="gold">10 MINI GAMES</div>
      <h1>CHOOSE YOUR<br><span class="gold">CHALLENGE</span></h1>
      <p class="muted">Play for fun and earn virtual participation rewards.</p>
    </section>
    ${gamesGrid()}
  `, currentUser(req)));
});

app.get("/game/:id", auth, (req, res) => {
  const g = GAMES.find(x => x[0] === req.params.id);

  if (!g) return res.status(404).send("Game not found");

  const user = currentUser(req);
  const last = user.lastGameAt[g[0]]
    ? new Date(user.lastGameAt[g[0]]).getTime()
    : 0;

  const wait = Math.max(
    0,
    30 - Math.floor((Date.now() - last) / 1000)
  );

  res.send(page(g[1], `
    <section class="panel">
      <h2>${g[2]} ${g[1]}</h2>
      <p class="muted">${g[3]}</p>
      <div class="game-stage">
        <div>
          <div id="visual" class="big">${g[2]}</div>
          <div id="result" class="result">READY?</div>
          <div class="meter"><i id="meter"></i></div>
          <button id="play" class="btn" ${wait ? "disabled" : ""}>
            ${wait ? `WAIT ${wait}s` : "START GAME"}
          </button>
          <p id="hint" class="muted">Complete the mini-game to receive 5 virtual coins.</p>
        </div>
      </div>
      <p class="muted">No coins are deducted. One reward every 30 seconds per game.</p>
      <a class="btn secondary" href="/games">BACK TO GAMES</a>
    </section>

    <script>
    const game=${JSON.stringify(g[0])};
    const btn=document.getElementById("play");
    const visual=document.getElementById("visual");
    const result=document.getElementById("result");
    const meter=document.getElementById("meter");
    const hint=document.getElementById("hint");

    btn.addEventListener("click", async()=>{
      btn.disabled=true;
      result.textContent="PLAYING...";
      visual.classList.add("spin");

      let p=0;
      const timer=setInterval(()=>{
        p=Math.min(100,p+12+Math.random()*20);
        meter.style.width=p+"%";
        if(p>=100) clearInterval(timer);
      },180);

      await new Promise(r=>setTimeout(r,2200));
      visual.classList.remove("spin");
      result.textContent="CHALLENGE COMPLETE!";

      try {
        const response=await fetch("/api/game/complete",{
          method:"POST",
          headers:{"Content-Type":"application/json"},
          body:JSON.stringify({gameId:game})
        });

        const data=await response.json();
        if(!response.ok) throw new Error(data.error);

        result.textContent="+5 VIRTUAL COINS";
        hint.textContent="New balance: "+data.balance;

        let seconds=30;
        btn.textContent="PLAY AGAIN IN 30s";

        const count=setInterval(()=>{
          seconds--;
          btn.textContent="WAIT "+seconds+"s";

          if(seconds<=0){
            clearInterval(count);
            btn.disabled=false;
            btn.textContent="PLAY AGAIN";
          }
        },1000);

      } catch(error) {
        result.textContent="TRY AGAIN";
        hint.textContent=error.message || "Something went wrong";
        btn.disabled=false;
        btn.textContent="RETRY";
      }
    });
    </script>
  `, user));
});

app.post("/api/game/complete", auth, (req, res) => {
  const id = String(req.body.gameId || "");

  if (!GAMES.some(g => g[0] === id)) {
    return res.status(400).json({ error: "Unknown game" });
  }

  const user = currentUser(req);
  const last = user.lastGameAt[id]
    ? new Date(user.lastGameAt[id]).getTime()
    : 0;

  const remaining = 30000 - (Date.now() - last);

  if (remaining > 0) {
    return res.status(429).json({
      error: `Wait ${Math.ceil(remaining / 1000)} seconds`
    });
  }

  user.lastGameAt[id] = now();
  addCoins(user, 5, "Mini-game participation reward", "GAME_REWARD");

  db.gamesHistory.unshift({
    id: uid(),
    userId: user.id,
    gameId: id,
    reward: 5,
    createdAt: now()
  });

  save();

  res.json({
    ok: true,
    reward: 5,
    balance: user.coins
  });
});

app.get("/wallet", auth, (req, res) => {
  const user = currentUser(req);
  const rows = db.transactions.filter(t => t.userId === user.id).slice(0, 30);

  res.send(page("Wallet", `
    <section class="hero">
      <div class="gold">YOUR VIRTUAL WALLET</div>
      <h1>${money(user.coins)} 🪙</h1>
      <p class="muted">Main virtual coin balance · no cash value</p>
    </section>
    <div class="stats">
      <div class="stat"><small>MAIN COINS</small><strong>${money(user.coins)}</strong></div>
      <div class="stat"><small>BONUS COINS</small><strong>${money(user.bonusCoins)}</strong></div>
    </div>
    <section class="panel">
      <h2>REQUEST FREE BONUS</h2>
      <p class="muted">Request free virtual coins from the admin. No payment is required.</p>
      <form class="form" method="POST" action="/wallet/bonus">
        <div class="field">
          <label>Reason (optional)</label>
          <input name="reason" maxlength="120">
        </div>
        <button class="btn">REQUEST BONUS</button>
      </form>
    </section>
    <section class="panel">
      <h2>RECENT TRANSACTIONS</h2>
      ${rows.length ? `<div class="table-wrap"><table>
        <tr><th>Type</th><th>Amount</th><th>Note</th></tr>
        ${rows.map(t=>`<tr>
          <td>${escapeHTML(t.type)}</td>
          <td>+${money(t.amount)}</td>
          <td>${escapeHTML(t.note)}</td>
        </tr>`).join("")}
      </table></div>` : "<p class='muted'>No transactions yet.</p>"}
    </section>
  `, user));
});

app.post("/wallet/bonus", auth, (req, res) => {
  const user = currentUser(req);

  if (db.bonusRequests.some(r => r.userId === user.id && r.status === "PENDING")) {
    return res.redirect("/wallet");
  }

  db.bonusRequests.unshift({
    id: uid(),
    userId: user.id,
    reason: String(req.body.reason || "").slice(0, 120),
    status: "PENDING",
    createdAt: now()
  });

  save();
  res.redirect("/wallet");
});

app.get("/history", auth, (req, res) => {
  const user = currentUser(req);
  const rows = db.gamesHistory.filter(h => h.userId === user.id);

  res.send(page("History", `
    <section class="panel">
      <h2>GAME HISTORY</h2>
      ${rows.length ? `<div class="table-wrap"><table>
        <tr><th>Game</th><th>Reward</th><th>Date</th></tr>
        ${rows.slice(0,50).map(h=>`<tr>
          <td>${escapeHTML((GAMES.find(g=>g[0]===h.gameId)||[])[1]||h.gameId)}</td>
          <td>+${money(h.reward)}</td>
          <td>${escapeHTML(new Date(h.createdAt).toLocaleString())}</td>
        </tr>`).join("")}
      </table></div>` : "<p class='muted'>No game history yet.</p>"}
    </section>
  `, user));
});

app.get("/account", auth, (req, res) => {
  const user = currentUser(req);

  res.send(page("Account", `
    <section class="panel">
      <h2>MY ACCOUNT</h2>
      <div class="stats">
        <div class="stat"><small>USERNAME</small><strong>${escapeHTML(user.username)}</strong></div>
        <div class="stat"><small>GAME ID</small><strong>${escapeHTML(user.gameId)}</strong></div>
        <div class="stat"><small>MOBILE</small><strong>${escapeHTML(user.phone)}</strong></div>
        <div class="stat"><small>PHONE STATUS</small><strong>${user.phoneVerified ? "Verified" : "Unverified"}</strong></div>
      </div>
      <div class="notice">
        SMS OTP is not configured in this version. Phone verification is not active.
        A suitable SMS provider and approved API configuration are required.
      </div>
    </section>
  `, user));
});

app.get("/admin", admin, (req, res) => {
  const users = db.users.filter(u => !u.isAdmin);
  const pending = db.bonusRequests.filter(r => r.status === "PENDING");

  res.send(page("Admin", `
    <section class="hero">
      <div class="gold">CONTROL CENTER</div>
      <h1>ADMIN <span class="gold">PANEL</span></h1>
      <p class="muted">Manage users and grant free virtual coins.</p>
    </section>

    <div class="stats">
      <div class="stat"><small>TOTAL USERS</small><strong>${users.length}</strong></div>
      <div class="stat"><small>PENDING REQUESTS</small><strong>${pending.length}</strong></div>
      <div class="stat"><small>GAME RECORDS</small><strong>${db.gamesHistory.length}</strong></div>
    </div>

    <section class="panel">
      <h2>USER MANAGEMENT</h2>
      <div class="table-wrap">
        <table>
          <tr><th>User / Game ID</th><th>Balance</th><th>Add Free Coins</th></tr>
          ${users.map(u=>`<tr>
            <td>${escapeHTML(u.username)}<br>${escapeHTML(u.gameId)}</td>
            <td>${money(u.coins)}</td>
            <td>
              <form method="POST" action="/admin/coins">
                <input type="hidden" name="userId" value="${escapeHTML(u.id)}">
                <input name="amount" type="number" min="1" max="1000000" required placeholder="Amount">
                <button class="btn">ADD</button>
              </form>
            </td>
          </tr>`).join("")}
        </table>
      </div>
    </section>

    <section class="panel">
      <h2>BONUS REQUESTS</h2>
      <div class="table-wrap">
        <table>
          <tr><th>User</th><th>Reason</th><th>Approve</th></tr>
          ${pending.map(r=>{
            const u=db.users.find(x=>x.id===r.userId);
            return `<tr>
              <td>${escapeHTML(u ? u.username : "Unknown")}</td>
              <td>${escapeHTML(r.reason || "—")}</td>
              <td>
                <form method="POST" action="/admin/bonus/approve">
                  <input type="hidden" name="requestId" value="${escapeHTML(r.id)}">
                  <input type="number" name="amount" min="1" max="100000" value="100" required>
                  <button class="btn">APPROVE</button>
                </form>
                <form method="POST" action="/admin/bonus/reject">
                  <input type="hidden" name="requestId" value="${escapeHTML(r.id)}">
                  <button class="btn danger">REJECT</button>
                </form>
              </td>
            </tr>`;
          }).join("")}
        </table>
      </div>
    </section>
  `, currentUser(req)));
});

app.post("/admin/coins", admin, (req, res) => {
  const user = db.users.find(
    u => u.id === String(req.body.userId) && !u.isAdmin
  );
  const amount = Math.floor(Number(req.body.amount));

  if (!user || !Number.isFinite(amount) || amount < 1 || amount > 1000000) {
    return res.status(400).send("Invalid user or amount");
  }

  addCoins(user, amount, "Free virtual coins granted by admin");
  save();
  res.redirect("/admin");
});

app.post("/admin/bonus/approve", admin, (req, res) => {
  const request = db.bonusRequests.find(
    r => r.id === String(req.body.requestId) && r.status === "PENDING"
  );
  const amount = Math.floor(Number(req.body.amount));

  if (!request || !Number.isFinite(amount) || amount < 1 || amount > 100000) {
    return res.status(400).send("Invalid request or amount");
  }

  const user = db.users.find(u => u.id === request.userId);
  if (!user) return res.status(404).send("User not found");

  addCoins(user, amount, "Admin-approved free bonus", "FREE_BONUS");
  request.status = "APPROVED";
  request.amount = amount;
  request.reviewedAt = now();

  save();
  res.redirect("/admin");
});

app.post("/admin/bonus/reject", admin, (req, res) => {
  const request = db.bonusRequests.find(
    r => r.id === String(req.body.requestId) && r.status === "PENDING"
  );

  if (request) {
    request.status = "REJECTED";
    request.reviewedAt = now();
    save();
  }

  res.redirect("/admin");
});

app.use((req, res) => {
  res.status(404).send(page(
    "Not Found",
    `<section class="panel"><h2>404 — PAGE NOT FOUND</h2><a class="btn" href="/">HOME</a></section>`,
    currentUser(req)
  ));
});

app.listen(PORT, () => {
  console.log("BD VIP GAMING running on port " + PORT);
});
