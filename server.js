const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const Database = require("better-sqlite3");
const helmet = require("helmet");

const app = express();

const PORT = process.env.PORT || 3000;
const ADMIN_ID = process.env.ADMIN_ID || "BD2281";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SESSION_SECRET = process.env.SESSION_SECRET;

if (!ADMIN_PASSWORD || !SESSION_SECRET) {
  throw new Error("ADMIN_PASSWORD and SESSION_SECRET must be set");
}

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.urlencoded({ extended: false, limit: "20kb" }));
app.use(express.json({ limit: "20kb" }));

app.use(session({
  name: "bd2281.sid",
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 8 * 60 * 60 * 1000
  }
}));

// DATABASE
const db = new Database(
  process.env.DB_FILE || "./bd2281.sqlite"
);

db.pragma("journal_mode = WAL");

db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 username TEXT UNIQUE NOT NULL,
 password TEXT NOT NULL,
 coins INTEGER NOT NULL DEFAULT 1000,
 admin INTEGER DEFAULT 0,
 created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS requests (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL,
 type TEXT NOT NULL,
 method TEXT NOT NULL,
 amount INTEGER NOT NULL,
 reference TEXT NOT NULL,
 status TEXT DEFAULT 'pending',
 created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transactions (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL,
 type TEXT NOT NULL,
 amount INTEGER NOT NULL,
 note TEXT,
 created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

// CREATE SUPER ADMIN
const oldAdmin = db.prepare(
  "SELECT id FROM users WHERE username=?"
).get(ADMIN_ID);

if (!oldAdmin) {
  const hash = bcrypt.hashSync(ADMIN_PASSWORD, 12);
  db.prepare(`
    INSERT INTO users(username,password,coins,admin)
    VALUES(?,?,0,1)
  `).run(ADMIN_ID, hash);
} else {
  db.prepare(`
    UPDATE users SET password=?,admin=1 WHERE username=?
  `).run(bcrypt.hashSync(ADMIN_PASSWORD, 12), ADMIN_ID);
}

// GAMES
const games = [
 ["🎰","Lucky Slots"],
 ["💎","Gem Match"],
 ["🎲","Dice Roll"],
 ["🃏","Card Match"],
 ["⚽","Penalty Kick"],
 ["🏀","Hoop Shot"],
 ["🎯","Bullseye"],
 ["🧩","Puzzle Pop"],
 ["🚀","Rocket Dash"],
 ["🐉","Dragon Quest"],
 ["🍀","Lucky Clover"],
 ["👑","Royal Spin"],
 ["🪙","Coin Flip"],
 ["🏎️","Speed Racer"],
 ["🏏","Cricket Hit"],
 ["🏐","Volley Star"],
 ["♠️","Poker Practice"],
 ["♥️","Hearts"],
 ["🌟","Star Catcher"],
 ["🔥","Hot Streak"]
];

// HELPERS
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  })[c]);
}

function getUser(req) {
  if (!req.session.userId) return null;

  return db.prepare(
    "SELECT id,username,coins,admin FROM users WHERE id=?"
  ).get(req.session.userId);
}

function loginRequired(req,res,next) {
  const user = getUser(req);
  if (!user) return res.redirect("/login");
  req.user = user;
  next();
}

function adminRequired(req,res,next) {
  if (!req.user.admin) {
    return res.status(403).send("Admin access denied");
  }
  next();
}

// PREMIUM THEME
function layout(title,content,user=null) {
return `
<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHTML(title)} | BD2281</title>

<style>
*{box-sizing:border-box}
body{
 margin:0;
 background:#090909;
 color:#fff;
 font-family:Arial,sans-serif;
}
header{
 background:#151515;
 border-bottom:2px solid #c99b39;
 padding:17px;
 display:flex;
 justify-content:space-between;
 align-items:center;
}
.logo{
 color:#f5cc68;
 font-size:25px;
 font-weight:bold;
}
.container{
 max-width:1100px;
 margin:auto;
 padding:18px;
}
.card{
 background:linear-gradient(145deg,#202020,#111);
 border:1px solid #554323;
 border-radius:14px;
 padding:17px;
 margin:12px 0;
}
h2,h3{color:#f4cf75}
input,select{
 width:100%;
 padding:13px;
 margin:7px 0;
 border-radius:8px;
 background:#080808;
 border:1px solid #8b6c32;
 color:white;
}
button,.btn{
 display:inline-block;
 padding:12px 17px;
 border:0;
 border-radius:8px;
 background:linear-gradient(90deg,#a87920,#f6d77d);
 color:#111;
 font-weight:bold;
 cursor:pointer;
 text-decoration:none;
}
.grid{
 display:grid;
 grid-template-columns:repeat(auto-fit,minmax(145px,1fr));
 gap:12px;
}
.game{text-align:center}
.emoji{font-size:38px}
.notice{
 background:#302511;
 padding:13px;
 border:1px solid #9a762e;
 border-radius:10px;
}
table{width:100%;border-collapse:collapse}
td,th{
 padding:10px;
 border-bottom:1px solid #444;
 text-align:left;
}
a{color:#f3cf79}
.small{color:#aaa;font-size:12px}
</style>
</head>
<body>

<header>
 <div class="logo">♛ BD2281</div>
 <div>
 ${user
 ? escapeHTML(user.username)+" | "+user.coins+" Coins"
 : '<a href="/login">Login</a>'}
 </div>
</header>

<div class="container">
${content}
<p class="small">
BD2281 Demo Gaming Portal | Virtual Coins Only
</p>
</div>
</body>
</html>`;
}

