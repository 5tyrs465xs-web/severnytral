<?php

declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/auth_lib.php';

function row_to_order(array $row): array
{
    return [
        'id' => $row['id'],
        'customerName' => $row['customer_name'],
        'phoneOrEmail' => $row['phone_or_email'],
        'speciesId' => $row['species_id'],
        'quantityTons' => (float) $row['quantity_tons'],
        'deliveryDate' => $row['delivery_date'],
        'notes' => $row['notes'] ?? '',
        'status' => $row['status'],
        'createdAt' => $row['created_at'],
    ];
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $pdo = db();

    if ($method === 'GET') {
        $stmt = $pdo->query(
            'SELECT id, customer_name, phone_or_email, species_id, quantity_tons, delivery_date, notes, status, created_at
             FROM orders ORDER BY delivery_date ASC, created_at ASC'
        );
        $rows = $stmt->fetchAll();
        $out = array_map('row_to_order', $rows);
        json_out($out);
    }

    if ($method !== 'POST') {
        json_out(['error' => 'Метод не поддерживается'], 405);
    }

    $in = read_json_body();
    $action = (string) ($in['action'] ?? '');

    if ($action === 'create') {
        $id = trim((string) ($in['id'] ?? ''));
        if ($id === '') {
            $id = 'order_' . time() . '_' . bin2hex(random_bytes(4));
        }
        $customerName = trim((string) ($in['customerName'] ?? ''));
        $phoneOrEmail = trim((string) ($in['phoneOrEmail'] ?? ''));
        $speciesId = trim((string) ($in['speciesId'] ?? ''));
        $quantityTons = (float) ($in['quantityTons'] ?? 0);
        $deliveryDate = trim((string) ($in['deliveryDate'] ?? ''));
        $notes = trim((string) ($in['notes'] ?? ''));
        $status = trim((string) ($in['status'] ?? 'new'));
        $createdAt = trim((string) ($in['createdAt'] ?? ''));
        if ($createdAt === '') {
            $createdAt = (new DateTimeImmutable('now'))->format(DateTimeInterface::ATOM);
        }

        if ($customerName === '' || $phoneOrEmail === '' || $speciesId === '') {
            json_out(['error' => 'Заполните клиента, контакты и вид морепродукта.'], 400);
        }
        if (!is_finite($quantityTons) || $quantityTons <= 0) {
            json_out(['error' => 'Укажите количество (тонн) больше нуля.'], 400);
        }
        if ($deliveryDate === '') {
            json_out(['error' => 'Укажите дату доставки.'], 400);
        }
        if (!in_array($status, ['new', 'in_progress', 'done'], true)) {
            $status = 'new';
        }

        $stmt = $pdo->prepare(
            'INSERT INTO orders (id, customer_name, phone_or_email, species_id, quantity_tons, delivery_date, notes, status, created_at)
             VALUES (:id, :cn, :pe, :sid, :qt, :dd, :notes, :st, :ca)'
        );
        $stmt->execute([
            'id' => $id,
            'cn' => $customerName,
            'pe' => $phoneOrEmail,
            'sid' => $speciesId,
            'qt' => $quantityTons,
            'dd' => $deliveryDate,
            'notes' => $notes,
            'st' => $status,
            'ca' => $createdAt,
        ]);

        $sel = $pdo->prepare('SELECT * FROM orders WHERE id = ?');
        $sel->execute([$id]);
        $row = $sel->fetch();
        json_out(row_to_order($row), 201);
    }

    if ($action === 'updateStatus') {
        require_admin();
        $id = trim((string) ($in['id'] ?? ''));
        $status = trim((string) ($in['status'] ?? ''));
        if ($id === '' || !in_array($status, ['new', 'in_progress', 'done'], true)) {
            json_out(['error' => 'Недопустимые id или статус.'], 400);
        }
        $stmt = $pdo->prepare('UPDATE orders SET status = :st WHERE id = :id');
        $stmt->execute(['st' => $status, 'id' => $id]);
        if ($stmt->rowCount() === 0) {
            json_out(['error' => 'Заказ не найден.'], 404);
        }
        $sel = $pdo->prepare('SELECT * FROM orders WHERE id = ?');
        $sel->execute([$id]);
        json_out(row_to_order($sel->fetch()));
    }

    if ($action === 'delete') {
        require_admin();
        $id = trim((string) ($in['id'] ?? ''));
        if ($id === '') {
            json_out(['error' => 'Не указан id.'], 400);
        }
        $stmt = $pdo->prepare('DELETE FROM orders WHERE id = ?');
        $stmt->execute([$id]);
        if ($stmt->rowCount() === 0) {
            json_out(['error' => 'Заказ не найден.'], 404);
        }
        http_response_code(204);
        exit;
    }

    if ($action === 'deleteAll') {
        require_admin();
        $pdo->exec('DELETE FROM orders');
        http_response_code(204);
        exit;
    }

    json_out(['error' => 'Неизвестное действие.'], 400);
} catch (Throwable $e) {
    json_out(['error' => $e->getMessage()], 500);
}
