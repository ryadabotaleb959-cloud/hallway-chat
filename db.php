<?php
// Database connection; creates the tables on first run.
function db() {
    static $pdo = null;
    if ($pdo) return $pdo;
    $pdo = new PDO('sqlite:' . __DIR__ . '/data/chat.sqlite');
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->exec('PRAGMA busy_timeout = 3000');
    $pdo->exec(file_get_contents(__DIR__ . '/schema.sql'));
    return $pdo;
}
// Run a prepared statement (protects against SQL injection).
function run($sql, $args = []) {
    $st = db()->prepare($sql);
    $st->execute($args);
    return $st;
}
