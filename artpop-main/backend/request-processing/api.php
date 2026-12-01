<?php

ini_set('display_errors', '0');
ini_set('log_errors', '1');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

session_set_cookie_params(array(
    'httponly' => true,
    'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    'samesite' => 'Lax',
));
session_start();

require_once dirname(__DIR__) . '/config/database.php';

$uploadedProfilePath = null;

function respond($status, $data)
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function inputData()
{
    $contentType = isset($_SERVER['CONTENT_TYPE']) ? $_SERVER['CONTENT_TYPE'] : '';
    if (strpos($contentType, 'application/json') !== false) {
        $data = json_decode(file_get_contents('php://input'), true);
        return is_array($data) ? $data : array();
    }

    return $_POST;
}

function requireMethod($method)
{
    if ($_SERVER['REQUEST_METHOD'] !== $method) {
        header('Allow: ' . $method);
        respond(405, array('error' => 'Method not allowed.'));
    }
}

function requireCsrf()
{
    $token = isset($_SERVER['HTTP_X_CSRF_TOKEN']) ? $_SERVER['HTTP_X_CSRF_TOKEN'] : '';
    if (empty($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], $token)) {
        respond(403, array('error' => 'Your session expired. Refresh the page and try again.'));
    }
}

function requiredText($data, $key, $label, $maximum)
{
    $value = isset($data[$key]) ? trim((string) $data[$key]) : '';
    if ($value === '' || strlen($value) > $maximum) {
        respond(422, array('error' => $label . ' is required and must be no more than ' . $maximum . ' characters.'));
    }

    return $value;
}

function currentUser()
{
    return isset($_SESSION['user']) && is_array($_SESSION['user']) ? $_SESSION['user'] : null;
}

function requireUser()
{
    $user = currentUser();
    if (!$user) {
        respond(401, array('error' => 'Please sign in to continue.'));
    }

    return $user;
}

function requireAdmin()
{
    $user = requireUser();
    if (!isset($user['role']) || $user['role'] !== 'admin') {
        respond(403, array('error' => 'Administrator access is required.'));
    }

    $statement = database()->prepare('SELECT user_id FROM admin_accounts WHERE user_id = :user_id LIMIT 1');
    $statement->execute(array(':user_id' => $user['id']));
    if (!$statement->fetch()) {
        respond(403, array('error' => 'Administrator access is required.'));
    }

    return $user;
}

function currentCartId(PDO $pdo)
{
    $sessionKey = hash('sha256', session_id());
    $statement = $pdo->prepare(
        'INSERT INTO carts (session_key, user_id) VALUES (:session_key, :user_id)
         ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id), user_id = COALESCE(VALUES(user_id), user_id)'
    );
    $user = currentUser();
    $statement->execute(array(
        ':session_key' => $sessionKey,
        ':user_id' => $user ? $user['id'] : null,
    ));

    return (int) $pdo->lastInsertId();
}

function settingValue(PDO $pdo, $key)
{
    $statement = $pdo->prepare('SELECT setting_value FROM store_settings WHERE setting_key = :setting_key LIMIT 1');
    $statement->execute(array(':setting_key' => $key));
    $value = $statement->fetchColumn();
    if ($value === false) {
        throw new RuntimeException('Missing store setting: ' . $key);
    }

    return (float) $value;
}

function cartPayload(PDO $pdo, $cartId)
{
    $statement = $pdo->prepare(
        'SELECT a.id, a.title, a.artist_name AS artist, a.description, a.price,
                a.image_path, ci.quantity
         FROM cart_items ci
         JOIN artworks a ON a.id = ci.artwork_id
         WHERE ci.cart_id = :cart_id AND a.is_active = 1
         ORDER BY ci.created_at, a.id'
    );
    $statement->execute(array(':cart_id' => $cartId));
    $items = $statement->fetchAll();
    $subtotal = 0.0;

    foreach ($items as &$item) {
        $item['id'] = (int) $item['id'];
        $item['quantity'] = (int) $item['quantity'];
        $item['price'] = (float) $item['price'];
        $subtotal += $item['price'] * $item['quantity'];
    }
    unset($item);

    return array(
        'items' => $items,
        'subtotal' => round($subtotal, 2),
        'shippingFee' => settingValue($pdo, 'shipping_fee'),
        'taxRate' => settingValue($pdo, 'tax_percent') / 100,
    );
}

