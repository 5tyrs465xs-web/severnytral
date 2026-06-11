<?php

declare(strict_types=1);

require_once __DIR__ . '/auth_bootstrap.php';
require_once __DIR__ . '/db.php';

/**
 * @return array{id: string, email: string, role: string}|null
 */
function current_user(): ?array
{
    $u = $_SESSION['user'] ?? null;
    if (!is_array($u)) {
        return null;
    }
    $id = (string) ($u['id'] ?? '');
    $email = (string) ($u['email'] ?? '');
    $role = (string) ($u['role'] ?? '');
    if ($id === '' || $email === '') {
        return null;
    }
    return ['id' => $id, 'email' => $email, 'role' => $role];
}

function require_admin(): void
{
    $u = current_user();
    if (!$u || $u['role'] !== 'admin') {
        json_out(['error' => 'Требуется вход администратора.'], 403);
    }
}
