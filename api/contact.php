<?php

declare(strict_types=1);

require_once __DIR__ . '/db.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    json_out(['error' => 'Только POST'], 405);
}

try {
    $in = read_json_body();
    $name = trim((string) ($in['name'] ?? ''));
    $phoneOrEmail = trim((string) ($in['phoneOrEmail'] ?? ''));
    $subject = trim((string) ($in['subject'] ?? ''));
    $message = trim((string) ($in['message'] ?? ''));

    if ($name === '' || $phoneOrEmail === '' || $subject === '' || $message === '') {
        json_out(['error' => 'Заполните все поля формы.'], 400);
    }

    $id = 'msg_' . time() . '_' . bin2hex(random_bytes(4));
    $createdAt = (new DateTimeImmutable('now'))->format(DateTimeInterface::ATOM);

    $pdo = db();
    $stmt = $pdo->prepare(
        'INSERT INTO contact_messages (id, name, phone_or_email, subject, message, created_at)
         VALUES (:id, :n, :pe, :subj, :msg, :ca)'
    );
    $stmt->execute([
        'id' => $id,
        'n' => $name,
        'pe' => $phoneOrEmail,
        'subj' => $subject,
        'msg' => $message,
        'ca' => $createdAt,
    ]);

    json_out(['ok' => true, 'id' => $id], 201);
} catch (Throwable $e) {
    json_out(['error' => $e->getMessage()], 500);
}
