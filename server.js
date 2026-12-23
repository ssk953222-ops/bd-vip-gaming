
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
:root{
 --gold:#f5ca72;
 --gold2:#a97828;
 --bg:#08080d;
 --panel:#15151e;
 --panel2:#20202b;
 --white:#fff;
 --muted:#a9a9b8;
 --green:#38df91;
 --blue:#39c9ff;
}
body{
 margin:0;
 background:
 radial-gradient(ellipse at 50% -15%,#49351b 0%,transparent 45%),
 linear-gradient(180deg,#09090f,#08080d 55%,#10101a);
 color:var(--white);
 font-family:Arial,Helvetica,sans-serif;
 min-height:100vh;
}
header{
 position:sticky;
 top:0;
 z-index:20;
 background:rgba(10,10,16,.96);
 border-bottom:1px solid #705426;
 padding:14px;
 display:flex;
 justify-content:space-between;
 align-items:center;
 flex-wrap:wrap;
 gap:13px;
 backdrop-filter:blur(15px);
}
.brand{
 font-size:21px;
 font-weight:1000;
 letter-spacing:1px;
 color:var(--gold);
 text-shadow:0 0 15px #bd8c35;
}
nav{
 display:flex;
 gap:8px;
 flex-wrap:wrap;
}
nav a{
 font-size:11px;
 font-weight:bold;
 padding:9px 11px;
 border:1px solid #38313a;
 border-radius:20px;
 color:#eee;
 background:#17151b;
 text-decoration:none;
}
nav a:hover{
 background:#49351b;
 color:var(--gold);
 border-color:var(--gold);
}
main{
 width:100%;
 max-width:1050px;
 margin:auto;
 padding:17px 14px 35px;
}
.hero{
 position:relative;
 overflow:hidden;
 text-align:center;
 padding:34px 15px;
 border:1px solid #b98b3e;
 border-radius:22px;
 background:
 radial-gradient(circle at 50% 0%,#6c4a20 0%,transparent 55%),
 linear-gradient(140deg,#171722,#241a16,#10131d);
 box-shadow:0 0 25px #a8792630,inset 0 0 30px #e0b75b12;
}
.hero:before{
 content:"";
 position:absolute;
 width:180px;
 height:180px;
 border:1px solid #e4b85b20;
 border-radius:50%;
 top:-110px;
 left:calc(50% - 90px);
 box-shadow:0 0 0 15px #e4b85b08,0 0 0 30px #e4b85b05;
}
h1,h2,h3{
 color:var(--gold);
}
h1{
 font-size:27px;
 letter-spacing:1px;
}
h2{
 font-size:20px;
}
.card{
 background:linear-gradient(145deg,#1c1c28,#111119);
 border:1px solid #554329;
 border-radius:17px;
 padding:18px;
 margin:14px 0;
 box-shadow:0 7px 22px #0005;
}
.grid{
 display:grid;
 grid-template-columns:repeat(auto-fit,minmax(145px,1fr));
 gap:13px;
}
a{
 color:var(--gold);
 text-decoration:none;
}
.game{
 text-align:center;
 min-height:145px;
 position:relative;
 overflow:hidden;
 transition:transform .2s,border-color .2s,box-shadow .2s;
 background:linear-gradient(145deg,#24202a,#11131d);
 border-color:#78602f;
}
.game:hover{
 transform:translateY(-5px);
 border-color:var(--gold);
 box-shadow:0 0 20px #d5a64235;
}
.emoji{
 font-size:42px;
 display:block;
 margin:8px auto;
 animation:float 2.5s ease-in-out infinite;
 filter:drop-shadow(0 0 9px #e5bb6540);
}
@keyframes float{
 0%,100%{transform:translateY(0)}
 50%{transform:translateY(-8px)}
}
.coin{
 font-size:29px;
 color:var(--blue);
 font-weight:900;
 text-shadow:0 0 15px #39c9ff55;
}
.bonus{
 color:var(--green);
 font-weight:bold;
}
.muted{
 color:var(--muted);
 font-size:13px;
 line-height:1.6;
}
input,select{
 width:100%;
 padding:14px;
 margin:7px 0 14px;
 background:#0a0b12;
 color:white;
 border:1px solid #65512e;
 border-radius:10px;
 outline:none;
 font-size:15px;
}
input:focus,select:focus{
 border-color:var(--gold);
 box-shadow:0 0 10px #d4a84b30;
}
label{
 color:#e8d4aa;
 font-size:13px;
 font-weight:bold;
}
button,.btn{
 display:inline-block;
 padding:13px 19px;
 border:1px solid #f7d58b;
 border-radius:11px;
 background:linear-gradient(110deg,#a87823,#f7df9a,#c18a2e);
 color:#17120a;
 font-weight:900;
 cursor:pointer;
 text-align:center;
 text-decoration:none;
 box-shadow:0 4px 15px #c18a2e30;
}
button:hover,.btn:hover{
 filter:brightness(1.12);
 transform:translateY(-1px);
}
.red{
 background:linear-gradient(110deg,#8c2424,#d94c4c);
 border-color:#ed7777;
 color:white;
}
table{
 width:100%;
 border-collapse:collapse;
 overflow-wrap:anywhere;
 font-size:13px;
}
td,th{
 padding:11px 8px;
 border-bottom:1px solid #39323a;
 text-align:left;
}
th{color:var(--gold)}
footer{
 text-align:center;
 color:#777;
 padding:25px 12px;
 border-top:1px solid #29232b;
 font-size:12px;
}
@media(max-width:550px){
 header{
  flex-direction:column;
  align-items:center;
  padding:13px 8px;
 }
 .brand{font-size:20px}
 nav{
  justify-content:center;
  gap:6px;
 }
 nav a{
  font-size:10px;
  padding:8px 9px;
 }
 main{padding:13px 11px 30px}
 .hero{padding:27px 12px}
 h1{font-size:23px}
 .grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
 .card{padding:14px}
 .game{min-height:130px}
 .emoji{font-size:36px}
 .coin{font-size:25px}
}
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

<main>
${body}
</main>

<footer>
 👑 BD VIP GAMING<br>
 <span class="muted">PREMIUM VIRTUAL GAME LOUNGE · Virtual Coins Only</span>
</footer>
</body>
</html>`;
}

