<?php

declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/auth_lib.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $pdo = db();

    if ($method === 'GET') {
        $ym = trim((string) ($_GET['ym'] ?? ''));
        if (!preg_match('/^\d{4}-\d{2}$/', $ym)) {
            json_out(['error' => 'Нужен параметр ym в формате YYYY-MM.'], 400);
        }
        $stmt = $pdo->prepare('SELECT * FROM catch_plans WHERE ym = ?');
        $stmt->execute([$ym]);
        $row = $stmt->fetch();
        if (!$row) {
            json_out([
                'ym' => $ym,
                'mussels' => 0.0,
                'squid' => 0.0,
                'shrimp' => 0.0,
                'fish' => 0.0,
                'updatedAt' => null,
            ]);
        }
        json_out([
            'ym' => $row['ym'],
            'mussels' => (float) $row['mussels'],
            'squid' => (float) $row['squid'],
            'shrimp' => (float) $row['shrimp'],
            'fish' => (float) $row['fish'],
            'updatedAt' => $row['updated_at'],
        ]);
    }

    if ($method !== 'POST') {
        json_out(['error' => 'Метод не поддерживается'], 405);
    }

    require_admin();

    $in = read_json_body();
    $ym = trim((string) ($in['ym'] ?? ''));
    if (!preg_match('/^\d{4}-\d{2}$/', $ym)) {
        json_out(['error' => 'Нужно поле ym в формате YYYY-MM.'], 400);
    }
    $mussels = (float) ($in['mussels'] ?? 0);
    $squid = (float) ($in['squid'] ?? 0);
    $shrimp = (float) ($in['shrimp'] ?? 0);
    $fish = (float) ($in['fish'] ?? 0);
    $updatedAt = (new DateTimeImmutable('now'))->format(DateTimeInterface::ATOM);

    $stmt = $pdo->prepare(
        'INSERT INTO catch_plans (ym, mussels, squid, shrimp, fish, updated_at)
         VALUES (:ym, :mu, :sq, :sh, :fi, :ua)
         ON DUPLICATE KEY UPDATE
           mussels = VALUES(mussels),
           squid = VALUES(squid),
           shrimp = VALUES(shrimp),
           fish = VALUES(fish),
           updated_at = VALUES(updated_at)'
    );
    $stmt->execute([
        'ym' => $ym,
        'mu' => $mussels,
        'sq' => $squid,
        'sh' => $shrimp,
        'fi' => $fish,
        'ua' => $updatedAt,
    ]);

    json_out([
        'ym' => $ym,
        'mussels' => $mussels,
        'squid' => $squid,
        'shrimp' => $shrimp,
        'fish' => $fish,
        'updatedAt' => $updatedAt,
    ]);
} catch (Throwable $e) {
    json_out(['error' => $e->getMessage()], 500);
}