$action = isset($_GET['action']) ? (string) $_GET['action'] : '';
$method = $_SERVER['REQUEST_METHOD'];

try {
    if ($action === 'csrf') {
        if (empty($_SESSION['csrf_token'])) {
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        }
        respond(200, array('csrfToken' => $_SESSION['csrf_token']));
    }

    if ($action === 'catalog') {
        requireMethod('GET');
        $pdo = database();
        $statement = $pdo->query(
            'SELECT a.id, a.title, a.artist_name AS artist, a.description, a.price,
                    a.image_path, a.is_featured, c.name AS category
             FROM artworks a
             LEFT JOIN categories c ON c.id = a.category_id
             WHERE a.is_active = 1 AND a.is_for_sale = 1
             ORDER BY a.is_featured DESC, a.id'
        );
        $items = $statement->fetchAll();
        foreach ($items as &$item) {
            $item['id'] = (int) $item['id'];
            $item['price'] = (float) $item['price'];
            $item['is_featured'] = (bool) $item['is_featured'];
        }
        unset($item);
        respond(200, array('items' => $items));
    }

    if ($action === 'gallery') {
        requireMethod('GET');
        $pdo = database();
        $statement = $pdo->query(
            'SELECT a.id, a.title, a.artist_name AS artist, a.description,
                    a.image_path, c.name AS category
             FROM artworks a
             LEFT JOIN categories c ON c.id = a.category_id
             WHERE a.is_active = 1 AND a.is_for_sale = 0
             ORDER BY a.id'
        );
        respond(200, array('items' => $statement->fetchAll()));
    }

    if ($action === 'cart') {
        requireMethod('GET');
        $pdo = database();
        respond(200, cartPayload($pdo, currentCartId($pdo)));
    }

    if ($action === 'auth') {
        requireMethod('GET');
        respond(200, array('user' => currentUser()));
    }

    if ($action === 'orders') {
        requireMethod('GET');
        $user = requireUser();
        $pdo = database();
        $statement = $pdo->prepare(
            'SELECT order_number, status, total, created_at
             FROM orders WHERE user_id = :user_id ORDER BY created_at DESC LIMIT 50'
        );
        $statement->execute(array(':user_id' => $user['id']));
        respond(200, array('items' => $statement->fetchAll()));
    }

    if ($action === 'admin-dashboard') {
        requireMethod('GET');
        $admin = requireAdmin();
        $pdo = database();

        $stats = array(
            'orders' => (int) $pdo->query('SELECT COUNT(*) FROM orders')->fetchColumn(),
            'pendingOrders' => (int) $pdo->query("SELECT COUNT(*) FROM orders WHERE status = 'pending'")->fetchColumn(),
            'users' => (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn(),
            'artworks' => (int) $pdo->query('SELECT COUNT(*) FROM artworks WHERE is_active = 1')->fetchColumn(),
            'inquiries' => (int) $pdo->query("SELECT COUNT(*) FROM inquiries WHERE status = 'new'")->fetchColumn(),
            'revenue' => (float) $pdo->query(
                "SELECT COALESCE(SUM(total), 0) FROM orders WHERE status != 'cancelled'"
            )->fetchColumn(),
        );

        $orders = $pdo->query(
            'SELECT o.order_number, o.email, o.first_name, o.last_name, o.status,
                    o.total, o.created_at,
                    (SELECT COALESCE(SUM(oi.quantity), 0)
                     FROM order_items oi WHERE oi.order_id = o.id) AS item_count
             FROM orders o
             ORDER BY o.created_at DESC
             LIMIT 20'
        )->fetchAll();

        $inquiries = $pdo->query(
            'SELECT id, recipient_name, email, message, status, created_at
             FROM inquiries
             ORDER BY created_at DESC
             LIMIT 20'
        )->fetchAll();

        respond(200, array(
            'admin' => $admin,
            'stats' => $stats,
            'orders' => $orders,
            'inquiries' => $inquiries,
        ));
    }

    requireMethod('POST');
    requireCsrf();
    $data = inputData();
    $pdo = database();

    if ($action === 'register') {
        $handle = requiredText($data, 'handle', 'User ID', 50);
        $email = strtolower(requiredText($data, 'email', 'Email', 254));
        $password = isset($data['password']) ? (string) $data['password'] : '';
        $accountType = isset($data['accountType']) ? $data['accountType'] : 'personal';
        $firstName = '';
        $lastName = '';
        $shopName = '';
        $description = '';

        if (!preg_match('/^[a-zA-Z0-9._-]{3,50}$/', $handle)) {
            respond(422, array('error' => 'User ID must be 3–50 characters using letters, numbers, dots, dashes, or underscores.'));
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            respond(422, array('error' => 'Enter a valid email address.'));
        }
        if ($email === 'adminejay@artpop.com' || strtolower($handle) === 'admin-ejay') {
            respond(409, array('error' => 'This user ID or email is reserved for the administrator account.'));
        }
        if (strlen($password) < 6 || strlen($password) > 200) {
            respond(422, array('error' => 'Password must be between 6 and 200 characters.'));
        }
        if ($accountType === 'personal') {
            $firstName = requiredText($data, 'firstName', 'First name', 100);
            $lastName = requiredText($data, 'lastName', 'Last name', 100);
        } elseif ($accountType !== 'business') {
            respond(422, array('error' => 'Choose a valid account type.'));
        }
        if ($accountType === 'business') {
            $shopName = requiredText($data, 'shopName', 'Shop name', 150);
            $description = requiredText($data, 'description', 'Shop description', 10000);
        }

        $duplicate = $pdo->prepare('SELECT id FROM users WHERE handle = :handle OR email = :email LIMIT 1');
        $duplicate->execute(array(':handle' => $handle, ':email' => $email));
        if ($duplicate->fetch()) {
            respond(409, array('error' => 'That user ID or email address is already registered.'));
        }

        $profileImage = null;
        if ($accountType === 'business' && isset($_FILES['profileImage']) && $_FILES['profileImage']['error'] !== UPLOAD_ERR_NO_FILE) {
            $upload = $_FILES['profileImage'];
            if ($upload['error'] !== UPLOAD_ERR_OK || $upload['size'] > 2097152) {
                respond(422, array('error' => 'Profile images must be no larger than 2 MB.'));
            }
            $finfo = new finfo(FILEINFO_MIME_TYPE);
            $mimeType = $finfo->file($upload['tmp_name']);
            $extensions = array(
                'image/jpeg' => 'jpg',
                'image/png' => 'png',
                'image/webp' => 'webp',
            );
            if (!isset($extensions[$mimeType])) {
                respond(422, array('error' => 'Upload a JPEG, PNG, or WebP profile image.'));
            }
            $uploadDirectory = dirname(__DIR__, 2) . '/frontend/uploads';
            if (!is_dir($uploadDirectory) && !mkdir($uploadDirectory, 0755, true)) {
                respond(500, array('error' => 'Profile image storage is unavailable.'));
            }
            $filename = bin2hex(random_bytes(16)) . '.' . $extensions[$mimeType];
            $destination = $uploadDirectory . '/' . $filename;
            if (!move_uploaded_file($upload['tmp_name'], $destination)) {
                respond(500, array('error' => 'The profile image could not be saved.'));
            }
            $uploadedProfilePath = $destination;
            $profileImage = '../uploads/' . $filename;
        }

        $pdo->beginTransaction();
        $role = $accountType === 'business' ? 'seller' : 'customer';
        $insertUser = $pdo->prepare(
            'INSERT INTO users (handle, email, first_name, last_name, password_hash, role)
             VALUES (:handle, :email, :first_name, :last_name, :password_hash, :role)'
        );
        $insertUser->execute(array(
            ':handle' => $handle,
            ':email' => $email,
            ':first_name' => $firstName,
            ':last_name' => $lastName,
            ':password_hash' => password_hash($password, PASSWORD_DEFAULT),
            ':role' => $role,
        ));
        $userId = (int) $pdo->lastInsertId();

        if ($accountType === 'business') {
            $sellerProfile = $pdo->prepare(
                'INSERT INTO seller_profiles (user_id, shop_name, description, profile_image)
                 VALUES (:user_id, :shop_name, :description, :profile_image)'
            );
            $sellerProfile->execute(array(
                ':user_id' => $userId,
                ':shop_name' => $shopName,
                ':description' => $description,
                ':profile_image' => $profileImage,
            ));
        }
        $pdo->commit();
        $uploadedProfilePath = null;

        $oldCartKey = hash('sha256', session_id());
        session_regenerate_id(true);
        $updateCart = $pdo->prepare('UPDATE carts SET session_key = :new_key, user_id = :user_id WHERE session_key = :old_key');
        $updateCart->execute(array(
            ':new_key' => hash('sha256', session_id()),
            ':user_id' => $userId,
            ':old_key' => $oldCartKey,
        ));
        $_SESSION['user'] = array(
            'id' => $userId,
            'handle' => $handle,
            'email' => $email,
            'role' => $role,
            'firstName' => $firstName,
            'lastName' => $lastName,
        );
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        respond(201, array('user' => $_SESSION['user']));
    }

    if ($action === 'login') {
        $email = strtolower(requiredText($data, 'email', 'Email', 254));
        $password = isset($data['password']) ? (string) $data['password'] : '';
        $statement = $pdo->prepare(
            'SELECT id, handle, email, first_name, last_name, password_hash, role
             FROM users WHERE email = :email LIMIT 1'
        );
        $statement->execute(array(':email' => $email));
        $user = $statement->fetch();
        if (!$user || !password_verify($password, $user['password_hash'])) {
            respond(401, array('error' => 'Email or password is incorrect.'));
        }

        $adminQuery = $pdo->prepare('SELECT display_name FROM admin_accounts WHERE user_id = :user_id LIMIT 1');
        $adminQuery->execute(array(':user_id' => $user['id']));
        $adminDisplayName = $adminQuery->fetchColumn();
        $role = $adminDisplayName !== false ? 'admin' : $user['role'];

        $oldCartKey = hash('sha256', session_id());
        session_regenerate_id(true);
        $newCartKey = hash('sha256', session_id());
        $updateCart = $pdo->prepare('UPDATE carts SET session_key = :new_key, user_id = :user_id WHERE session_key = :old_key');
        $updateCart->execute(array(
            ':new_key' => $newCartKey,
            ':user_id' => $user['id'],
            ':old_key' => $oldCartKey,
        ));
        $_SESSION['user'] = array(
            'id' => (int) $user['id'],
            'handle' => $user['handle'],
            'email' => $user['email'],
            'role' => $role,
            'firstName' => $adminDisplayName !== false ? $adminDisplayName : $user['first_name'],
            'lastName' => $user['last_name'],
        );
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        respond(200, array('user' => $_SESSION['user']));
    }

    if ($action === 'logout') {
        $_SESSION = array();
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
        }
        session_destroy();
        respond(200, array('message' => 'Signed out.'));
    }

    if ($action === 'cart-add') {
        requireUser();
        $artworkId = isset($data['artworkId']) ? filter_var($data['artworkId'], FILTER_VALIDATE_INT) : false;
        if (!$artworkId || $artworkId < 1) {
            respond(422, array('error' => 'Choose a valid artwork.'));
        }
        $available = $pdo->prepare('SELECT id FROM artworks WHERE id = :id AND is_active = 1');
        $available->execute(array(':id' => $artworkId));
        if (!$available->fetch()) {
            respond(404, array('error' => 'That artwork is no longer available.'));
        }

        $cartId = currentCartId($pdo);
        $add = $pdo->prepare(
            'INSERT INTO cart_items (cart_id, artwork_id, quantity) VALUES (:cart_id, :artwork_id, 1)
             ON DUPLICATE KEY UPDATE quantity = LEAST(quantity + 1, 10)'
        );
        $add->execute(array(':cart_id' => $cartId, ':artwork_id' => $artworkId));
        respond(200, cartPayload($pdo, $cartId));
    }

    if ($action === 'cart-remove') {
        $artworkId = isset($data['artworkId']) ? filter_var($data['artworkId'], FILTER_VALIDATE_INT) : false;
        if (!$artworkId || $artworkId < 1) {
            respond(422, array('error' => 'Choose a valid artwork to remove.'));
        }
        $cartId = currentCartId($pdo);
        $remove = $pdo->prepare('DELETE FROM cart_items WHERE cart_id = :cart_id AND artwork_id = :artwork_id');
        $remove->execute(array(':cart_id' => $cartId, ':artwork_id' => $artworkId));
        respond(200, cartPayload($pdo, $cartId));
    }

    if ($action === 'cart-clear') {
        $cartId = currentCartId($pdo);
        $clear = $pdo->prepare('DELETE FROM cart_items WHERE cart_id = :cart_id');
        $clear->execute(array(':cart_id' => $cartId));
        respond(200, cartPayload($pdo, $cartId));
    }

    if ($action === 'coupon') {
        $code = strtoupper(trim(isset($data['code']) ? (string) $data['code'] : ''));
        $coupon = $pdo->prepare('SELECT discount_percent FROM coupons WHERE code = :code AND is_active = 1 LIMIT 1');
        $coupon->execute(array(':code' => $code));
        $discountPercent = $coupon->fetchColumn();
        if ($discountPercent === false) {
            respond(422, array('error' => 'That discount code is not valid.'));
        }
        respond(200, array('code' => $code, 'rate' => (float) $discountPercent / 100));
    }

    if ($action === 'checkout') {
        $email = strtolower(requiredText($data, 'email', 'Email', 254));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            respond(422, array('error' => 'Enter a valid email address.'));
        }
        $firstName = requiredText($data, 'firstName', 'First name', 100);
        $lastName = requiredText($data, 'lastName', 'Last name', 100);
        $street = requiredText($data, 'streetAddress', 'Street address', 255);
        $apartment = isset($data['apartment']) ? trim((string) $data['apartment']) : '';
        $city = requiredText($data, 'city', 'City', 120);
        $postalCode = requiredText($data, 'postalCode', 'ZIP code', 24);
        $region = requiredText($data, 'region', 'Region', 150);
        $phone = requiredText($data, 'phone', 'Phone number', 40);
        $couponCode = strtoupper(trim(isset($data['couponCode']) ? (string) $data['couponCode'] : ''));
        $discountRate = 0.0;
        if ($couponCode !== '') {
            $coupon = $pdo->prepare('SELECT discount_percent FROM coupons WHERE code = :code AND is_active = 1 LIMIT 1');
            $coupon->execute(array(':code' => $couponCode));
            $discountPercent = $coupon->fetchColumn();
            if ($discountPercent === false) {
                respond(422, array('error' => 'That discount code is not valid.'));
            }
            $discountRate = (float) $discountPercent / 100;
        }

        $cartId = currentCartId($pdo);
        $pdo->beginTransaction();
        $itemsStatement = $pdo->prepare(
            'SELECT a.id, a.title, a.artist_name, a.image_path, a.price, ci.quantity
             FROM cart_items ci JOIN artworks a ON a.id = ci.artwork_id
             WHERE ci.cart_id = :cart_id AND a.is_active = 1 FOR UPDATE'
        );
        $itemsStatement->execute(array(':cart_id' => $cartId));
        $items = $itemsStatement->fetchAll();
        if (!$items) {
            $pdo->rollBack();
            respond(422, array('error' => 'Your cart is empty.'));
        }

        $subtotal = 0.0;
        foreach ($items as $item) {
            $subtotal += (float) $item['price'] * (int) $item['quantity'];
        }
        $subtotal = round($subtotal, 2);
        $discount = round($subtotal * $discountRate, 2);
        $shipping = settingValue($pdo, 'shipping_fee');
        $tax = round(($subtotal - $discount) * (settingValue($pdo, 'tax_percent') / 100), 2);
        $total = round($subtotal - $discount + $shipping + $tax, 2);
        $user = currentUser();
        $orderNumber = bin2hex(random_bytes(16));

        $insertOrder = $pdo->prepare(
            'INSERT INTO orders
             (order_number, user_id, email, first_name, last_name, street_address, apartment,
              city, postal_code, region, phone, coupon_code, subtotal, discount, shipping, tax, total)
             VALUES
             (:order_number, :user_id, :email, :first_name, :last_name, :street_address, :apartment,
              :city, :postal_code, :region, :phone, :coupon_code, :subtotal, :discount, :shipping, :tax, :total)'
        );
        $insertOrder->execute(array(
            ':order_number' => $orderNumber,
            ':user_id' => $user ? $user['id'] : null,
            ':email' => $email,
            ':first_name' => $firstName,
            ':last_name' => $lastName,
            ':street_address' => $street,
            ':apartment' => $apartment,
            ':city' => $city,
            ':postal_code' => $postalCode,
            ':region' => $region,
            ':phone' => $phone,
            ':coupon_code' => $couponCode !== '' ? $couponCode : null,
            ':subtotal' => $subtotal,
            ':discount' => $discount,
            ':shipping' => $shipping,
            ':tax' => $tax,
            ':total' => $total,
        ));
        $orderId = (int) $pdo->lastInsertId();
        $insertItem = $pdo->prepare(
            'INSERT INTO order_items (order_id, artwork_id, title, artist_name, image_path, unit_price, quantity)
             VALUES (:order_id, :artwork_id, :title, :artist_name, :image_path, :unit_price, :quantity)'
        );
        foreach ($items as $item) {
            $insertItem->execute(array(
                ':order_id' => $orderId,
                ':artwork_id' => $item['id'],
                ':title' => $item['title'],
                ':artist_name' => $item['artist_name'],
                ':image_path' => $item['image_path'],
                ':unit_price' => $item['price'],
                ':quantity' => $item['quantity'],
            ));
        }
        $clearCart = $pdo->prepare('DELETE FROM cart_items WHERE cart_id = :cart_id');
        $clearCart->execute(array(':cart_id' => $cartId));
        $pdo->commit();

        respond(201, array(
            'orderNumber' => $orderNumber,
            'total' => $total,
            'message' => 'Order placed successfully. Payment is due on delivery.',
        ));
    }

    if ($action === 'inquiry') {
        $email = strtolower(requiredText($data, 'email', 'Email', 254));
        $message = requiredText($data, 'message', 'Message', 5000);
        $recipient = isset($data['recipient']) ? trim((string) $data['recipient']) : 'Artpop';
        if ($recipient === '' || strlen($recipient) > 150) {
            respond(422, array('error' => 'The inquiry recipient is invalid.'));
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            respond(422, array('error' => 'Enter a valid email address.'));
        }
        $insert = $pdo->prepare(
            'INSERT INTO inquiries (recipient_name, email, message)
             VALUES (:recipient_name, :email, :message)'
        );
        $insert->execute(array(
            ':recipient_name' => $recipient,
            ':email' => $email,
            ':message' => $message,
        ));
        respond(201, array('message' => 'Your inquiry has been sent.'));
    }

    if ($action === 'admin-order-status') {
        requireAdmin();
        $orderNumber = requiredText($data, 'orderNumber', 'Order number', 32);
        $status = isset($data['status']) ? (string) $data['status'] : '';
        $validStatuses = array('pending', 'confirmed', 'shipped', 'completed', 'cancelled');
        if (!in_array($status, $validStatuses, true)) {
            respond(422, array('error' => 'Choose a valid order status.'));
        }
        $update = $pdo->prepare(
            'UPDATE orders SET status = :status WHERE order_number = :order_number'
        );
        $update->execute(array(':status' => $status, ':order_number' => $orderNumber));
        if ($update->rowCount() === 0) {
            $exists = $pdo->prepare('SELECT id FROM orders WHERE order_number = :order_number');
            $exists->execute(array(':order_number' => $orderNumber));
            if (!$exists->fetch()) {
                respond(404, array('error' => 'Order not found.'));
            }
        }
        respond(200, array('message' => 'Order status updated.'));
    }

    if ($action === 'admin-inquiry-status') {
        requireAdmin();
        $inquiryId = isset($data['inquiryId']) ? filter_var($data['inquiryId'], FILTER_VALIDATE_INT) : false;
        $status = isset($data['status']) ? (string) $data['status'] : '';
        if (!$inquiryId || !in_array($status, array('new', 'in_progress', 'closed'), true)) {
            respond(422, array('error' => 'Choose a valid inquiry and status.'));
        }
        $update = $pdo->prepare('UPDATE inquiries SET status = :status WHERE id = :id');
        $update->execute(array(':status' => $status, ':id' => $inquiryId));
        if (!$update->rowCount()) {
            $exists = $pdo->prepare('SELECT id FROM inquiries WHERE id = :id');
            $exists->execute(array(':id' => $inquiryId));
            if (!$exists->fetch()) {
                respond(404, array('error' => 'Inquiry not found.'));
            }
        }
        respond(200, array('message' => 'Inquiry status updated.'));
    }

    respond(404, array('error' => 'Unknown API action.'));
} catch (Throwable $exception) {
    if ($uploadedProfilePath !== null && is_file($uploadedProfilePath)) {
        unlink($uploadedProfilePath);
    }
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Artpop API error: ' . $exception->getMessage());
    respond(500, array('error' => 'The request could not be completed. Check the server configuration and try again.'));
}
