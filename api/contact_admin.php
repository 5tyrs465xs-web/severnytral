<?php

declare(strict_types=1);

require_once __DIR__ . '/auth_lib.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $pdo = db();

    if ($method === 'GET') {
        require_admin();
        $stmt = $pdo->query(
            'SELECT id, name, phone_or_email, subject, message, created_at
             FROM contact_messages ORDER BY created_at DESC'
        );
        $rows = $stmt->fetchAll();
        $out = array_map(static function (array $row): array {
            return [
                'id' => $row['id'],
                'name' => $row['name'],
                'phoneOrEmail' => $row['phone_or_email'],
                'subject' => $row['subject'],
                'message' => $row['message'],
                'createdAt' => $row['created_at'],
            ];
        }, $rows);
        json_out(['messages' => $out]);
    }

    if ($method !== 'POST') {
        json_out(['error' => 'Метод не поддерживается'], 405);
    }

    require_admin();
    $in = read_json_body();
    $action = (string) ($in['action'] ?? '');

    if ($action === 'delete') {
        $id = trim((string) ($in['id'] ?? ''));
        if ($id === '') {
            json_out(['error' => 'Не указан id.'], 400);
        }
        $stmt = $pdo->prepare('DELETE FROM contact_messages WHERE id = ?');
        $stmt->execute([$id]);
        if ($stmt->rowCount() === 0) {
            json_out(['error' => 'Сообщение не найдено.'], 404);
        }
        json_out(['ok' => true]);
    }

    json_out(['error' => 'Неизвестное действие.'], 400);
} catch (Throwable $e) {
    json_out(['error' => $e->getMessage()], 500);
}
