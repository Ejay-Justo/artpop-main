CREATE DATABASE IF NOT EXISTS artpop
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE artpop;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  handle VARCHAR(50) NOT NULL,
  email VARCHAR(254) NOT NULL,
  first_name VARCHAR(100) NOT NULL DEFAULT '',
  last_name VARCHAR(100) NOT NULL DEFAULT '',
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('customer', 'seller', 'admin') NOT NULL DEFAULT 'customer',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_handle (handle),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS admin_accounts (
  user_id BIGINT UNSIGNED NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_admin_accounts_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS seller_profiles (
  user_id BIGINT UNSIGNED NOT NULL,
  shop_name VARCHAR(150) NOT NULL,
  description TEXT NOT NULL,
  profile_image VARCHAR(500) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_seller_profiles_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS categories (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  slug VARCHAR(90) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_name (name),
  UNIQUE KEY uq_categories_slug (slug)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS artworks (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  seller_id BIGINT UNSIGNED DEFAULT NULL,
  category_id BIGINT UNSIGNED DEFAULT NULL,
  title VARCHAR(180) NOT NULL,
  slug VARCHAR(200) NOT NULL,
  artist_name VARCHAR(150) NOT NULL,
  description TEXT NOT NULL,
  price DECIMAL(12, 2) NOT NULL,
  image_path VARCHAR(500) NOT NULL,
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  is_for_sale TINYINT(1) NOT NULL DEFAULT 1,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_artworks_slug (slug),
  KEY idx_artworks_active_category (is_active, category_id),
  CONSTRAINT fk_artworks_seller
    FOREIGN KEY (seller_id) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT fk_artworks_category
    FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE SET NULL,
  CONSTRAINT chk_artworks_price CHECK (price >= 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS carts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  session_key CHAR(64) NOT NULL,
  user_id BIGINT UNSIGNED DEFAULT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_carts_session (session_key),
  KEY idx_carts_user (user_id),
  CONSTRAINT fk_carts_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS cart_items (
  cart_id BIGINT UNSIGNED NOT NULL,
  artwork_id BIGINT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (cart_id, artwork_id),
  CONSTRAINT fk_cart_items_cart
    FOREIGN KEY (cart_id) REFERENCES carts (id) ON DELETE CASCADE,
  CONSTRAINT fk_cart_items_artwork
    FOREIGN KEY (artwork_id) REFERENCES artworks (id) ON DELETE CASCADE,
  CONSTRAINT chk_cart_items_quantity CHECK (quantity > 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS orders (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_number CHAR(32) NOT NULL,
  user_id BIGINT UNSIGNED DEFAULT NULL,
  email VARCHAR(254) NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  street_address VARCHAR(255) NOT NULL,
  apartment VARCHAR(150) NOT NULL DEFAULT '',
  city VARCHAR(120) NOT NULL,
  postal_code VARCHAR(24) NOT NULL,
  region VARCHAR(150) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  payment_method ENUM('cash_on_delivery') NOT NULL DEFAULT 'cash_on_delivery',
  status ENUM('pending', 'confirmed', 'shipped', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
  coupon_code VARCHAR(40) DEFAULT NULL,
  subtotal DECIMAL(12, 2) NOT NULL,
  discount DECIMAL(12, 2) NOT NULL DEFAULT 0,
  shipping DECIMAL(12, 2) NOT NULL DEFAULT 0,
  tax DECIMAL(12, 2) NOT NULL DEFAULT 0,
  total DECIMAL(12, 2) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_orders_number (order_number),
  KEY idx_orders_user_created (user_id, created_at),
  CONSTRAINT fk_orders_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS order_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id BIGINT UNSIGNED NOT NULL,
  artwork_id BIGINT UNSIGNED DEFAULT NULL,
  title VARCHAR(180) NOT NULL,
  artist_name VARCHAR(150) NOT NULL,
  image_path VARCHAR(500) NOT NULL,
  unit_price DECIMAL(12, 2) NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  KEY idx_order_items_order (order_id),
  CONSTRAINT fk_order_items_order
    FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
  CONSTRAINT fk_order_items_artwork
    FOREIGN KEY (artwork_id) REFERENCES artworks (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inquiries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  seller_id BIGINT UNSIGNED DEFAULT NULL,
  recipient_name VARCHAR(150) NOT NULL DEFAULT 'Artpop',
  email VARCHAR(254) NOT NULL,
  message TEXT NOT NULL,
  status ENUM('new', 'in_progress', 'closed') NOT NULL DEFAULT 'new',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_inquiries_seller_status (seller_id, status),
  CONSTRAINT fk_inquiries_seller
    FOREIGN KEY (seller_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS coupons (
  code VARCHAR(40) NOT NULL,
  discount_percent DECIMAL(5, 2) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (code),
  CONSTRAINT chk_coupons_discount CHECK (discount_percent > 0 AND discount_percent <= 100)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS store_settings (
  setting_key VARCHAR(60) NOT NULL,
  setting_value DECIMAL(12, 4) NOT NULL,
  PRIMARY KEY (setting_key)
) ENGINE=InnoDB;

INSERT IGNORE INTO categories (name, slug) VALUES
  ('Botanical', 'botanical'),
  ('Coastal', 'coastal'),
  ('Landscape', 'landscape'),
  ('Portrait', 'portrait'),
  ('Abstract', 'abstract'),
  ('Still Life', 'still-life'),
  ('Wildlife', 'wildlife');

INSERT IGNORE INTO coupons (code, discount_percent) VALUES
  ('ARTPOP10', 10.00),
  ('ARTPOP20', 20.00);

INSERT IGNORE INTO store_settings (setting_key, setting_value) VALUES
  ('shipping_fee', 1592.75),
  ('tax_percent', 8.875);

INSERT IGNORE INTO artworks
  (category_id, title, slug, artist_name, description, price, image_path, is_featured)
SELECT c.id, seed.title, seed.slug, 'Kurt Palmiano', seed.description,
       seed.price, seed.image_path, seed.is_featured
FROM (
  SELECT 'Ember Nocturne' AS title, 'ember-nocturne' AS slug, 'Abstract' AS category_name,
    'A fiery abstract painting filled with dark tones and glowing red-orange textures.' AS description,
    28669.50 AS price,
    '../images/images-marketplace-20261127T013554Z-1-001/images-marketplace/img1.jpg' AS image_path,
    1 AS is_featured
  UNION ALL SELECT 'Sage Horizon', 'sage-horizon', 'Landscape',
    'A peaceful landscape of rolling green hills under a soft, cloudy sky.', 20387.20,
    '../images/images-marketplace-20261127T013554Z-1-001/images-marketplace/img2.jpg', 1
  UNION ALL SELECT 'Midnight Muse', 'midnight-muse', 'Portrait',
    'A portrait surrounded by deep blue and golden tones, creating a mysterious mood.', 36951.80,
    '../images/images-marketplace-20261127T013554Z-1-001/images-marketplace/img5.jpg', 1
  UNION ALL SELECT 'Terracotta Fragment', 'terracotta-fragment', 'Abstract',
    'An abstract composition of geometric shapes in warm earthy colors.', 26121.10,
    '../images/images-marketplace-20261127T013554Z-1-001/images-marketplace/img4.jpg', 0
  UNION ALL SELECT 'Grey Tides', 'grey-tides', 'Coastal',
    'A moody seascape showing rough waves beneath a dark, cloudy sky.', 18475.90,
    '../images/images-marketplace-20261127T013554Z-1-001/images-marketplace/img3.jpg', 0
  UNION ALL SELECT 'Coral Bloom', 'coral-bloom', 'Botanical',
    'A colorful floral painting featuring pink and coral flowers with soft brushstrokes.', 27395.30,
    '../images/images-marketplace-20261127T013554Z-1-001/images-marketplace/img6.jpg', 0
  UNION ALL SELECT 'Urban Pulse', 'urban-pulse', 'Landscape',
    'A vibrant cityscape filled with glowing lights, buildings, and reflections.', 14016.20,
    '../images/images-marketplace-20261127T013554Z-1-001/images-marketplace/img7.jpg', 0
  UNION ALL SELECT 'Forest Place', 'forest-place', 'Wildlife',
    'A lush forest scene with tall trees, rich greenery, and a peaceful atmosphere.', 37588.90,
    '../images/images-marketplace-20261127T013554Z-1-001/images-marketplace/img8.jpg', 0
  UNION ALL SELECT 'Cosmic Drift', 'cosmic-drift', 'Abstract',
    'An abstract painting of flowing purple shapes with golden lines and accents.', 16564.60,
    '../images/images-marketplace-20261127T013554Z-1-001/images-marketplace/img9.jpg', 1
  UNION ALL SELECT 'Vintage Still Life', 'vintage-still-life', 'Still Life',
    'A classic still-life painting featuring a pottery vase and pears on a wooden table.', 20387.20,
    '../images/images-marketplace-20261127T013554Z-1-001/images-marketplace/img10.jpg', 0
) AS seed
JOIN categories c ON c.name = seed.category_name
WHERE NOT EXISTS (
  SELECT 1 FROM artworks existing WHERE existing.slug = seed.slug
);

INSERT IGNORE INTO artworks
  (category_id, title, slug, artist_name, description, price, image_path, is_for_sale)
SELECT c.id, seed.title, seed.slug, 'Kim Mingyu', seed.description,
       0, seed.image_path, 0
FROM (
  SELECT 'Willow Tree' AS title, 'gallery-willow-tree' AS slug, 'Botanical' AS category_name,
    'A quiet study of a willow tree and the changing light around it.' AS description,
    '../images/Images Gallery-20261127T013541Z-1-001/Images Gallery/Willow Tree.png' AS image_path
  UNION ALL SELECT 'Boracay Dusk', 'gallery-boracay-dusk', 'Coastal',
    'A warm coastal view as the last light settles over Boracay.',
    '../images/Images Gallery-20261127T013541Z-1-001/Images Gallery/Boracay Dusk.png'
  UNION ALL SELECT 'The Lighthouse', 'gallery-the-lighthouse', 'Coastal',
    'A lighthouse stands against the shifting colors of the coast.',
    '../images/Images Gallery-20261127T013541Z-1-001/Images Gallery/The Lighthouse.png'
  UNION ALL SELECT 'The Rest House', 'gallery-the-rest-house', 'Landscape',
    'A small house rests in a peaceful green landscape.',
    '../images/Images Gallery-20261127T013541Z-1-001/Images Gallery/The Rest House.png'
  UNION ALL SELECT 'River Memory', 'gallery-river-memory', 'Landscape',
    'A reflective landscape inspired by the quiet movement of a river.',
    '../images/Images Gallery-20261127T013541Z-1-001/Images Gallery/River Memory.png'
  UNION ALL SELECT 'Jennie Kim', 'gallery-jennie-kim', 'Portrait',
    'A contemporary portrait study exploring color and expression.',
    '../images/Images Gallery-20261127T013541Z-1-001/Images Gallery/Jennie Kim.png'
  UNION ALL SELECT 'Mingyu', 'gallery-mingyu', 'Portrait',
    'A character portrait rendered with a soft, considered palette.',
    '../images/Images Gallery-20261127T013541Z-1-001/Images Gallery/Mingyu.png'
  UNION ALL SELECT 'Hidden Path', 'gallery-hidden-path', 'Portrait',
    'A winding path disappears into a secluded landscape.',
    '../images/Images Gallery-20261127T013541Z-1-001/Images Gallery/Hidden Path.png'
  UNION ALL SELECT 'Taylor Swift', 'gallery-taylor-swift', 'Portrait',
    'A stylized portrait study focused on form and light.',
    '../images/Images Gallery-20261127T013541Z-1-001/Images Gallery/Taylor.png'
  UNION ALL SELECT 'Still Life', 'gallery-still-life', 'Still Life',
    'A composed still life exploring everyday forms and textures.',
    '../images/Images Gallery-20261127T013541Z-1-001/Images Gallery/Still Life.png'
  UNION ALL SELECT 'Mockingbird Noon', 'gallery-mockingbird-noon', 'Wildlife',
    'A bright wildlife study captured in the warmth of midday.',
    '../images/Images Gallery-20261127T013541Z-1-001/Images Gallery/Mockingbird Noon.png'
  UNION ALL SELECT 'Sunday Hush', 'gallery-sunday-hush', 'Botanical',
    'A gentle botanical scene with a calm, unhurried mood.',
    '../images/Images Gallery-20261127T013541Z-1-001/Images Gallery/Sunday Hush.png'
  UNION ALL SELECT 'Soft Pastel', 'gallery-soft-pastel', 'Abstract',
    'A soft-toned color study built from delicate layered forms.',
    '../images/Images Gallery-20261127T013541Z-1-001/Images Gallery/Soft Pastel.png'
) AS seed
JOIN categories c ON c.name = seed.category_name
WHERE NOT EXISTS (
  SELECT 1 FROM artworks existing WHERE existing.slug = seed.slug
);
