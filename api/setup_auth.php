<?php

/**
 * Однократная инициализация: таблица users и учётная запись администратора.
 * Откройте в браузере после импорта схемы: …/severny-tral/api/setup_auth.php
 * Логин по умолчанию: admin@severny-tral.example / admin123 (смените пароль в продакшене).
 */
declare(strict_types=1);

require_once __DIR__ . '/db.php';

header('Content-Type: application/json; charset=utf-8');

try {
    $pdo = db();
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS users (
            id VARCHAR(64) NOT NULL PRIMARY KEY,
            email VARCHAR(255) NOT NULL,
            password_hash VARCHAR(255) NOT NULL,
            role VARCHAR(16) NOT NULL DEFAULT \'user\',
            created_at VARCHAR(40) NOT NULL,
            UNIQUE KEY uq_users_email (email)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

    $n = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'admin'")->fetchColumn();
    if ($n > 0) {
        echo json_encode(['ok' => true, 'message' => 'Администратор уже существует.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $id = 'user_admin_' . bin2hex(random_bytes(4));
    $email = 'admin@severny-tral.example';
    $hash = password_hash('admin123', PASSWORD_DEFAULT);
    $createdAt = (new DateTimeImmutable('now'))->format(DateTimeInterface::ATOM);
    $stmt = $pdo->prepare(
        'INSERT INTO users (id, email, password_hash, role, created_at) VALUES (:id, :em, :ph, :role, :ca)'
    );
    $stmt->execute([
        'id' => $id,
        'em' => $email,
        'ph' => $hash,
        'role' => 'admin',
        'ca' => $createdAt,
    ]);

    echo json_encode([
        'ok' => true,
        'message' => 'Создан администратор.',
        'email' => $email,
        'password' => 'admin123',
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
}
