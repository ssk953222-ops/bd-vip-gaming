
// REGISTRATION — REFERRAL ID IS OPTIONAL

app.get("/register", (req, res) => {
  res.send(page("Register", `
  <div class="card">
    <h2>CREATE YOUR ACCOUNT</h2>

    <form method="post" action="/register">
      <label>Username</label>
      <input name="username"
        minlength="3" maxlength="24"
        autocomplete="username" required>

      <label>Mobile Number</label>
      <input name="mobile"
        inputmode="numeric"
        pattern="01[3-9][0-9]{8}"
        maxlength="11" required>

      <label>Password</label>
      <input type="password"
        name="password"
        minlength="8"
        autocomplete="new-password" required>

      <label>Referral ID (Optional)</label>
      <input name="referral"
        inputmode="numeric"
        pattern="[0-9]{6}"
        maxlength="6"
        placeholder="Leave blank if you don't have one">

      <p class="muted">
        Referral ID is not required.
        You can create your account without a referral.
      </p>

      <button type="submit">CREATE ACCOUNT</button>
    </form>

    <p class="muted">
      New accounts receive 100 virtual welcome coins.
    </p>

    <a href="/login">Member Login</a>
  </div>
  `));
});

app.post("/register", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const mobile = String(req.body.mobile || "").trim();
  const password = String(req.body.password || "");

  // Empty referral is allowed
  const referralCode = String(req.body.referral || "").trim();

  if (!/^[a-zA-Z0-9_]{3,24}$/.test(username) ||
      !/^01[3-9][0-9]{8}$/.test(mobile) ||
      password.length < 8) {
    return res.status(400).send(
      errorPage("Invalid registration information.")
    );
  }

  if (username.toLowerCase() === ADMIN.toLowerCase() ||
      db.users.some(u =>
        u.username.toLowerCase() === username.toLowerCase() ||
        u.mobile === mobile
      )) {
    return res.status(409).send(
      errorPage("Username or mobile already exists.")
    );
  }

  let referrer = null;

  // Only validate referral when user actually enters one
  if (referralCode !== "") {
    if (!/^[0-9]{6}$/.test(referralCode)) {
      return res.status(400).send(
        errorPage("Referral ID must contain exactly 6 digits.")
      );
    }

    referrer = db.users.find(u =>
      !u.admin && u.gameId === referralCode
    );

    if (!referrer) {
      return res.status(400).send(
        errorPage("Invalid Referral ID. Leave it blank to register without referral.")
      );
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

    // No referral means normal account registration
    referredBy: referrer ? referrer.id : null,

    paymentAccounts: [],
    created: new Date().toISOString()
  };

  db.users.push(u);

  transaction(
    u,
    "WELCOME",
    100,
    "Welcome virtual coins"
  );

  // Create referral record only if a valid referral was entered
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
    if (err) {
      return res.status(500).send("Session error");
    }

    req.session.userId = u.id;
    res.redirect("/account");
  });
});
