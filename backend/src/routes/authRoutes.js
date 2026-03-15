const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");
const { TOKEN_COOKIE_NAME, requireAuth } = require("../middleware/auth");
const { validateEmail, validatePassword } = require("../utils/validators");

const router = express.Router();
let userTableMeta = null;

function getCookieOptions() {
  const isProduction = process.env.NODE_ENV === "production";

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

function createToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

async function getUserTableMeta() {
  if (userTableMeta) {
    return userTableMeta;
  }

  const [rows] = await pool.query("SHOW COLUMNS FROM users");
  const fields = new Set(rows.map((row) => row.Field));

  userTableMeta = {
    hasName: fields.has("name"),
    hasUsername: fields.has("username"),
    hasUserId: fields.has("user_id"),
    hasPhone: fields.has("phone"),
  };

  return userTableMeta;
}

function buildRegisterPayload(meta, name, email, passwordHash) {
  const columns = [];
  const values = [];

  if (meta.hasName) {
    columns.push("name");
    values.push(name);
  }

  if (meta.hasUsername) {
    columns.push("username");
    values.push(name);
  }

  if (meta.hasUserId) {
    columns.push("user_id");
    values.push(`STU-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
  }

  columns.push("email");
  values.push(email);

  columns.push("password_hash");
  values.push(passwordHash);

  if (meta.hasPhone) {
    columns.push("phone");
    values.push("0000000000");
  }

  return { columns, values };
}

router.post("/register", async (req, res) => {
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";

  if (!name || !email || !password) {
    return res.status(400).json({ message: "Name, email, and password are required" });
  }

  if (!validateEmail(email)) {
    return res.status(400).json({ message: "Please enter a valid email address" });
  }

  const passwordCheck = validatePassword(password);
  if (!passwordCheck.valid) {
    return res.status(400).json({ message: passwordCheck.message });
  }

  try {
    const [existingUsers] = await pool.query("SELECT id FROM users WHERE email = ? LIMIT 1", [email]);

    if (existingUsers.length > 0) {
      return res.status(409).json({ message: "An account with this email already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const meta = await getUserTableMeta();
    const payload = buildRegisterPayload(meta, name, email, passwordHash);
    const placeholders = payload.columns.map(() => "?").join(", ");
    const [result] = await pool.query(
      `INSERT INTO users (${payload.columns.join(", ")}) VALUES (${placeholders})`,
      payload.values
    );

    const user = {
      id: result.insertId,
      name,
      email,
    };

    const token = createToken(user);
    res.cookie(TOKEN_COOKIE_NAME, token, getCookieOptions());

    return res.status(201).json({ user });
  } catch (error) {
    console.error("Registration failed", error);
    return res.status(500).json({ message: "Failed to register user" });
  }
});

router.post("/login", async (req, res) => {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  try {
    const meta = await getUserTableMeta();
    const displayNameExpr = meta.hasName
      ? "name"
      : meta.hasUsername
      ? "username"
      : "email";

    const [rows] = await pool.query(
      `SELECT id, email, password_hash, ${displayNameExpr} AS display_name FROM users WHERE email = ? LIMIT 1`,
      [email]
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const userRow = rows[0];
    const passwordMatches = await bcrypt.compare(password, userRow.password_hash);

    if (!passwordMatches) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const user = {
      id: userRow.id,
      name: userRow.display_name,
      email: userRow.email,
    };

    const token = createToken(user);
    res.cookie(TOKEN_COOKIE_NAME, token, getCookieOptions());

    return res.json({ user });
  } catch (error) {
    console.error("Login failed", error);
    return res.status(500).json({ message: "Failed to log in" });
  }
});

router.post("/logout", (_req, res) => {
  res.clearCookie(TOKEN_COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });

  return res.json({ message: "Logged out successfully" });
});

router.get("/me", requireAuth, async (req, res) => {
  try {
    const meta = await getUserTableMeta();
    const displayNameExpr = meta.hasName
      ? "name"
      : meta.hasUsername
      ? "username"
      : "email";

    const [rows] = await pool.query(
      `SELECT id, email, ${displayNameExpr} AS name FROM users WHERE id = ? LIMIT 1`,
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({ user: rows[0] });
  } catch (error) {
    console.error("Session lookup failed", error);
    return res.status(500).json({ message: "Failed to fetch session" });
  }
});

module.exports = router;
