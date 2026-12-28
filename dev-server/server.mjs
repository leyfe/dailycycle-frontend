// dev-server/server.mjs
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, "dev.sqlite");
const SCHEMA_PATH = path.join(__dirname, "schema.sql");
const PORT = Number(process.env.DEV_API_PORT || 3001);

const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA foreign_keys = ON;");
db.exec(fs.readFileSync(SCHEMA_PATH, "utf8"));

// Safe migration for existing dev.sqlite columns
try {
  const cols = db.prepare("PRAGMA table_info(habit_sessions)").all().map((c) => c.name);
  if (!cols.includes("exercises")) db.exec("ALTER TABLE habit_sessions ADD COLUMN exercises TEXT DEFAULT '[]'");
  if (!cols.includes("habit_name")) db.exec("ALTER TABLE habit_sessions ADD COLUMN habit_name TEXT DEFAULT ''");
  if (!cols.includes("started_at")) db.exec("ALTER TABLE habit_sessions ADD COLUMN started_at INTEGER");
  if (!cols.includes("ended_at")) db.exec("ALTER TABLE habit_sessions ADD COLUMN ended_at INTEGER");
  const tCols = db.prepare("PRAGMA table_info(training_test_days)").all().map((c) => c.name);
  if (!tCols.includes("split_day")) db.exec("ALTER TABLE training_test_days ADD COLUMN split_day TEXT DEFAULT ''");
} catch {}

const hashPassword = (pw) =>
  crypto.createHash("sha256").update(String(pw)).digest("hex");

const makeToken = () => crypto.randomBytes(24).toString("hex");

function seedUserStarterData(userId) {
  const existingGroups = db
    .prepare("SELECT COUNT(*) as cnt FROM groups WHERE user_id = ?")
    .get(userId);
  if (existingGroups.cnt > 0) return;

  const insertGroup = db.prepare(
    "INSERT INTO groups (user_id, name, color, sort_order) VALUES (?, ?, ?, ?)"
  );
  const gKraft = insertGroup.run(userId, "Kraft & Gym", "violet", 0).lastInsertRowid;
  const gAusdauer = insertGroup.run(userId, "Ausdauer", "emerald", 1).lastInsertRowid;
  const gMobility = insertGroup.run(userId, "Mobility", "amber", 2).lastInsertRowid;

  const insertHabit = db.prepare(`
    INSERT INTO habits (user_id, group_id, name, description, discipline, frequency, times_per_week, icon, type)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'good')
  `);
  insertHabit.run(userId, gKraft, "Gym Training", "Push / Pull / Legs", "gym", "pro_woche", 3, "Dumbbell");
  insertHabit.run(userId, gAusdauer, "Laufen", "Grundlage & Tempo", "running", "pro_woche", 2, "Footprints");
  insertHabit.run(userId, gAusdauer, "Schwimmen", "Technik & Ausdauer", "swimming", "pro_woche", 1, "Waves");
  insertHabit.run(userId, gMobility, "Dehnen & Mobility", "Hüfte, Rücken, Schultern", "stretching", "täglich", 1, "HeartPulse");
}

// Seed default dev user if DB has no users yet
const userCount = db.prepare("SELECT COUNT(*) as cnt FROM users").get();
if (userCount.cnt === 0) {
  const token = makeToken();
  const res = db
    .prepare("INSERT INTO users (email, password_hash, token) VALUES (?, ?, ?)")
    .run("dev@dailycycle.local", hashPassword("dev1234"), token);
  seedUserStarterData(Number(res.lastInsertRowid));
  console.log("🌱 Dev-User erstellt: dev@dailycycle.local / dev1234");
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
  });
}