// HOME
app.get("/",(req,res)=>{
 const user=getUser(req);

 const gameHTML=games.map(g=>`
 <div class="card game">
  <div class="emoji">${g[0]}</div>
  <h3>${escapeHTML(g[1])}</h3>
  <button onclick="playGame('${g[1]}')">
   PLAY GAME
  </button>
 </div>
 `).join("");

 res.send(layout("Home",`
 <div class="card">
  <h2>WELCOME TO BD2281</h2>
  <p>Premium Gaming Experience</p>
  ${user
   ? `<div class="notice">
       Welcome ${escapeHTML(user.username)}
       <br>Balance: ${user.coins} Coins
      </div>
      <p>
      <a class="btn" href="/wallet">Wallet</a>
      <a class="btn" href="/history">History</a>
      ${user.admin ? '<a class="btn" href="/admin">Admin</a>' : ''}
      <a class="btn" href="/logout">Logout</a>
      </p>`
   : `<a class="btn" href="/login">Login</a>
      <a class="btn" href="/register">Register</a>`
  }
 </div>

 <div class="notice">
 This is a virtual coin demo.
 No real money transactions.
 </div>

 <h2>🎮 GAME LOBBY</h2>
 <div class="grid">${gameHTML}</div>

 <script>
 async function playGame(name){
  const r=await fetch('/api/play',{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({game:name})
  });
  const d=await r.json();
  alert(d.message || d.error);
  if(r.ok) location.reload();
 }
 </script>
 `,user));
});

// REGISTER
app.get("/register",(req,res)=>{
 res.send(layout("Register",`
 <div class="card">
 <h2>Create Account</h2>
 <form method="POST" action="/register">
  <input name="username"
   placeholder="Username"
   minlength="3" maxlength="20" required>
  <input name="password"
   type="password"
   placeholder="Password"
   minlength="8" required>
  <button>Create Account</button>
 </form>
 <a href="/login">Login</a>
 </div>
 `));
});

app.post("/register",async(req,res)=>{
 const username=String(req.body.username||"").trim();
 const password=String(req.body.password||"");

 if(!/^[a-zA-Z0-9_]{3,20}$/.test(username) ||
    password.length<8 ||
    username.toLowerCase()===ADMIN_ID.toLowerCase()){
  return res.status(400).send("Invalid registration details");
 }

 try{
  const hash=await bcrypt.hash(password,12);

  const info=db.prepare(`
   INSERT INTO users(username,password,coins)
   VALUES(?,?,1000)
  `).run(username,hash);

  db.prepare(`
   INSERT INTO transactions(user_id,type,amount,note)
   VALUES(?,?,?,?)
  `).run(info.lastInsertRowid,"bonus",1000,"Welcome coins");

  req.session.userId=info.lastInsertRowid;
  res.redirect("/");
 }catch(e){
  res.status(400).send("Username already exists");
 }
});

// LOGIN
app.get("/login",(req,res)=>{
 res.send(layout("Login",`
 <div class="card">
 <h2>Member Login</h2>
 <form method="POST" action="/login">
  <input name="username" placeholder="Username" required>
  <input name="password" type="password"
   placeholder="Password" required>
  <button>LOGIN</button>
 </form>
 <a href="/register">Create Account</a>
 </div>
 `));
});

app.post("/login",async(req,res)=>{
 const username=String(req.body.username||"").trim();
 const password=String(req.body.password||"");

 const user=db.prepare(
  "SELECT * FROM users WHERE username=?"
 ).get(username);

 if(!user || !(await bcrypt.compare(password,user.password))){
  return res.status(401).send("Wrong username or password");
 }

 req.session.regenerate(err=>{
  if(err)return res.status(500).send("Session error");
  req.session.userId=user.id;
  res.redirect("/");
 });
});

app.get("/logout",(req,res)=>{
 req.session.destroy(()=>res.redirect("/"));
});

