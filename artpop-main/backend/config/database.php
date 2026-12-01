<?php

function database()
{
    static $connection = null;

    if ($connection instanceof PDO) {
        return $connection;
    }

    $localConfigPath = __DIR__ . '/database.local.php';
    $localConfig = is_file($localConfigPath) ? require $localConfigPath : array();
    if (!is_array($localConfig)) {
        throw new RuntimeException('The local database configuration must return an array.');
    }

    $setting = function ($environmentKey, $localKey, $default) use ($localConfig) {
        $environmentValue = getenv($environmentKey);
        if ($environmentValue !== false && $environmentValue !== '') {
            return $environmentValue;
        }

        return isset($localConfig[$localKey]) ? (string) $localConfig[$localKey] : $default;
    };

    $host = $setting('ARTPOP_DB_HOST', 'host', '127.0.0.1');
    $port = $setting('ARTPOP_DB_PORT', 'port', '3306');
    $name = $setting('ARTPOP_DB_NAME', 'name', 'artpop');
    $user = $setting('ARTPOP_DB_USER', 'user', 'root');
    $password = $setting('ARTPOP_DB_PASSWORD', 'password', '');

    $dsn = 'mysql:host=' . $host . ';port=' . $port . ';dbname=' . $name . ';charset=utf8mb4';
    $connection = new PDO($dsn, $user, $password, array(
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ));

    return $connection;
}
