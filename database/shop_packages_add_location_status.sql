ALTER TABLE shop_packages
    ADD COLUMN location VARCHAR(255) NULL AFTER transport_description,
    ADD COLUMN status VARCHAR(30) NOT NULL DEFAULT 'available' AFTER location,
    ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1 AFTER status;