function getAuthUser(req) {
  const auth = req.headers["authorization"] || "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  return db.prepare("SELECT id, email, token FROM users WHERE token = ?").get(token) || null;
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    return sendJson(res, 204, {});
  }

  const url = new URL(req.url, `http://localhost:${PORT}`);
  const type = url.searchParams.get("type") || "";
  const id = url.searchParams.get("id");
  const habitId = url.searchParams.get("habit_id");
  const dateParam = url.searchParams.get("date");

  try {
    // ---------------- AUTH ----------------
    if (type === "login" && req.method === "POST") {
      const { email, password } = await readBody(req);
      const user = db
        .prepare("SELECT * FROM users WHERE email = ?")
        .get((email || "").trim().toLowerCase());

      if (!user || user.password_hash !== hashPassword(password)) {
        return sendJson(res, 401, { error: "E-Mail oder Passwort ungültig" });
      }
      const token = user.token || makeToken();
      db.prepare("UPDATE users SET token = ? WHERE id = ?").run(token, user.id);
      return sendJson(res, 200, {
        user: { id: user.id, email: user.email, token },
      });
    }

    if (type === "register" && req.method === "POST") {
      const { email, password } = await readBody(req);
      const cleanEmail = (email || "").trim().toLowerCase();
      if (!cleanEmail || !password) {
        return sendJson(res, 400, { error: "E-Mail und Passwort erforderlich" });
      }
      const exists = db.prepare("SELECT id FROM users WHERE email = ?").get(cleanEmail);
      if (exists) {
        return sendJson(res, 409, { error: "E-Mail bereits registriert" });
      }
      const token = makeToken();
      const info = db
        .prepare("INSERT INTO users (email, password_hash, token) VALUES (?, ?, ?)")
        .run(cleanEmail, hashPassword(password), token);
      seedUserStarterData(Number(info.lastInsertRowid));
      return sendJson(res, 201, {
        ok: true,
        user: { id: Number(info.lastInsertRowid), email: cleanEmail, token },
      });
    }

    if (type === "validate") {
      const user = getAuthUser(req);
      return sendJson(res, 200, { ok: !!user });
    }

    // ---------------- PROTECTED ROUTES ----------------
    const user = getAuthUser(req);
    if (!user) {
      return sendJson(res, 401, { error: "Nicht autorisiert" });
    }

    // GROUPS
    if (type === "groups") {
      if (req.method === "GET") {
        const rows = db
          .prepare("SELECT * FROM groups WHERE user_id = ? ORDER BY sort_order ASC, id ASC")
          .all(user.id);
        return sendJson(res, 200, rows);
      }
      if (req.method === "POST") {
        const body = await readBody(req);
        if (id) {
          db.prepare("UPDATE groups SET name = ?, color = ? WHERE id = ? AND user_id = ?").run(
            body.name,
            body.color || "emerald",
            Number(id),
            user.id
          );
          return sendJson(res, 200, { ok: true, id: Number(id) });
        }
        const maxOrder = db
          .prepare("SELECT COALESCE(MAX(sort_order), -1) as m FROM groups WHERE user_id = ?")
          .get(user.id).m;
        const info = db
          .prepare("INSERT INTO groups (user_id, name, color, sort_order) VALUES (?, ?, ?, ?)")
          .run(user.id, body.name, body.color || "emerald", maxOrder + 1);
        return sendJson(res, 201, { ok: true, id: Number(info.lastInsertRowid) });
      }
      if (req.method === "DELETE" && id) {
        db.prepare("DELETE FROM groups WHERE id = ? AND user_id = ?").run(Number(id), user.id);
        return sendJson(res, 200, { ok: true });
      }
    }

    if (type === "groups_reorder" && req.method === "POST") {
      const body = await readBody(req);
      const order = Array.isArray(body.order) ? body.order : [];
      const stmt = db.prepare("UPDATE groups SET sort_order = ? WHERE id = ? AND user_id = ?");
      order.forEach((gid, idx) => stmt.run(idx, Number(gid), user.id));
      return sendJson(res, 200, { ok: true });
    }

    // HABITS / TRAININGS
    if (type === "habits") {
      if (req.method === "GET") {
        const rows = db
          .prepare("SELECT * FROM habits WHERE user_id = ? ORDER BY id DESC")
          .all(user.id)
          .map((r) => ({
            ...r,
            linked_ids: JSON.parse(r.linked_ids || "[]"),
          }));
        return sendJson(res, 200, rows);
      }
      if (req.method === "POST") {
        const b = await readBody(req);
        const linked = JSON.stringify(b.linked_ids || []);
        if (id) {
          db.prepare(`
            UPDATE habits SET
              group_id = ?, name = ?, description = ?, discipline = ?,
              frequency = ?, times_per_day = ?, times_per_week = ?,
              times_per_month = ?, times_per_year = ?, linked_ids = ?,
              icon = ?, type = ?, start_date = ?, end_date = ?
            WHERE id = ? AND user_id = ?
          `).run(
            b.group_id ?? null,
            b.name,
            b.description || "",
            b.discipline || "gym",
            b.frequency || "pro_woche",
            Number(b.times_per_day || 1),
            Number(b.times_per_week || 1),
            Number(b.times_per_month || 1),
            Number(b.times_per_year || 1),
            linked,
            b.icon || "Dumbbell",
            b.type || "good",
            b.start_date || "",
            b.end_date || "",
            Number(id),
            user.id
          );
          return sendJson(res, 200, { ok: true, id: Number(id) });
        }
        const info = db
          .prepare(`
            INSERT INTO habits (
              user_id, group_id, name, description, discipline,
              frequency, times_per_day, times_per_week, times_per_month, times_per_year,
              linked_ids, icon, type, start_date, end_date
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            user.id,
            b.group_id ?? null,
            b.name,
            b.description || "",
            b.discipline || "gym",
            b.frequency || "pro_woche",
            Number(b.times_per_day || 1),
            Number(b.times_per_week || 1),
            Number(b.times_per_month || 1),
            Number(b.times_per_year || 1),
            linked,
            b.icon || "Dumbbell",
            b.type || "good",
            b.start_date || "",
            b.end_date || ""
          );
        return sendJson(res, 201, { ok: true, id: Number(info.lastInsertRowid) });
      }
    }

    if (req.method === "DELETE" && id && !type) {
      db.prepare("DELETE FROM habits WHERE id = ? AND user_id = ?").run(Number(id), user.id);
      return sendJson(res, 200, { ok: true });
    }

    // HABIT PROGRESS
    if (type === "habit_progress") {
      if (req.method === "GET" && habitId) {
        const rows = db
          .prepare("SELECT date, count FROM habit_progress WHERE user_id = ? AND habit_id = ?")
          .all(user.id, Number(habitId));
        return sendJson(res, 200, rows);
      }
      if (req.method === "POST" && habitId) {
        const b = await readBody(req);
        const d = b.date || new Date().toISOString().slice(0, 10);
        db.prepare(`
          INSERT INTO habit_progress (user_id, habit_id, date, count)
          VALUES (?, ?, ?, 1)
          ON CONFLICT(user_id, habit_id, date) DO UPDATE SET count = count + 1
        `).run(user.id, Number(habitId), d);
        return sendJson(res, 200, { ok: true });
      }
      if (req.method === "DELETE" && habitId && dateParam) {
        db.prepare(
          "DELETE FROM habit_progress WHERE user_id = ? AND habit_id = ? AND date = ?"
        ).run(user.id, Number(habitId), dateParam);
        return sendJson(res, 200, { ok: true });
      }
    }

    // HABIT SESSIONS (Workouts)
    if (type === "habit_session") {
      if (req.method === "GET") {
        const rows = db
          .prepare("SELECT * FROM habit_sessions WHERE user_id = ? ORDER BY date DESC, id DESC")
          .all(user.id)
          .map((r) => ({
            ...r,
            startedAt: r.started_at ?? undefined,
            endedAt: r.ended_at ?? undefined,
            exercises: (() => {
              try {
                return JSON.parse(r.exercises || "[]");
              } catch {
                return [];
              }
            })(),
          }));
        return sendJson(res, 200, rows);
      }
      if (req.method === "POST") {
        const b = await readBody(req);
        const exercisesJson = JSON.stringify(Array.isArray(b.exercises) ? b.exercises : []);
        const editId = Number(id || b.id || 0);
        if (editId > 0) {
          db.prepare(`
            UPDATE habit_sessions
            SET discipline = ?, habit_name = ?, intensity = ?, duration = ?, distance = ?, focus = ?, notes = ?, exercises = ?, date = ?
            WHERE id = ? AND user_id = ?
          `).run(
            b.discipline || "gym",
            b.habit_name || "",
            Number(b.intensity || 7),
            Number(b.duration || 0),
            b.distance != null ? Number(b.distance) : null,
            b.focus || "",
            b.notes || "",
            exercisesJson,
            b.date || new Date().toISOString().slice(0, 10),
            editId,
            user.id
          );
          return sendJson(res, 200, { ok: true, id: editId });
        }

        const info = db
          .prepare(`
            INSERT INTO habit_sessions (user_id, habit_id, discipline, habit_name, intensity, duration, distance, focus, notes, exercises, started_at, ended_at, date)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            user.id,
            b.habit_id ? Number(b.habit_id) : null,
            b.discipline || "gym",
            b.habit_name || "",
            Number(b.intensity || 7),
            Number(b.duration || 0),
            b.distance != null ? Number(b.distance) : null,
            b.focus || "",
            b.notes || "",
            exercisesJson,
            b.startedAt || b.started_at || null,
            b.endedAt || b.ended_at || null,
            b.date || new Date().toISOString().slice(0, 10)
          );
        return sendJson(res, 201, { ok: true, id: Number(info.lastInsertRowid) });
      }
      if (req.method === "DELETE" && id) {
        db.prepare("DELETE FROM habit_sessions WHERE id = ? AND user_id = ?").run(Number(id), user.id);
        return sendJson(res, 200, { ok: true });
      }
    }

    // GYM SPLIT SCHEDULE
    if (type === "split_schedule") {
      if (req.method === "GET") {
        const rows = db
          .prepare("SELECT id, start_date AS startDate, split_key AS split, days_per_week AS daysPerWeek FROM gym_split_schedule WHERE user_id = ? ORDER BY start_date ASC")
          .all(user.id);
        return sendJson(res, 200, rows);
      }
      if (req.method === "POST") {
        const b = await readBody(req);
        const startDate = b.startDate || new Date().toISOString().slice(0, 10);
        const info = db
          .prepare(`
            INSERT INTO gym_split_schedule (user_id, start_date, split_key, days_per_week)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(user_id, start_date) DO UPDATE SET split_key = excluded.split_key, days_per_week = excluded.days_per_week
          `)
          .run(user.id, startDate, b.split || "ppl", Number(b.daysPerWeek || 4));
        return sendJson(res, 201, { ok: true, id: Number(info.lastInsertRowid) });
      }
      if (req.method === "DELETE" && id) {
        db.prepare("DELETE FROM gym_split_schedule WHERE id = ? AND user_id = ?").run(Number(id), user.id);
        return sendJson(res, 200, { ok: true });
      }
    }

    // MONTHLY TEST DAYS
    if (type === "test_days") {
      if (req.method === "GET") {
        const rows = db
          .prepare("SELECT * FROM training_test_days WHERE user_id = ? ORDER BY date DESC, id DESC")
          .all(user.id)
          .map((r) => ({
            ...r,
            splitDay: r.split_day || "",
            results: (() => {
              try {
                return JSON.parse(r.results || "[]");
              } catch {
                return [];
              }
            })(),
          }));
        return sendJson(res, 200, rows);
      }
      if (req.method === "POST") {
        const b = await readBody(req);
        const info = db
          .prepare("INSERT INTO training_test_days (user_id, date, split_day, notes, results) VALUES (?, ?, ?, ?, ?)")
          .run(
            user.id,
            b.date || new Date().toISOString().slice(0, 10),
            b.splitDay || b.split_day || "",
            b.notes || "",
            JSON.stringify(Array.isArray(b.results) ? b.results : [])
          );
        return sendJson(res, 201, { ok: true, id: Number(info.lastInsertRowid) });
      }
      if (req.method === "DELETE" && id) {
        db.prepare("DELETE FROM training_test_days WHERE id = ? AND user_id = ?").run(Number(id), user.id);
        return sendJson(res, 200, { ok: true });
      }
    }

    return sendJson(res, 404, { error: "Unbekannter Endpoint" });
  } catch (err) {
    console.error("Dev-API Error:", err);
    return sendJson(res, 500, { error: err.message });
  }
});

server.listen(PORT, () => {
  console.log(`🗄️  SQLite Dev-API läuft auf http://localhost:${PORT} (${DB_PATH})`);
});
