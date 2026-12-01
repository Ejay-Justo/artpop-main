# Artpop

## Database-backed local setup

The site uses one MySQL 8+ or recent MariaDB database for accounts and administrator access, seller profiles, artwork and categories, carts, orders, coupons, store settings, and artist inquiries.

1. Install PHP with the `pdo_mysql` and `fileinfo` extensions, and start MySQL or MariaDB.
2. From the project root, import the schema and sample artwork:

   ```powershell
   Get-Content .\database\schema.sql | mysql --user=root --password
   ```

3. Configure the database environment variables in the same PowerShell window:

   ```powershell
   $env:ARTPOP_DB_HOST = "127.0.0.1"
   $env:ARTPOP_DB_PORT = "3306"
   $env:ARTPOP_DB_NAME = "artpop"
   $env:ARTPOP_DB_USER = "root"
   $env:ARTPOP_DB_PASSWORD = "your-local-password"
   ```

   `backend\config\.env.example` lists the supported settings. PHP reads these from the process environment; it does not load `.env` files.
   For a local XAMPP setup, you can instead create `backend\config\database.local.php` returning an array with `host`, `port`, `name`, `user`, and `password` keys. This local file is git-ignored; do not commit database credentials.

4. Create the initial admin account. Set `ARTPOP_ADMIN_PASSWORD` in the same PowerShell window to the provided initial password, then run:

   ```powershell
   $env:ARTPOP_ADMIN_PASSWORD = "enter the provided initial password"
   php .\backend\admin\create-admin.php
   Remove-Item Env:ARTPOP_ADMIN_PASSWORD
   ```

   The setup script stores only a PHP password hash. The admin then signs in through `frontend\pages\login.html` and is sent to the protected dashboard.

5. Start PHP's development server from the project root:

   ```powershell
   php -S 127.0.0.1:8000
   ```

6. Open `http://127.0.0.1:8000/frontend/pages/ArtpopHomepage.html`.

The marketplace and home page read their artwork from MySQL. Personal/business registration, login, cart updates, checkout, coupons, and artist inquiries use the PHP API in `backend\request-processing\api.php`. Orders use cash on delivery; no online payment provider is configured.

Seller profile images are restricted to JPEG, PNG, or WebP files up to 2 MB. Uploaded files are stored under `frontend\uploads` and excluded from version control.

The `schema.sql` file is the initial schema and seed script. Back up the database before re-importing it into a database with existing data.
