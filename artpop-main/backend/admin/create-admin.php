<?php

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once dirname(__DIR__) . '/config/database.php';

$email = 'adminEjay@artpop.com';
$password = getenv('ARTPOP_ADMIN_PASSWORD');

if ($password === false || strlen($password) < 8) {
    fwrite(STDERR, "Set ARTPOP_ADMIN_PASSWORD to the initial admin password (at least 8 characters) before running this script.\n");
    exit(1);
}

try {
    $pdo = database();
    $pdo->beginTransaction();

    $find = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
    $find->execute(array(':email' => $email));
    $userId = $find->fetchColumn();
    $passwordHash = password_hash($password, PASSWORD_DEFAULT);

    if ($userId === false) {
        $insert = $pdo->prepare(
            'INSERT INTO users (handle, email, first_name, password_hash, role)
             VALUES (:handle, :email, :first_name, :password_hash, :role)'
        );
        $insert->execute(array(
            ':handle' => 'admin-ejay',
            ':email' => $email,
            ':first_name' => 'Ejay',
            ':password_hash' => $passwordHash,
            ':role' => 'admin',
        ));
        $userId = $pdo->lastInsertId();
    } else {
        $update = $pdo->prepare(
            'UPDATE users SET password_hash = :password_hash, role = :role WHERE id = :id'
        );
        $update->execute(array(
            ':password_hash' => $passwordHash,
            ':role' => 'admin',
            ':id' => $userId,
        ));
    }

    $grant = $pdo->prepare(
        'INSERT INTO admin_accounts (user_id, display_name)
         VALUES (:user_id, :display_name)
         ON DUPLICATE KEY UPDATE display_name = VALUES(display_name)'
    );
    $grant->execute(array(
        ':user_id' => $userId,
        ':display_name' => 'Ejay',
    ));

    $pdo->commit();
    fwrite(STDOUT, "Admin account is ready for {$email}. Sign in through the regular login page.\n");
} catch (Throwable $exception) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    fwrite(STDERR, "Could not create the admin account: " . $exception->getMessage() . "\n");
    exit(1);
}
