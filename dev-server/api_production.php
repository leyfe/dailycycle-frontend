<?php
// =======================================================
// 🔹 CORS (lokal + Produktion)
// =======================================================
$allowed_origins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'https://cyclehub.app',
];

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (in_array($origin, $allowed_origins)) {
  header("Access-Control-Allow-Origin: $origin");
}
header("Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Max-Age: 86400");
header("Content-Type: application/json; charset=utf-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
  http_response_code(200);
  exit;
}

// =======================================================
// 🚫 WARNINGS / NOTICE / DEPRECATED AUSBLENDEN (Strato-Fix)
// =======================================================
error_reporting(E_ERROR | E_PARSE);
ini_set('display_errors', 0);
ob_start();

// =======================================================
// 🔹 Datenbankverbindung über vorhandene db_connect.php
// =======================================================
require_once __DIR__ . '/db_connect.php';

$conn = new mysqli($host, $user, $pass, $db);
$conn->set_charset("utf8mb4");
if ($conn->connect_error) {
  http_response_code(500);
  echo json_encode(["error" => "DB connection failed"]);
  exit;
}

// =======================================================
// 🧠 Token auslesen (Strato-kompatibel)
// =======================================================
$authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? null;
if (!$authHeader && function_exists('getallheaders')) {
  $headers = getallheaders();
  $authHeader = $headers['Authorization'] ?? $headers['authorization'] ?? null;
}

$userId = null;
if ($authHeader && preg_match('/Bearer\s(\S+)/', $authHeader, $matches)) {
  $token = trim($matches[1]);
  // 1. Multi-Device-Token in user_tokens prüfen
  $stmt = $conn->prepare("SELECT user_id FROM user_tokens WHERE token = ? LIMIT 1");
  if ($stmt) {
    $stmt->bind_param("s", $token);
    $stmt->execute();
    $res = $stmt->get_result();
    if ($ut = $res->fetch_assoc()) {
      $userId = (int)$ut["user_id"];
    }
    $stmt->close();
  }
  // 2. Fallback auf users.token (Abwärtskompatibilität)
  if (!$userId) {
    $stmt = $conn->prepare("SELECT id FROM users WHERE token = ? LIMIT 1");
    $stmt->bind_param("s", $token);
    $stmt->execute();
    $res = $stmt->get_result();
    if ($u = $res->fetch_assoc()) {
      $userId = (int)$u["id"];
    }
    $stmt->close();
  }
}

if (!$userId) {
  http_response_code(401);
  echo json_encode(["error" => "Unauthorized: invalid or missing token"]);
  exit;
}

// =======================================================
// 🔹 Request-Methode + Typ
// =======================================================
$method = $_SERVER["REQUEST_METHOD"];
$qs = $_SERVER['QUERY_STRING'] ?? '';
parse_str($qs, $query);
$type = $query['type'] ?? $_GET['type'] ?? $_REQUEST['type'] ?? null;

