-- Импорт в phpMyAdmin (MAMP): вкладка SQL или Импорт этого файла.
-- После создания БД подключение из api/config.php должно совпадать с именем БД.

CREATE DATABASE IF NOT EXISTS severny_tral
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE severny_tral;

CREATE TABLE IF NOT EXISTS orders (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  customer_name VARCHAR(255) NOT NULL,
  phone_or_email VARCHAR(255) NOT NULL,
  species_id VARCHAR(32) NOT NULL,
  quantity_tons DECIMAL(12, 3) NOT NULL,
  delivery_date VARCHAR(16) NOT NULL,
  notes TEXT,
  status VARCHAR(32) NOT NULL DEFAULT 'new',
  created_at VARCHAR(40) NOT NULL,
  KEY idx_orders_delivery (delivery_date),
  KEY idx_orders_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS catch_plans (
  ym VARCHAR(7) NOT NULL PRIMARY KEY,
  mussels DECIMAL(12, 3) NOT NULL DEFAULT 0,
  squid DECIMAL(12, 3) NOT NULL DEFAULT 0,
  shrimp DECIMAL(12, 3) NOT NULL DEFAULT 0,
  fish DECIMAL(12, 3) NOT NULL DEFAULT 0,
  updated_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS contact_messages (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  phone_or_email VARCHAR(255) NOT NULL,
  subject VARCHAR(500) NOT NULL,
  message TEXT NOT NULL,
  created_at VARCHAR(40) NOT NULL,
  KEY idx_contact_created (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(16) NOT NULL DEFAULT 'user',
  created_at VARCHAR(40) NOT NULL,
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
