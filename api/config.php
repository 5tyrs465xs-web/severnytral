<?php
/**
 * Подключение к MySQL в MAMP.
 * Если не подключается: в MAMP → WebStart → порты — проверьте порт MySQL (часто 8889).
 * Создайте БД: импорт database/schema.sql через phpMyAdmin (http://localhost:8888/phpMyAdmin/).
 */
define('DB_HOST', '127.0.0.1');
define('DB_PORT', '8889');
define('DB_NAME', 'severny_tral');
define('DB_USER', 'root');
define('DB_PASS', 'root');
define('DB_CHARSET', 'utf8mb4');
