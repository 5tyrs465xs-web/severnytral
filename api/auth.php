<?php

declare(strict_types=1);

require_once __DIR__ . '/auth_lib.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $pdo = db();

    if ($method === 'GET') {
        $u = current_user();
        json_out(['user' => $u]);
    }

    if ($method !== 'POST') {
        json_out(['error' => 'Метод не поддерживается'], 405);
    }

    $in = read_json_body();
    $action = (string) ($in['action'] ?? '');

    if ($action === 'logout') {
        $name = session_name();
        $p = session_get_cookie_params();
        $path = (string) ($p['path'] ?? '');
        if ($path === '') {
            $path = app_base_path();
        }
        $_SESSION = [];
        session_destroy();
        setcookie($name, '', time() - 42000, $path, (string) ($p['domain'] ?? ''), (bool) ($p['secure'] ?? false), (bool) ($p['httponly'] ?? true));
        json_out(['ok' => true, 'user' => null]);
    }

    if ($action === 'login') {
        $email = strtolower(trim((string) ($in['email'] ?? '')));
        $password = (string) ($in['password'] ?? '');
        if ($email === '' || $password === '') {
            json_out(['error' => 'Укажите email и пароль.'], 400);
        }
        $stmt = $pdo->prepare('SELECT id, email, password_hash, role FROM users WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $row = $stmt->fetch();
        if (!$row || !password_verify($password, (string) $row['password_hash'])) {
            json_out(['error' => 'Неверный email или пароль.'], 401);
        }
        $_SESSION['user'] = [
            'id' => (string) $row['id'],
            'email' => (string) $row['email'],
            'role' => (string) $row['role'],
        ];
        json_out(['ok' => true, 'user' => current_user()]);
    }

    if ($action === 'register') {
        $email = strtolower(trim((string) ($in['email'] ?? '')));
        $password = (string) ($in['password'] ?? '');
        if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            json_out(['error' => 'Укажите корректный email.'], 400);
        }
        if (strlen($password) < 6) {
            json_out(['error' => 'Пароль не короче 6 символов.'], 400);
        }
        $id = 'user_' . bin2hex(random_bytes(8));
        $hash = password_hash($password, PASSWORD_DEFAULT);
        $createdAt = (new DateTimeImmutable('now'))->format(DateTimeInterface::ATOM);
        try {
            $stmt = $pdo->prepare(
                'INSERT INTO users (id, email, password_hash, role, created_at) VALUES (:id, :em, :ph, :role, :ca)'
            );
            $stmt->execute([
                'id' => $id,
                'em' => $email,
                'ph' => $hash,
                'role' => 'user',
                'ca' => $createdAt,
            ]);
        } catch (PDOException $e) {
            if ((int) $e->getCode() === 23000) {
                json_out(['error' => 'Пользователь с таким email уже зарегистрирован.'], 409);
            }
            throw $e;
        }
        $_SESSION['user'] = [
            'id' => $id,
            'email' => $email,
            'role' => 'user',
        ];
        json_out(['ok' => true, 'user' => current_user()], 201);
    }

    json_out(['error' => 'Неизвестное действие.'], 400);
} catch (Throwable $e) {
    json_out(['error' => $e->getMessage()], 500);
}
