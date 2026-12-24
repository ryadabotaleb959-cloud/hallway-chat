<?php
// JSON API used by the AJAX client. Every input is validated here (server side).
require __DIR__ . '/db.php';
const ONLINE = 30; // seconds without a request before a user counts as offline

function reply($data, $code = 200) {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data);
    exit;
}
function fail($msg, $code = 422) { reply(['ok' => false, 'error' => $msg], $code); }
function input($key) {
    $v = $_POST[$key] ?? '';
    return is_string($v) ? trim($v) : '';
}
function note($room, $text) {
    run('INSERT INTO messages (room_id, body, created_at) VALUES (?,?,?)', [$room, $text, time()]);
}
function leave($user) {
    if ($user['room_id']) note($user['room_id'], $user['username'] . ' left the room');
    run('UPDATE users SET room_id = NULL, typing_until = 0 WHERE id = ?', [$user['id']]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('POST only.', 405);
// Remove users who went silent
foreach (run('SELECT * FROM users WHERE last_seen < ?', [time() - ONLINE])->fetchAll() as $old) {
    leave($old);
    run('DELETE FROM users WHERE id = ?', [$old['id']]);
}
$action = input('action');

if ($action === 'login') {
    $name = preg_replace('/\s+/u', ' ', input('username'));
    if (!preg_match('/^[\p{L}\p{N}_ ]{2,20}$/u', $name))
        fail('Use 2 to 20 characters: letters, numbers, spaces, or underscores.');
    $token = bin2hex(random_bytes(24));
    try {
        run('INSERT INTO users (username, token, last_seen) VALUES (?,?,?)', [$name, $token, time()]);
    } catch (PDOException $e) {
        fail('That name is online right now. Pick another one.', 409);
    }
    reply(['ok' => true, 'username' => $name, 'token' => $token]);
}

$user = run('SELECT * FROM users WHERE token = ?', [input('token')])->fetch();
if (!$user) fail('Your session ended. Please log in again.', 401);
run('UPDATE users SET last_seen = ? WHERE id = ?', [time(), $user['id']]);

if ($action === 'logout') {
    leave($user);
    run('DELETE FROM users WHERE id = ?', [$user['id']]);
    reply(['ok' => true]);
}
if ($action === 'leave') { leave($user); reply(['ok' => true]); }

$room = input('room');
if (!preg_match('/^[1-9]\d{0,5}$/', $room) || !($info = run('SELECT * FROM rooms WHERE id = ?', [$room])->fetch()))
    fail('That room does not exist.');

if ($action === 'join') {
    if ($user['room_id'] != $room) {
        leave($user);
        run('UPDATE users SET room_id = ? WHERE id = ?', [$room, $user['id']]);
        note($room, $user['username'] . ' joined the room');
    }
    reply(['ok' => true, 'room' => $info]);
}
if ($user['room_id'] != $room) fail('Join the room first.', 403);

if ($action === 'send') {
    $text = input('text');
    if (!preg_match('/^.{1,500}$/us', $text)) fail('Messages must be 1 to 500 characters.');
    $recent = run('SELECT COUNT(*) FROM messages WHERE user_id = ? AND created_at > ?', [$user['id'], time() - 5]);
    if ($recent->fetchColumn() >= 8) fail('You are sending messages too fast. Wait a moment.', 429);
    run('INSERT INTO messages (room_id, user_id, username, body, created_at) VALUES (?,?,?,?,?)',
        [$room, $user['id'], $user['username'], $text, time()]);
    run('UPDATE users SET typing_until = 0 WHERE id = ?', [$user['id']]);
    reply(['ok' => true]);
}
if ($action === 'poll') {
    $after = (int) input('after');
    if (input('typing') === '1') run('UPDATE users SET typing_until = ? WHERE id = ?', [time() + 3, $user['id']]);
    else run('UPDATE users SET typing_until = 0 WHERE id = ?', [$user['id']]);
    // Newest 50 messages after the last one the client has
    $rows = run('SELECT id, username, body, created_at FROM messages WHERE room_id = ? AND id > ? ORDER BY id DESC LIMIT 50',
        [$room, $after])->fetchAll();
    $users = run('SELECT username, typing_until > ? AS typing FROM users WHERE room_id = ? ORDER BY username',
        [time(), $room])->fetchAll();
    reply(['ok' => true, 'messages' => array_reverse($rows), 'users' => $users]);
}
fail('Unknown action.', 400);
