<?php
// Rooms list with online counts, as XML for the lobby.
require __DIR__ . '/db.php';
header('Content-Type: application/xml; charset=utf-8');
$xml = new SimpleXMLElement('<rooms/>');
$sql = 'SELECT r.*, COUNT(u.id) AS online FROM rooms r
        LEFT JOIN users u ON u.room_id = r.id AND u.last_seen >= ? GROUP BY r.id';
foreach (run($sql, [time() - 30]) as $r) {
    $node = $xml->addChild('room');
    foreach (['id', 'name', 'description', 'online'] as $k) $node->addAttribute($k, $r[$k]);
}
echo $xml->asXML();