// =======================================================
// 🏋️ RELATIONALER ÜBUNGS-KATALOG & SESSION-EXERCISES
// =======================================================
function ensureExerciseRelationalTables($conn) {
  static $done = false;
  if ($done) return;
  $done = true;

  $conn->query("CREATE TABLE IF NOT EXISTS exercises (
    id INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id INT(11) NOT NULL DEFAULT 0,
    name VARCHAR(150) NOT NULL,
    discipline VARCHAR(30) NOT NULL DEFAULT 'gym',
    category VARCHAR(100) DEFAULT NULL,
    is_custom TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP NULL DEFAULT current_timestamp(),
    UNIQUE KEY uniq_ex_user_disc_name (user_id, discipline, name),
    KEY idx_ex_disc (discipline)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");

  $conn->query("CREATE TABLE IF NOT EXISTS session_exercises (
    id INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
    session_id INT(11) NOT NULL,
    user_id INT(11) NOT NULL,
    date DATE NOT NULL,
    discipline VARCHAR(30) NOT NULL DEFAULT 'gym',
    focus VARCHAR(100) DEFAULT NULL,
    exercise_id INT(11) DEFAULT NULL,
    exercise_name VARCHAR(150) NOT NULL,
    exercise_order SMALLINT(6) NOT NULL DEFAULT 1,
    set_number SMALLINT(6) NOT NULL DEFAULT 1,
    reps INT(11) DEFAULT NULL,
    weight_kg DECIMAL(7,2) DEFAULT NULL,
    volume_kg DECIMAL(10,2) DEFAULT NULL,
    duration_sec INT(11) DEFAULT NULL,
    notes VARCHAR(255) DEFAULT NULL,
    created_at TIMESTAMP NULL DEFAULT current_timestamp(),
    KEY idx_se_session (session_id),
    KEY idx_se_user_date (user_id, date),
    KEY idx_se_exercise (exercise_name),
    CONSTRAINT fk_se_session FOREIGN KEY (session_id) REFERENCES habit_sessions (id) ON DELETE CASCADE,
    CONSTRAINT fk_se_exercise FOREIGN KEY (exercise_id) REFERENCES exercises (id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");

  $cntRes = $conn->query("SELECT COUNT(*) AS cnt FROM exercises WHERE user_id = 0");
  $cntRow = $cntRes ? $cntRes->fetch_assoc() : null;
  if (!$cntRow || intval($cntRow["cnt"]) === 0) {
    $seed = [
      ['Bankdrücken', 'gym', 'Brust & Rücken'],
      ['Schrägbankdrücken', 'gym', 'Brust & Rücken'],
      ['Brustpresse (Decline)', 'gym', 'Brust & Rücken'],
      ['Kurzhantel-Drücken', 'gym', 'Brust'],
      ['Butterfly', 'gym', 'Brust & Rücken'],
      ['Dips', 'gym', 'Push / Arme'],
      ['Klimmzüge', 'gym', 'Brust & Rücken'],
      ['Latzug', 'gym', 'Brust & Rücken'],
      ['Latzugmaschine', 'gym', 'Brust & Rücken'],
      ['Langhantel-Rudern', 'gym', 'Brust & Rücken'],
      ['Kabelrudern', 'gym', 'Brust & Rücken'],
      ['Rudermaschine', 'gym', 'Brust & Rücken'],
      ['Oberer Rücken Maschine', 'gym', 'Brust & Rücken'],
      ['Kreuzheben', 'gym', 'Rücken'],
      ['Face Pulls', 'gym', 'Pull'],
      ['Schulterdrücken', 'gym', 'Schultern & Arme'],
      ['Schulterdrücken Maschine', 'gym', 'Schultern & Arme'],
      ['Arnold Press', 'gym', 'Schultern'],
      ['Seitheben', 'gym', 'Schultern & Arme'],
      ['Seitheben Kabelzug', 'gym', 'Schultern & Arme'],
      ['Frontheben', 'gym', 'Schultern'],
      ['Reverse Flys', 'gym', 'Schultern & Arme'],
      ['Bizeps-Curls', 'gym', 'Schultern & Arme'],
      ['Bizeps Langhantel', 'gym', 'Schultern & Arme'],
      ['Langhantel-Curls', 'gym', 'Arme'],
      ['Bizeps Kabelzug', 'gym', 'Schultern & Arme'],
      ['Hammer-Curls', 'gym', 'Schultern & Arme'],
      ['Preacher Curls', 'gym', 'Arme'],
      ['French Press', 'gym', 'Schultern & Arme'],
      ['Trizepsdrücken Kabel', 'gym', 'Schultern & Arme'],
      ['Kniebeugen', 'gym', 'Beine'],
      ['Beinpresse', 'gym', 'Beine'],
      ['Rumänisches Kreuzheben', 'gym', 'Beine'],
      ['Beinstrecker', 'gym', 'Beine'],
      ['Beinbeuger sitzend', 'gym', 'Beine'],
      ['Beinbeuger liegend', 'gym', 'Beine'],
      ['Abduktoren Maschine', 'gym', 'Beine'],
      ['Adduktoren Maschine', 'gym', 'Beine'],
      ['Wadenheben sitzend', 'gym', 'Beine'],
      ['Wadenheben liegend', 'gym', 'Beine'],
      ['Ausfallschritte', 'gym', 'Beine'],
      ['Bauchpresse', 'gym', 'Unterkörper'],
      ['Plank', 'gym', 'Core & Bauch'],
      ['Beinheben hängend', 'gym', 'Core & Bauch'],
      ['Crunches Kabel', 'gym', 'Core & Bauch'],
      ['Russian Twist', 'gym', 'Core & Bauch'],
      ['Ab-Wheel', 'gym', 'Core & Bauch'],
      ['Liegestütze', 'free', 'Freies Training'],
      ['Navy Seal Liegestütze', 'free', 'Freies Training'],
      ['Klimmzüge', 'free', 'Freies Training'],
      ['Dips', 'free', 'Freies Training'],
      ['Kniebeugen', 'free', 'Freies Training'],
      ['Burpees', 'free', 'Freies Training'],
      ['Sit-Ups', 'free', 'Freies Training'],
      ['Plank', 'free', 'Freies Training'],
      ['Box Jumps', 'free', 'Freies Training'],
      ['Kettlebell Swings', 'free', 'Freies Training'],
    ];
    $sStmt = $conn->prepare("INSERT IGNORE INTO exercises (user_id, name, discipline, category, is_custom) VALUES (0, ?, ?, ?, 0)");
    if ($sStmt) {
      foreach ($seed as $item) {
        $sStmt->bind_param("sss", $item[0], $item[1], $item[2]);
        $sStmt->execute();
      }
      $sStmt->close();
    }
  }
}

function resolveExerciseId($conn, $userId, $discipline, $name, $category = null) {
  $clean = trim((string)$name);
  if ($clean === "") return null;
  $disc = ($discipline === "free") ? "free" : "gym";

  $stmt = $conn->prepare("SELECT id FROM exercises WHERE name = ? AND discipline = ? AND user_id IN (0, ?) ORDER BY user_id DESC LIMIT 1");
  if ($stmt) {
    $stmt->bind_param("ssi", $clean, $disc, $userId);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    if ($row) return intval($row["id"]);
  }

  $ins = $conn->prepare("INSERT IGNORE INTO exercises (user_id, name, discipline, category, is_custom) VALUES (?, ?, ?, ?, 1)");
  if ($ins) {
    $cat = $category ?: ($disc === "free" ? "Freies Training" : "Eigene");
    $ins->bind_param("isss", $userId, $clean, $disc, $cat);
    $ins->execute();
    $newId = $ins->insert_id;
    $ins->close();
    if ($newId > 0) return intval($newId);
  }

  $retry = $conn->prepare("SELECT id FROM exercises WHERE name = ? AND discipline = ? AND user_id = ? LIMIT 1");
  if ($retry) {
    $retry->bind_param("ssi", $clean, $disc, $userId);
    $retry->execute();
    $rRow = $retry->get_result()->fetch_assoc();
    $retry->close();
    if ($rRow) return intval($rRow["id"]);
  }
  return null;
}

function syncSessionExercises($conn, $sessionId, $userId, $date, $discipline, $focus, $exercisesArr) {
  if ($sessionId <= 0) return;
  $del = $conn->prepare("DELETE FROM session_exercises WHERE session_id = ?");
  if ($del) {
    $del->bind_param("i", $sessionId);
    $del->execute();
    $del->close();
  }
  if (!is_array($exercisesArr) || count($exercisesArr) === 0) return;

  $ins = $conn->prepare("
    INSERT INTO session_exercises
      (session_id, user_id, date, discipline, focus, exercise_id, exercise_name, exercise_order, set_number, reps, weight_kg, volume_kg, duration_sec, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ");
  if (!$ins) return;

  $order = 0;
  foreach ($exercisesArr as $ex) {
    if (!is_array($ex)) continue;
    $exName = trim((string)($ex["name"] ?? ""));
    if ($exName === "") continue;
    $order++;
    $exId = resolveExerciseId($conn, $userId, $discipline, $exName, $focus);
    $exNotes = isset($ex["notes"]) && $ex["notes"] !== "" ? substr((string)$ex["notes"], 0, 255) : null;

    $setList = (!empty($ex["setList"]) && is_array($ex["setList"])) ? $ex["setList"] : null;
    if ($setList && count($setList) > 0) {
      $setNum = 0;
      foreach ($setList as $setItem) {
        $setNum++;
        $reps = isset($setItem["reps"]) && $setItem["reps"] !== "" && $setItem["reps"] !== null ? intval($setItem["reps"]) : null;
        $weight = isset($setItem["weight"]) && $setItem["weight"] !== "" && $setItem["weight"] !== null ? floatval($setItem["weight"]) : null;
        $durSec = isset($setItem["duration"]) && $setItem["duration"] !== "" && $setItem["duration"] !== null ? intval($setItem["duration"]) : null;
        $vol = ($reps !== null && $weight !== null) ? round($reps * $weight, 2) : null;
        $ins->bind_param("iisssisiiiddis", $sessionId, $userId, $date, $discipline, $focus, $exId, $exName, $order, $setNum, $reps, $weight, $vol, $durSec, $exNotes);
        $ins->execute();
      }
    } else {
      $setsCount = max(1, intval($ex["sets"] ?? 1));
      $reps = isset($ex["reps"]) && $ex["reps"] !== "" && $ex["reps"] !== null ? intval($ex["reps"]) : null;
      $weight = isset($ex["weight"]) && $ex["weight"] !== "" && $ex["weight"] !== null ? floatval($ex["weight"]) : null;
      $durSec = isset($ex["duration"]) && $ex["duration"] !== "" && $ex["duration"] !== null ? intval($ex["duration"]) : null;
      $vol = ($reps !== null && $weight !== null) ? round($reps * $weight, 2) : null;
      for ($s = 1; $s <= $setsCount; $s++) {
        $ins->bind_param("iisssisiiiddis", $sessionId, $userId, $date, $discipline, $focus, $exId, $exName, $order, $s, $reps, $weight, $vol, $durSec, $exNotes);
        $ins->execute();
      }
    }
  }
  $ins->close();
}

function backfillSessionExercises($conn, $userId) {
  $q = $conn->prepare("
    SELECT hs.id, hs.date, hs.discipline, hs.focus, hs.exercises
    FROM habit_sessions hs
    WHERE hs.user_id = ?
      AND hs.exercises IS NOT NULL
      AND hs.exercises != ''
      AND hs.exercises != '[]'
      AND NOT EXISTS (SELECT 1 FROM session_exercises se WHERE se.session_id = hs.id)
    LIMIT 200
  ");
  if (!$q) return;
  $q->bind_param("i", $userId);
  $q->execute();
  $res = $q->get_result();
  $pending = [];
  while ($row = $res->fetch_assoc()) {
    $pending[] = $row;
  }
  $q->close();

  foreach ($pending as $row) {
    $arr = json_decode($row["exercises"], true);
    if (is_array($arr) && count($arr) > 0) {
      syncSessionExercises($conn, intval($row["id"]), $userId, $row["date"], $row["discipline"] ?: "gym", $row["focus"] ?: "", $arr);
    }
  }
}

// =======================================================
// 🟧 WORKOUT SESSIONS (type=habit_session)
// Unterstützt Gym Splits, Laufen, Schwimmen, Dehnen & Freies Training
// =======================================================
if ($type === 'habit_session') {
  $colRes = $conn->query("SHOW COLUMNS FROM habit_sessions LIKE 'environment'");
  if ($colRes && $colRes->num_rows === 0) {
    $conn->query("ALTER TABLE habit_sessions ADD COLUMN environment VARCHAR(20) DEFAULT NULL AFTER focus");
  }
  ensureExerciseRelationalTables($conn);
  switch ($method) {
    case 'GET':
      backfillSessionExercises($conn, $userId);
      $habitId = intval($query["habit_id"] ?? 0);
      if ($habitId > 0) {
        $stmt = $conn->prepare("SELECT * FROM habit_sessions WHERE user_id = ? AND habit_id = ? ORDER BY date DESC, id DESC");
        $stmt->bind_param("ii", $userId, $habitId);
      } else {
        $stmt = $conn->prepare("SELECT * FROM habit_sessions WHERE user_id = ? ORDER BY date DESC, id DESC");
        $stmt->bind_param("i", $userId);
      }
      $stmt->execute();
      $res = $stmt->get_result();
      $rows = [];
      while ($r = $res->fetch_assoc()) {
        $r["exercises"] = !empty($r["exercises"]) ? (json_decode($r["exercises"], true) ?: []) : [];
        if ($r["distance"] !== null) $r["distance"] = (float)$r["distance"];
        if ($r["duration"] !== null) $r["duration"] = (int)$r["duration"];
        if ($r["started_at"] !== null) $r["started_at"] = (int)$r["started_at"];
        if ($r["ended_at"] !== null) $r["ended_at"] = (int)$r["ended_at"];
        $rows[] = $r;
      }
      $stmt->close();
      echo json_encode($rows);
      exit;

    case 'POST':
      $input = json_decode(file_get_contents("php://input"), true) ?: [];
      $id         = intval($query["id"] ?? $input["id"] ?? 0);
      $habitId    = !empty($input["habit_id"]) ? intval($input["habit_id"]) : null;
      $discipline = (string)($input["discipline"] ?? "gym");
      $habitName  = (string)($input["habit_name"] ?? "");
      $focus      = (string)($input["focus"] ?? "");
      $environment = isset($input["environment"]) && $input["environment"] !== "" ? (string)$input["environment"] : null;
      $intensity  = isset($input["intensity"]) ? (string)$input["intensity"] : null;
      $duration   = isset($input["duration"]) ? intval($input["duration"]) : 0;
      $distance   = isset($input["distance"]) && $input["distance"] !== "" && $input["distance"] !== null
                    ? (float)$input["distance"] : null;
      $notes      = (string)($input["notes"] ?? "");
      $exercises  = json_encode($input["exercises"] ?? [], JSON_UNESCAPED_UNICODE);
      $startedAt  = !empty($input["startedAt"]) ? intval($input["startedAt"]) : (!empty($input["started_at"]) ? intval($input["started_at"]) : null);
      $endedAt    = !empty($input["endedAt"]) ? intval($input["endedAt"]) : (!empty($input["ended_at"]) ? intval($input["ended_at"]) : null);
      $date       = (string)($input["date"] ?? date("Y-m-d"));

      if ($id > 0) {
        $stmt = $conn->prepare("
          UPDATE habit_sessions
          SET discipline = ?, habit_name = ?, focus = ?, environment = ?, intensity = ?, duration = ?, distance = ?, notes = ?, exercises = ?, date = ?
          WHERE id = ? AND user_id = ?
        ");
        $stmt->bind_param("sssssidsssii", $discipline, $habitName, $focus, $environment, $intensity, $duration, $distance, $notes, $exercises, $date, $id, $userId);
        $stmt->execute();
        $stmt->close();
        syncSessionExercises($conn, $id, $userId, $date, $discipline, $focus, $input["exercises"] ?? []);
        echo json_encode(["ok" => true, "id" => $id]);
        exit;
      }

      // Optional: Habit-Completion hochzählen, falls habit_id gesetzt
      $completionId = null;
      if ($habitId) {
        $cStmt = $conn->prepare("
          INSERT INTO habit_completions (user_id, habit_id, date, count)
          VALUES (?, ?, ?, 1)
          ON DUPLICATE KEY UPDATE count = count + 1
        ");
        $cStmt->bind_param("iis", $userId, $habitId, $date);
        $cStmt->execute();
        $cStmt->close();

        $gStmt = $conn->prepare("SELECT id FROM habit_completions WHERE user_id = ? AND habit_id = ? AND date = ? LIMIT 1");
        $gStmt->bind_param("iis", $userId, $habitId, $date);
        $gStmt->execute();
        if ($cRow = $gStmt->get_result()->fetch_assoc()) {
          $completionId = (int)$cRow["id"];
        }
        $gStmt->close();
      }

      $stmt = $conn->prepare("
        INSERT INTO habit_sessions
          (user_id, habit_id, completion_id, discipline, habit_name, focus, environment, intensity, duration, distance, notes, exercises, started_at, ended_at, date)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ");
      $stmt->bind_param(
        "iiisssssidssiis",
        $userId, $habitId, $completionId, $discipline, $habitName, $focus, $environment,
        $intensity, $duration, $distance, $notes, $exercises, $startedAt, $endedAt, $date
      );
      $stmt->execute();
      $newId = $conn->insert_id;
      $stmt->close();

      syncSessionExercises($conn, $newId, $userId, $date, $discipline, $focus, $input["exercises"] ?? []);

      echo json_encode(["ok" => true, "id" => $newId, "completion_id" => $completionId]);
      exit;

    case 'DELETE':
      $id = intval($query["id"] ?? 0);
      if ($id > 0) {
        $sel = $conn->prepare("SELECT habit_id, date, completion_id FROM habit_sessions WHERE id = ? AND user_id = ? LIMIT 1");
        $sel->bind_param("ii", $id, $userId);
        $sel->execute();
        $row = $sel->get_result()->fetch_assoc();
        $sel->close();

        $stmt = $conn->prepare("DELETE FROM habit_sessions WHERE id = ? AND user_id = ?");
        $stmt->bind_param("ii", $id, $userId);
        $stmt->execute();
        $deleted = $stmt->affected_rows > 0;
        $stmt->close();

        if ($deleted && $row && !empty($row["habit_id"])) {
          $hId = intval($row["habit_id"]);
          $sDate = $row["date"];
          $cId = !empty($row["completion_id"]) ? intval($row["completion_id"]) : 0;
          if ($cId > 0) {
            $uStmt = $conn->prepare("UPDATE habit_completions SET count = GREATEST(0, count - 1) WHERE id = ? AND user_id = ?");
            $uStmt->bind_param("ii", $cId, $userId);
            $uStmt->execute();
            $uStmt->close();
            $dStmt = $conn->prepare("DELETE FROM habit_completions WHERE id = ? AND user_id = ? AND count <= 0");
            $dStmt->bind_param("ii", $cId, $userId);
            $dStmt->execute();
            $dStmt->close();
          } elseif ($hId > 0 && !empty($sDate)) {
            $uStmt = $conn->prepare("UPDATE habit_completions SET count = GREATEST(0, count - 1) WHERE user_id = ? AND habit_id = ? AND date = ?");
            $uStmt->bind_param("iis", $userId, $hId, $sDate);
            $uStmt->execute();
            $uStmt->close();
            $dStmt = $conn->prepare("DELETE FROM habit_completions WHERE user_id = ? AND habit_id = ? AND date = ? AND count <= 0");
            $dStmt->bind_param("iis", $userId, $hId, $sDate);
            $dStmt->execute();
            $dStmt->close();
          }
        }
      }
      echo json_encode(["ok" => true]);
      exit;
  }
}

// =======================================================
// 📅 GYM SPLIT PLANER (type=split_schedule)
// =======================================================
if ($type === 'split_schedule') {
  switch ($method) {
    case 'GET':
      $stmt = $conn->prepare("SELECT id, start_date AS startDate, split_key AS split, days_per_week AS daysPerWeek FROM gym_split_schedule WHERE user_id = ? ORDER BY start_date ASC");
      $stmt->bind_param("i", $userId);
      $stmt->execute();
      $rows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
      $stmt->close();
      echo json_encode($rows);
      exit;

    case 'POST':
      $input = json_decode(file_get_contents("php://input"), true) ?: [];
      $startDate = (string)($input["startDate"] ?? date("Y-m-d"));
      $splitKey  = (string)($input["split"] ?? "ppl");
      $days      = intval($input["daysPerWeek"] ?? 4);
      $stmt = $conn->prepare("
        INSERT INTO gym_split_schedule (user_id, start_date, split_key, days_per_week)
        VALUES (?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE split_key = VALUES(split_key), days_per_week = VALUES(days_per_week)
      ");
      $stmt->bind_param("issi", $userId, $startDate, $splitKey, $days);
      $stmt->execute();
      $newId = $conn->insert_id;
      $stmt->close();
      echo json_encode(["ok" => true, "id" => $newId]);
      exit;

    case 'DELETE':
      $id = intval($query["id"] ?? 0);
      if ($id > 0) {
        $stmt = $conn->prepare("DELETE FROM gym_split_schedule WHERE id = ? AND user_id = ?");
        $stmt->bind_param("ii", $id, $userId);
        $stmt->execute();
        $stmt->close();
      }
      echo json_encode(["ok" => true]);
      exit;
  }
}

// =======================================================
// 🏆 MONATLICHE TESTTAGE (type=test_days)
// =======================================================
if ($type === 'test_days') {
  switch ($method) {
    case 'GET':
      $stmt = $conn->prepare("SELECT * FROM training_test_days WHERE user_id = ? ORDER BY date DESC, id DESC");
      $stmt->bind_param("i", $userId);
      $stmt->execute();
      $res = $stmt->get_result();
      $rows = [];
      while ($r = $res->fetch_assoc()) {
        $r["splitDay"] = $r["split_day"] ?? "";
        $r["results"] = json_decode($r["results"] ?? "[]", true) ?: [];
        $rows[] = $r;
      }
      $stmt->close();
      echo json_encode($rows);
      exit;

    case 'POST':
      $input = json_decode(file_get_contents("php://input"), true) ?: [];
      $date     = (string)($input["date"] ?? date("Y-m-d"));
      $splitDay = (string)($input["splitDay"] ?? $input["split_day"] ?? "");
      $notes    = (string)($input["notes"] ?? "");
      $results  = json_encode($input["results"] ?? [], JSON_UNESCAPED_UNICODE);
      $stmt = $conn->prepare("INSERT INTO training_test_days (user_id, date, split_day, notes, results) VALUES (?, ?, ?, ?, ?)");
      $stmt->bind_param("issss", $userId, $date, $splitDay, $notes, $results);
      $stmt->execute();
      $newId = $conn->insert_id;
      $stmt->close();
      echo json_encode(["ok" => true, "id" => $newId]);
      exit;

    case 'DELETE':
      $id = intval($query["id"] ?? 0);
      if ($id > 0) {
        $stmt = $conn->prepare("DELETE FROM training_test_days WHERE id = ? AND user_id = ?");
        $stmt->bind_param("ii", $id, $userId);
        $stmt->execute();
        $stmt->close();
      }
      echo json_encode(["ok" => true]);
      exit;
  }
}

// =======================================================
// ⚖️ KÖRPERGEWICHT (type=body_weights)
// =======================================================
if ($type === 'body_weights') {
  switch ($method) {
    case 'GET':
      $stmt = $conn->prepare("SELECT date, weight FROM body_weights WHERE user_id = ? ORDER BY date ASC");
      $stmt->bind_param("i", $userId);
      $stmt->execute();
      $res = $stmt->get_result();
      $rows = [];
      while ($r = $res->fetch_assoc()) {
        $r["weight"] = (float)$r["weight"];
        $rows[] = $r;
      }
      $stmt->close();
      echo json_encode($rows);
      exit;

    case 'POST':
      $input = json_decode(file_get_contents("php://input"), true) ?: [];
      $date = (string)($input["date"] ?? date("Y-m-d"));
      $weight = (float)($input["weight"] ?? 0);
      if ($weight <= 0) {
        http_response_code(400);
        echo json_encode(["error" => "Invalid weight"]);
        exit;
      }
      $stmt = $conn->prepare("
        INSERT INTO body_weights (user_id, date, weight)
        VALUES (?, ?, ?)
        ON DUPLICATE KEY UPDATE weight = VALUES(weight)
      ");
      $stmt->bind_param("isd", $userId, $date, $weight);
      $stmt->execute();
      $stmt->close();
      echo json_encode(["ok" => true, "date" => $date, "weight" => $weight]);
      exit;

    case 'DELETE':
      $date = (string)($query["date"] ?? "");
      if ($date !== "") {
        $stmt = $conn->prepare("DELETE FROM body_weights WHERE user_id = ? AND date = ?");
        $stmt->bind_param("is", $userId, $date);
        $stmt->execute();
        $stmt->close();
      }
      echo json_encode(["ok" => true]);
      exit;
  }
}

// =======================================================
// ⏱️ LAUFENDE SESSION (type=active_session)
// =======================================================
if ($type === 'active_session') {
  $conn->query("CREATE TABLE IF NOT EXISTS active_sessions (
    user_id INT(11) NOT NULL PRIMARY KEY,
    session_json LONGTEXT NOT NULL,
    updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");

  switch ($method) {
    case 'GET':
      $stmt = $conn->prepare("SELECT session_json FROM active_sessions WHERE user_id = ? LIMIT 1");
      $stmt->bind_param("i", $userId);
      $stmt->execute();
      $row = $stmt->get_result()->fetch_assoc();
      $stmt->close();
      if ($row && !empty($row["session_json"])) {
        echo $row["session_json"];
      } else {
        echo "null";
      }
      exit;

    case 'POST':
      $raw = file_get_contents("php://input");
      $decoded = json_decode($raw, true);
      if (!$decoded || !is_array($decoded)) {
        http_response_code(400);
        echo json_encode(["error" => "Invalid active session payload"]);
        exit;
      }
      $json = json_encode($decoded, JSON_UNESCAPED_UNICODE);
      $stmt = $conn->prepare("
        INSERT INTO active_sessions (user_id, session_json)
        VALUES (?, ?)
        ON DUPLICATE KEY UPDATE session_json = VALUES(session_json)
      ");
      $stmt->bind_param("is", $userId, $json);
      $stmt->execute();
      $stmt->close();
      echo json_encode(["ok" => true]);
      exit;

    case 'DELETE':
      $stmt = $conn->prepare("DELETE FROM active_sessions WHERE user_id = ?");
      $stmt->bind_param("i", $userId);
      $stmt->execute();
      $stmt->close();
      echo json_encode(["ok" => true]);
      exit;
  }
}

// =======================================================
// 🏋️ ÜBUNGS-PRÄFERENZEN (type=exercise_prefs)
// =======================================================
if ($type === 'exercise_prefs') {
  $conn->query("CREATE TABLE IF NOT EXISTS user_exercise_prefs (
    user_id INT(11) NOT NULL PRIMARY KEY,
    prefs_json LONGTEXT NOT NULL,
    updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");

  switch ($method) {
    case 'GET':
      $stmt = $conn->prepare("SELECT prefs_json FROM user_exercise_prefs WHERE user_id = ? LIMIT 1");
      $stmt->bind_param("i", $userId);
      $stmt->execute();
      $row = $stmt->get_result()->fetch_assoc();
      $stmt->close();
      if ($row && !empty($row["prefs_json"])) {
        echo $row["prefs_json"];
      } else {
        echo "null";
      }
      exit;

    case 'POST':
      $raw = file_get_contents("php://input");
      $decoded = json_decode($raw, true);
      if (!is_array($decoded)) {
        http_response_code(400);
        echo json_encode(["error" => "Invalid exercise_prefs payload"]);
        exit;
      }
      $json = json_encode($decoded, JSON_UNESCAPED_UNICODE);
      $stmt = $conn->prepare("
        INSERT INTO user_exercise_prefs (user_id, prefs_json)
        VALUES (?, ?)
        ON DUPLICATE KEY UPDATE prefs_json = VALUES(prefs_json)
      ");
      $stmt->bind_param("is", $userId, $json);
      $stmt->execute();
      $stmt->close();
      ensureExerciseRelationalTables($conn);
      if (!empty($decoded["custom"]) && is_array($decoded["custom"])) {
        foreach (["gym", "free"] as $disc) {
          if (!empty($decoded["custom"][$disc]) && is_array($decoded["custom"][$disc])) {
            foreach ($decoded["custom"][$disc] as $exName) {
              $cleanName = trim((string)$exName);
              if ($cleanName !== "") {
                resolveExerciseId($conn, $userId, $disc, $cleanName, "Eigene");
              }
            }
          }
        }
      }
      echo json_encode(["ok" => true]);
      exit;
  }
}

// =======================================================
// 🎯 CHALLENGES (type=challenges)
// =======================================================
if ($type === 'challenges') {
  $conn->query("CREATE TABLE IF NOT EXISTS user_challenges (
    id INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id INT(11) NOT NULL,
    title VARCHAR(160) NOT NULL,
    mode VARCHAR(20) NOT NULL DEFAULT 'total',
    target_value DECIMAL(10,2) NOT NULL DEFAULT 100,
    unit VARCHAR(20) NOT NULL DEFAULT 'reps',
    period VARCHAR(20) NOT NULL DEFAULT 'month',
    exercise_name VARCHAR(120) DEFAULT NULL,
    discipline VARCHAR(40) DEFAULT NULL,
    start_date DATE DEFAULT NULL,
    end_date DATE DEFAULT NULL,
    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_challenges_user (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");

  $cCol1 = $conn->query("SHOW COLUMNS FROM user_challenges LIKE 'start_date'");
  if ($cCol1 && $cCol1->num_rows === 0) {
    $conn->query("ALTER TABLE user_challenges ADD COLUMN start_date DATE DEFAULT NULL AFTER discipline");
  }
  $cCol2 = $conn->query("SHOW COLUMNS FROM user_challenges LIKE 'end_date'");
  if ($cCol2 && $cCol2->num_rows === 0) {
    $conn->query("ALTER TABLE user_challenges ADD COLUMN end_date DATE DEFAULT NULL AFTER start_date");
  }

  switch ($method) {
    case 'GET':
      $stmt = $conn->prepare("SELECT id, title, mode, target_value AS target, unit, period, exercise_name AS exerciseName, discipline, start_date AS startDate, end_date AS endDate FROM user_challenges WHERE user_id = ? ORDER BY id DESC");
      $stmt->bind_param("i", $userId);
      $stmt->execute();
      $res = $stmt->get_result();
      $rows = [];
      while ($r = $res->fetch_assoc()) {
        $r["target"] = (float)$r["target"];
        $rows[] = $r;
      }
      $stmt->close();
      echo json_encode($rows);
      exit;

    case 'POST':
      $input = json_decode(file_get_contents("php://input"), true) ?: [];
      $title = trim((string)($input["title"] ?? ""));
      if ($title === "") {
        http_response_code(400);
        echo json_encode(["error" => "Title required"]);
        exit;
      }
      $id = intval($input["id"] ?? 0);
      $mode = (string)($input["mode"] ?? "total");
      $target = (float)($input["target"] ?? 100);
      $unit = (string)($input["unit"] ?? "reps");
      $period = (string)($input["period"] ?? "month");
      $exName = isset($input["exerciseName"]) && $input["exerciseName"] !== "" ? (string)$input["exerciseName"] : null;
      $disc = isset($input["discipline"]) && $input["discipline"] !== "" ? (string)$input["discipline"] : null;
      $startDate = isset($input["startDate"]) && preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)$input["startDate"]) ? (string)$input["startDate"] : null;
      $endDate = isset($input["endDate"]) && preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)$input["endDate"]) ? (string)$input["endDate"] : null;

      if ($id > 0) {
        $stmt = $conn->prepare("UPDATE user_challenges SET title = ?, mode = ?, target_value = ?, unit = ?, period = ?, exercise_name = ?, discipline = ?, start_date = ?, end_date = ? WHERE id = ? AND user_id = ?");
        $stmt->bind_param("ssdssssssii", $title, $mode, $target, $unit, $period, $exName, $disc, $startDate, $endDate, $id, $userId);
        $stmt->execute();
        $stmt->close();
        echo json_encode(["ok" => true, "id" => $id]);
        exit;
      }

      $stmt = $conn->prepare("INSERT INTO user_challenges (user_id, title, mode, target_value, unit, period, exercise_name, discipline, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
      $stmt->bind_param("issdssssss", $userId, $title, $mode, $target, $unit, $period, $exName, $disc, $startDate, $endDate);
      $stmt->execute();
      $newId = $conn->insert_id;
      $stmt->close();
      echo json_encode(["ok" => true, "id" => $newId]);
      exit;

    case 'DELETE':
      $id = intval($query["id"] ?? 0);
      if ($id > 0) {
        $stmt = $conn->prepare("DELETE FROM user_challenges WHERE id = ? AND user_id = ?");
        $stmt->bind_param("ii", $id, $userId);
        $stmt->execute();
        $stmt->close();
      }
      echo json_encode(["ok" => true]);
      exit;
  }
}

// =======================================================
// 📅 GEPLANTE TESTWOCHEN (type=planned_test_weeks)
// =======================================================
if ($type === 'planned_test_weeks') {
  switch ($method) {
    case 'GET':
      $stmt = $conn->prepare("SELECT monday_date FROM planned_test_weeks WHERE user_id = ? ORDER BY monday_date ASC");
      $stmt->bind_param("i", $userId);
      $stmt->execute();
      $res = $stmt->get_result();
      $rows = [];
      while ($r = $res->fetch_assoc()) {
        $rows[] = $r["monday_date"];
      }
      $stmt->close();
      echo json_encode($rows);
      exit;

    case 'POST':
      $input = json_decode(file_get_contents("php://input"), true) ?: [];
      $monday = (string)($input["monday_date"] ?? "");
      if ($monday === "") {
        http_response_code(400);
        echo json_encode(["error" => "Missing monday_date"]);
        exit;
      }
      $stmt = $conn->prepare("INSERT IGNORE INTO planned_test_weeks (user_id, monday_date) VALUES (?, ?)");
      $stmt->bind_param("is", $userId, $monday);
      $stmt->execute();
      $stmt->close();
      echo json_encode(["ok" => true, "monday_date" => $monday]);
      exit;

    case 'DELETE':
      $monday = (string)($query["monday_date"] ?? "");
      if ($monday !== "") {
        $stmt = $conn->prepare("DELETE FROM planned_test_weeks WHERE user_id = ? AND monday_date = ?");
        $stmt->bind_param("is", $userId, $monday);
        $stmt->execute();
        $stmt->close();
      }
      echo json_encode(["ok" => true]);
      exit;
  }
}

// =======================================================
// 🟩 GRUPPEN (type=groups)
// =======================================================
if ($type === "groups") {
  switch ($method) {
    case "GET":
      $res = $conn->query("SELECT * FROM `groups` WHERE user_id = $userId ORDER BY sort_order ASC, id ASC");
      $rows = [];
      while ($row = $res->fetch_assoc()) $rows[] = $row;
      echo json_encode($rows);
      exit;

    case "POST":
      $input = json_decode(file_get_contents("php://input"), true);
      if (is_array($input) && isset($input[0]["id"]) && isset($input[0]["sort_order"])) {
        $stmt = $conn->prepare("UPDATE `groups` SET sort_order=? WHERE id=? AND user_id=?");
        foreach ($input as $row) {
          $sid = intval($row["id"]);
          $so  = intval($row["sort_order"]);
          $stmt->bind_param("iii", $so, $sid, $userId);
          $stmt->execute();
        }
        $stmt->close();
        echo json_encode(["ok" => true]);
        exit;
      }
      $id    = intval($query["id"] ?? 0);
      $name  = $conn->real_escape_string($input["name"] ?? "");
      $color = $conn->real_escape_string($input["color"] ?? "#888888");
      $order = intval($input["sort_order"] ?? 0);
      if ($id > 0) {
        $conn->query("UPDATE `groups` SET name='$name', color='$color', sort_order=$order WHERE id=$id AND user_id=$userId");
      } else {
        $conn->query("INSERT INTO `groups` (user_id, name, color, sort_order) VALUES ($userId, '$name', '$color', $order)");
        $id = $conn->insert_id;
      }
      echo json_encode(["ok" => true, "id" => $id]);
      exit;

    case "DELETE":
      $id = intval($query["id"] ?? 0);
      if ($id > 0) $conn->query("DELETE FROM `groups` WHERE id=$id AND user_id=$userId");
      echo json_encode(["ok" => true]);
      exit;
  }
}

// =======================================================
// 🟦 HABIT PROGRESS (type=habit_progress)
// =======================================================
if ($type === 'habit_progress') {
  switch ($method) {
    case 'GET':
      $habitId = intval($query["habit_id"] ?? 0);
      $res = $conn->query("SELECT date, count FROM habit_completions WHERE habit_id=$habitId AND user_id=$userId ORDER BY date ASC");
      $rows = [];
      while ($row = $res->fetch_assoc()) $rows[] = $row;
      echo json_encode($rows);
      exit;

    case 'POST':
      $input = json_decode(file_get_contents("php://input"), true);
      $habitId = intval($query["habit_id"] ?? 0);
      $date = $conn->real_escape_string($input["date"] ?? date("Y-m-d"));
      $conn->query("
        INSERT INTO habit_completions (user_id, habit_id, date, count)
        VALUES ($userId, $habitId, '$date', 1)
        ON DUPLICATE KEY UPDATE count = count + 1
      ");
      echo json_encode(["ok" => true]);
      exit;

    case 'DELETE':
      $habitId = intval($query["habit_id"] ?? 0);
      $date = $conn->real_escape_string($query["date"] ?? date("Y-m-d"));
      if ($habitId > 0) {
        $conn->query("DELETE FROM habit_sessions WHERE user_id=$userId AND habit_id=$habitId AND date='$date'");
        $conn->query("DELETE FROM habit_completions WHERE user_id=$userId AND habit_id=$habitId AND date='$date'");
      }
      echo json_encode(["ok" => true]);
      exit;
  }
}

// =======================================================
// 🟨 HABITS (Standard)
// =======================================================
switch ($method) {
  case "GET":
    $res = $conn->query("SELECT * FROM habits WHERE user_id=$userId ORDER BY id DESC");
    $rows = [];
    while ($row = $res->fetch_assoc()) {
      $row["linked_ids"] = !empty($row["linked_ids"]) ? json_decode($row["linked_ids"], true) : [];
      $rows[] = $row;
    }
    echo json_encode($rows);
    break;

  case "POST":
    $id = intval($query["id"] ?? 0);
    $input = json_decode(file_get_contents("php://input"), true);
    if (!$input || empty($input["name"])) {
      http_response_code(400);
      echo json_encode(["error" => "Invalid input"]);
      exit;
    }
    $name   = $conn->real_escape_string($input["name"]);
    $freq   = $conn->real_escape_string($input["frequency"] ?? "pro_woche");
    $tpw    = intval($input["times_per_week"] ?? 1);
    $gid    = intval($input["group_id"] ?? 0);
    $hType  = $conn->real_escape_string($input["type"] ?? "good");
    $icon   = $conn->real_escape_string($input["icon"] ?? "Dumbbell");
    $linked = isset($input["linked_ids"]) ? json_encode($input["linked_ids"]) : "[]";

    if ($id > 0) {
      $conn->query("UPDATE habits SET name='$name', frequency='$freq', times_per_week=$tpw, group_id=" . ($gid ?: "NULL") . ", type='$hType', icon='$icon', linked_ids='$linked' WHERE id=$id AND user_id=$userId");
    } else {
      $conn->query("INSERT INTO habits (user_id, name, frequency, times_per_week, group_id, type, icon, linked_ids) VALUES ($userId, '$name', '$freq', $tpw, " . ($gid ?: "NULL") . ", '$hType', '$icon', '$linked')");
    }
    echo json_encode(["ok" => true, "id" => ($id > 0 ? $id : $conn->insert_id)]);
    break;

  case "DELETE":
    $id = intval($query["id"] ?? 0);
    if ($id > 0) $conn->query("DELETE FROM habits WHERE id=$id AND user_id=$userId");
    echo json_encode(["ok" => true]);
    break;

  default:
    http_response_code(405);
    echo json_encode(["error" => "Unsupported method"]);
}

$conn->close();

$output = ob_get_clean();
if (stripos($output, 'Deprecated') !== false || stripos($output, 'Warning') !== false || stripos($output, 'Notice') !== false) {
  file_put_contents(__DIR__ . "/php_warnings.log", date("c") . " " . $output . "\n", FILE_APPEND);
  $output = "";
}
echo $output;
