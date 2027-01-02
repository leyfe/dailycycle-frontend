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
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Max-Age: 86400");
header("Content-Type: application/json; charset=utf-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
  http_response_code(200);
  exit;
}

error_reporting(E_ERROR | E_PARSE);
ini_set('display_errors', 0);

// PHP 8.1+ wirft standardmäßig mysqli_sql_exception bei prepare/connect -> abschalten
if (function_exists('mysqli_report')) {
  mysqli_report(MYSQLI_REPORT_OFF);
}

$dbFile = __DIR__ . '/db_connect.php';
if (!file_exists($dbFile)) {
  http_response_code(500);
  echo json_encode(["error" => "db_connect.php fehlt im api/-Ordner"]);
  exit;
}
require_once $dbFile;

try {
  if (!isset($conn) || !($conn instanceof mysqli)) {
    $conn = @new mysqli($host ?? '', $user ?? '', $pass ?? '', $db ?? '');
  }
  if ($conn->connect_error) {
    http_response_code(500);
    echo json_encode(["error" => "DB connection failed: " . $conn->connect_error]);
    exit;
  }
  $conn->set_charset("utf8mb4");
} catch (Throwable $e) {
  http_response_code(500);
  echo json_encode(["error" => "DB init error: " . $e->getMessage()]);
  exit;
}

$type = $_GET['type'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

function readJsonBody() {
  $raw = file_get_contents('php://input');
  $data = json_decode($raw, true);
  return is_array($data) ? $data : [];
}

function extractBearerToken() {
  $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? null;
  if (!$authHeader && function_exists('getallheaders')) {
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? $headers['authorization'] ?? null;
  }
  if ($authHeader && preg_match('/Bearer\s(\S+)/', $authHeader, $matches)) {
    return trim($matches[1]);
  }
  return null;
}

// =======================================================
// 🔹 1. TOKEN VALIDIEREN (?type=validate)
// =======================================================
if ($type === 'validate') {
  $token = extractBearerToken();
  if (!$token) {
    http_response_code(401);
    echo json_encode(["ok" => false, "error" => "Missing token"]);
    exit;
  }

  $userId = null;
  $stmt = @$conn->prepare("SELECT user_id FROM user_tokens WHERE token = ? LIMIT 1");
  if ($stmt) {
    $stmt->bind_param("s", $token);
    $stmt->execute();
    $res = $stmt->get_result();
    if ($res && ($ut = $res->fetch_assoc())) {
      $userId = (int)$ut["user_id"];
    }
    $stmt->close();
  }

  if (!$userId) {
    $stmt = @$conn->prepare("SELECT id FROM users WHERE token = ? LIMIT 1");
    if ($stmt) {
      $stmt->bind_param("s", $token);
      $stmt->execute();
      $res = $stmt->get_result();
      if ($res && ($u = $res->fetch_assoc())) {
        $userId = (int)$u["id"];
      }
      $stmt->close();
    }
  }

  if (!$userId) {
    http_response_code(401);
    echo json_encode(["ok" => false]);
    exit;
  }

  echo json_encode(["ok" => true, "user_id" => $userId]);
  exit;
}

// =======================================================
// 🔹 2. LOGIN (?type=login)
// =======================================================
if ($type === 'login' && $method === 'POST') {
  $body = readJsonBody();
  $email = trim(strtolower($body['email'] ?? ''));
  $password = (string)($body['password'] ?? '');

  if ($email === '' || $password === '') {
    http_response_code(400);
    echo json_encode(["error" => "E-Mail und Passwort erforderlich"]);
    exit;
  }

  $stmt = @$conn->prepare("SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1");
  if (!$stmt) {
    http_response_code(500);
    echo json_encode(["error" => "Users query failed: " . $conn->error]);
    exit;
  }
  $stmt->bind_param("s", $email);
  $stmt->execute();
  $res = $stmt->get_result();
  $row = $res ? $res->fetch_assoc() : null;
  $stmt->close();

  $hash = $row['password_hash'] ?? $row['password'] ?? '';
  if (!$row || !$hash || !password_verify($password, $hash)) {
    http_response_code(401);
    echo json_encode(["error" => "Ungültige E-Mail oder Passwort"]);
    exit;
  }

  $uid = (int)$row['id'];
  $token = bin2hex(random_bytes(32));
  $ua = substr($_SERVER['HTTP_USER_AGENT'] ?? 'Web', 0, 110);

  $inserted = false;
  $stmt = @$conn->prepare("INSERT INTO user_tokens (user_id, token, device_label) VALUES (?, ?, ?)");
  if ($stmt) {
    $stmt->bind_param("iss", $uid, $token, $ua);
    $inserted = @$stmt->execute();
    $stmt->close();
  }

  if (!$inserted) {
    $stmt = @$conn->prepare("UPDATE users SET token = ? WHERE id = ?");
    if ($stmt) {
      $stmt->bind_param("si", $token, $uid);
      @$stmt->execute();
      $stmt->close();
    }
  }

  echo json_encode([
    "user" => [
      "id" => $uid,
      "email" => $row['email'],
      "token" => $token,
    ],
  ]);
  exit;
}

// =======================================================
// 🔹 3. REGISTRIERUNG (?type=register)
// =======================================================
if ($type === 'register' && $method === 'POST') {
  $body = readJsonBody();
  $email = trim(strtolower($body['email'] ?? ''));
  $password = (string)($body['password'] ?? '');

  if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(["error" => "Ungültige E-Mail-Adresse"]);
    exit;
  }
  if (strlen($password) < 6) {
    http_response_code(400);
    echo json_encode(["error" => "Passwort muss mindestens 6 Zeichen haben"]);
    exit;
  }

  $stmt = @$conn->prepare("SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1");
  if (!$stmt) {
    http_response_code(500);
    echo json_encode(["error" => "Users query failed: " . $conn->error]);
    exit;
  }
  $stmt->bind_param("s", $email);
  $stmt->execute();
  $res = $stmt->get_result();
  if ($res && $res->fetch_assoc()) {
    $stmt->close();
    http_response_code(409);
    echo json_encode(["error" => "E-Mail ist bereits registriert"]);
    exit;
  }
  $stmt->close();

  $hash = password_hash($password, PASSWORD_DEFAULT);
  $stmt = @$conn->prepare("INSERT INTO users (email, password_hash) VALUES (?, ?)");
  if (!$stmt) {
    $stmt = @$conn->prepare("INSERT INTO users (email, password) VALUES (?, ?)");
  }
  if (!$stmt) {
    http_response_code(500);
    echo json_encode(["error" => "Insert user failed: " . $conn->error]);
    exit;
  }
  $stmt->bind_param("ss", $email, $hash);
  if (!@$stmt->execute()) {
    $err = $stmt->error;
    $stmt->close();
    http_response_code(500);
    echo json_encode(["error" => "Registrierung fehlgeschlagen: " . $err]);
    exit;
  }
  $stmt->close();

  http_response_code(201);
  echo json_encode(["ok" => true]);
  exit;
}

http_response_code(400);
echo json_encode(["error" => "Invalid auth request"]);