// WALLET
app.get("/wallet",loginRequired,(req,res)=>{
 res.send(layout("Wallet",`
 <h2>💰 MY WALLET</h2>
 <div class="notice">
  Available Coins: ${req.user.coins}
 </div>

 <div class="card">
 <h3>Deposit Demo Coins</h3>
 <form method="POST" action="/request">
  <input type="hidden" name="type" value="deposit">
  <select name="method">
   <option>bKash Demo</option>
   <option>Nagad Demo</option>
   <option>Rocket Demo</option>
  </select>
  <input type="number" name="amount"
   min="10" max="100000" placeholder="Coin Amount" required>
  <input name="reference" maxlength="80"
   placeholder="Demo Reference (not a payment ID)" required>
  <button>SUBMIT REQUEST</button>
 </form>
 </div>

 <div class="card">
 <h3>Withdraw Demo Coins</h3>
 <form method="POST" action="/request">
  <input type="hidden" name="type" value="withdraw">
  <input type="hidden" name="method" value="Demo Wallet">
  <input type="number" name="amount"
   min="10" max="100000" placeholder="Coin Amount" required>
  <input name="reference" maxlength="80"
   placeholder="Demo Account Note" required>
  <button>WITHDRAW REQUEST</button>
 </form>
 </div>
 <a href="/history">Transaction History</a>
 `,req.user));
});

app.post("/request",loginRequired,(req,res)=>{
 const type=String(req.body.type||"");
 const amount=Number(req.body.amount);
 const method=String(req.body.method||"").slice(0,30);
 const reference=String(req.body.reference||"").trim().slice(0,80);

 if(!["deposit","withdraw"].includes(type) ||
    !Number.isSafeInteger(amount) ||
    amount<10 || amount>100000 || !reference){
  return res.status(400).send("Invalid request");
 }

 if(type==="withdraw" && amount>req.user.coins){
  return res.status(400).send("Insufficient coins");
 }

 db.prepare(`
 INSERT INTO requests(user_id,type,method,amount,reference)
 VALUES(?,?,?,?,?)
 `).run(req.user.id,type,method,amount,reference);

 res.redirect("/history");
});

// TRANSACTION HISTORY
app.get("/history",loginRequired,(req,res)=>{
 const requests=db.prepare(`
 SELECT * FROM requests
 WHERE user_id=? ORDER BY id DESC
 `).all(req.user.id);

 const history=db.prepare(`
 SELECT * FROM transactions
 WHERE user_id=? ORDER BY id DESC
 `).all(req.user.id);

 res.send(layout("History",`
 <h2>MY REQUESTS</h2>
 <div class="card">
 <table>
 <tr><th>Type</th><th>Coins</th><th>Status</th></tr>
 ${requests.map(r=>`
 <tr>
 <td>${escapeHTML(r.type)}</td>
 <td>${r.amount}</td>
 <td>${escapeHTML(r.status)}</td>
 </tr>`).join("")}
 </table>
 </div>

 <h2>COIN HISTORY</h2>
 <div class="card">
 <table>
 <tr><th>Type</th><th>Amount</th><th>Note</th></tr>
 ${history.map(t=>`
 <tr>
 <td>${escapeHTML(t.type)}</td>
 <td>${t.amount}</td>
 <td>${escapeHTML(t.note)}</td>
 </tr>`).join("")}
 </table>
 </div>
 <a href="/wallet">Back to Wallet</a>
 `,req.user));
});

// DEMO GAME
app.post("/api/play",loginRequired,(req,res)=>{
 const game=String(req.body.game||"");

 if(!games.some(g=>g[1]===game)){
  return res.status(400).json({error:"Game not found"});
 }

 const cost=5;

 try{
  const won=db.transaction(()=>{
   const u=db.prepare(
    "SELECT coins FROM users WHERE id=?"
   ).get(req.user.id);

   if(u.coins<cost)throw new Error("Not enough coins");

   const reward=Math.random()<0.45?10:0;
   const change=reward-cost;

   db.prepare(
    "UPDATE users SET coins=coins+? WHERE id=?"
   ).run(change,req.user.id);

   db.prepare(`
    INSERT INTO transactions(user_id,type,amount,note)
    VALUES(?,?,?,?)
   `).run(req.user.id,"game",change,game);

   return reward;
  })();

  res.json({
   message:won
    ? `You won ${won} demo coins!`
    : "Try again! No win this round."
  });
 }catch(e){
  res.status(400).json({error:e.message});
 }
});

// ADMIN PANEL
app.get("/admin",loginRequired,adminRequired,(req,res)=>{
 const users=db.prepare(`
 SELECT id,username,coins FROM users
 WHERE admin=0 ORDER BY id DESC
 `).all();

 const requests=db.prepare(`
 SELECT r.*,u.username FROM requests r
 JOIN users u ON u.id=r.user_id
 ORDER BY r.id DESC
 `).all();

 res.send(layout("Admin Panel",`
 <h2>♛ SUPER ADMIN PANEL</h2>
 <div class="notice">
 Admin ID: ${escapeHTML(ADMIN_ID)}
 <br>Total Users: ${users.length}
 </div>

 <div class="card">
 <h3>Deposit / Withdraw Requests</h3>
 <table>
 <tr>
 <th>User</th><th>Type</th><th>Amount</th><th>Method</th><th>Reference</th><th>Status</th>
 </tr>
 ${requests.map(r=>`
 <tr>
 <td>${escapeHTML(r.username)}</td>
 <td>${escapeHTML(r.type)}</td>
 <td>${r.amount}</td>
 <td>${escapeHTML(r.method)}</td>
 <td>${escapeHTML(r.reference)}</td>
 <td>
 ${r.status==="pending"?`
 <form method="POST" action="/admin/review/${r.id}">
 <button name="decision" value="approved">Approve</button>
 <button name="decision" value="rejected">Reject</button>
 </form>`:escapeHTML(r.status)}
 </td>
 </tr>
 `).join("")}
 </table>
 </div>

 <div class="card">
 <h3>Manage User Coins</h3>
 <form method="POST" action="/admin/coins">
  <input name="username" placeholder="Username" required>
  <input name="amount" type="number"
   placeholder="Coins (+ or -)" required>
  <input name="note" placeholder="Reason" required>
  <button>UPDATE COINS</button>
 </form>
 </div>

 <div class="card">
 <h3>ALL USERS</h3>
 <table>
 <tr><th>ID</th><th>Username</th><th>Coins</th></tr>
 ${users.map(u=>`
 <tr>
 <td>${u.id}</td>
 <td>${escapeHTML(u.username)}</td>
 <td>${u.coins}</td>
 </tr>`).join("")}
 </table>
 </div>
 `,req.user));
});

// ADMIN APPROVAL
app.post("/admin/review/:id",loginRequired,adminRequired,(req,res)=>{
 const id=Number(req.params.id);
 const decision=String(req.body.decision||"");

 if(!Number.isSafeInteger(id) ||
    !["approved","rejected"].includes(decision)){
  return res.status(400).send("Invalid decision");
 }

 try{
  db.transaction(()=>{
   const r=db.prepare(
    "SELECT * FROM requests WHERE id=?"
   ).get(id);

   if(!r || r.status!=="pending"){
    throw new Error("Request already processed");
   }

   if(decision==="approved"){
    const u=db.prepare(
     "SELECT coins FROM users WHERE id=?"
    ).get(r.user_id);

    if(r.type==="withdraw" && u.coins<r.amount){
     throw new Error("Insufficient coins");
    }

    const change=r.type==="deposit"
     ? r.amount : -r.amount;

    db.prepare(
     "UPDATE users SET coins=coins+? WHERE id=?"
    ).run(change,r.user_id);

    db.prepare(`
     INSERT INTO transactions(user_id,type,amount,note)
     VALUES(?,?,?,?)
    `).run(r.user_id,r.type,change,
      "Admin approved demo request #"+id);
   }

   db.prepare(
    "UPDATE requests SET status=? WHERE id=?"
   ).run(decision,id);
  })();

  res.redirect("/admin");
 }catch(e){
  res.status(400).send(escapeHTML(e.message));
 }
});

// ADMIN COIN MANAGEMENT
app.post("/admin/coins",loginRequired,adminRequired,(req,res)=>{
 const username=String(req.body.username||"").trim();
 const amount=Number(req.body.amount);
 const note=String(req.body.note||"").trim().slice(0,100);

 if(!Number.isSafeInteger(amount) ||
    amount===0 || Math.abs(amount)>100000 || !note){
  return res.status(400).send("Invalid amount");
 }

 const u=db.prepare(`
 SELECT id,coins FROM users
 WHERE username=? AND admin=0
 `).get(username);

 if(!u)return res.status(404).send("User not found");
 if(u.coins+amount<0)return res.status(400).send("Negative balance not allowed");

 db.transaction(()=>{
  db.prepare(
   "UPDATE users SET coins=coins+? WHERE id=?"
  ).run(amount,u.id);

  db.prepare(`
   INSERT INTO transactions(user_id,type,amount,note)
   VALUES(?,?,?,?)
  `).run(u.id,"admin_adjustment",amount,note);
 })();

 res.redirect("/admin");
});

// 404
app.use((req,res)=>{
 res.status(404).send(layout("404",`
 <div class="card">
 <h2>Page Not Found</h2>
 <a href="/">Home</a>
 </div>
 `));
});

app.listen(PORT,()=>{
 console.log("BD2281 Server Running on port "+PORT);
});
