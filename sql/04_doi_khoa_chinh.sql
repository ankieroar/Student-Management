USE cntn_k26;

-- Dừng backend trong khi chuyển khóa. Mỗi bước có thể chạy lại nếu bị gián đoạn.
DROP PROCEDURE IF EXISTS cntn_doi_khoa_chinh;
DELIMITER $$
CREATE PROCEDURE cntn_doi_khoa_chinh()
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = DATABASE() AND table_name = 'lop' AND column_name = 'id_lop'
    ) THEN
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.statistics
            WHERE table_schema = DATABASE() AND table_name = 'lop' AND index_name = 'uq_lop_ma_lop'
        ) THEN
            ALTER TABLE lop ADD UNIQUE KEY uq_lop_ma_lop (ma_lop);
        END IF;
        ALTER TABLE lop
            DROP PRIMARY KEY,
            ADD COLUMN id_lop INT UNSIGNED AUTO_INCREMENT PRIMARY KEY FIRST;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = DATABASE() AND table_name = 'sinh_vien' AND column_name = 'id_sv'
    ) THEN
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.statistics
            WHERE table_schema = DATABASE() AND table_name = 'sinh_vien' AND index_name = 'uq_sinh_vien_ma_sv'
        ) THEN
            ALTER TABLE sinh_vien ADD UNIQUE KEY uq_sinh_vien_ma_sv (ma_sv);
        END IF;
        ALTER TABLE sinh_vien
            DROP PRIMARY KEY,
            ADD COLUMN id_sv INT UNSIGNED AUTO_INCREMENT PRIMARY KEY FIRST;
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = DATABASE() AND table_name = 'sinh_vien' AND column_name = 'ma_lop'
    ) THEN
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = DATABASE() AND table_name = 'sinh_vien' AND column_name = 'id_lop'
        ) THEN
            ALTER TABLE sinh_vien ADD COLUMN id_lop INT UNSIGNED NULL AFTER ho_ten;
        END IF;
        UPDATE sinh_vien s LEFT JOIN lop l ON l.ma_lop = s.ma_lop SET s.id_lop = l.id_lop;
        IF EXISTS (SELECT 1 FROM sinh_vien WHERE id_lop IS NULL) THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Sinh vien co ma lop khong ton tai.';
        END IF;
        IF EXISTS (
            SELECT 1 FROM information_schema.referential_constraints
            WHERE constraint_schema = DATABASE() AND constraint_name = 'fk_sinh_vien_lop'
        ) THEN
            ALTER TABLE sinh_vien DROP FOREIGN KEY fk_sinh_vien_lop;
        END IF;
        ALTER TABLE sinh_vien DROP COLUMN ma_lop, MODIFY COLUMN id_lop INT UNSIGNED NOT NULL;
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.referential_constraints
        WHERE constraint_schema = DATABASE() AND constraint_name = 'fk_sinh_vien_lop_id'
    ) THEN
        ALTER TABLE sinh_vien ADD CONSTRAINT fk_sinh_vien_lop_id FOREIGN KEY (id_lop) REFERENCES lop (id_lop);
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = DATABASE() AND table_name = 'chuong_trinh' AND column_name = 'ma_lop'
    ) THEN
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = DATABASE() AND table_name = 'chuong_trinh' AND column_name = 'id_lop'
        ) THEN
            ALTER TABLE chuong_trinh ADD COLUMN id_lop INT UNSIGNED NULL FIRST;
        END IF;
        UPDATE chuong_trinh p LEFT JOIN lop l ON l.ma_lop = p.ma_lop SET p.id_lop = l.id_lop;
        IF EXISTS (SELECT 1 FROM chuong_trinh WHERE id_lop IS NULL) THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Chuong trinh co ma lop khong ton tai.';
        END IF;
        IF EXISTS (
            SELECT 1 FROM information_schema.referential_constraints
            WHERE constraint_schema = DATABASE() AND constraint_name = 'fk_chuong_trinh_lop'
        ) THEN
            ALTER TABLE chuong_trinh DROP FOREIGN KEY fk_chuong_trinh_lop;
        END IF;
        ALTER TABLE chuong_trinh
            DROP PRIMARY KEY,
            DROP COLUMN ma_lop,
            MODIFY COLUMN id_lop INT UNSIGNED NOT NULL,
            ADD PRIMARY KEY (id_lop, nam_hoc_bat_dau, hoc_ky, ma_mon);
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.referential_constraints
        WHERE constraint_schema = DATABASE() AND constraint_name = 'fk_chuong_trinh_lop_id'
    ) THEN
        ALTER TABLE chuong_trinh ADD CONSTRAINT fk_chuong_trinh_lop_id FOREIGN KEY (id_lop) REFERENCES lop (id_lop);
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = DATABASE() AND table_name = 'dang_ky' AND column_name = 'ma_sv'
    ) THEN
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = DATABASE() AND table_name = 'dang_ky' AND column_name = 'id_sv'
        ) THEN
            ALTER TABLE dang_ky ADD COLUMN id_sv INT UNSIGNED NULL AFTER id_dk;
        END IF;
        UPDATE dang_ky d LEFT JOIN sinh_vien s ON s.ma_sv = d.ma_sv SET d.id_sv = s.id_sv;
        IF EXISTS (SELECT 1 FROM dang_ky WHERE id_sv IS NULL) THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Dang ky co MSSV khong ton tai.';
        END IF;
        IF EXISTS (
            SELECT 1 FROM information_schema.referential_constraints
            WHERE constraint_schema = DATABASE() AND constraint_name = 'fk_dang_ky_sinh_vien'
        ) THEN
            ALTER TABLE dang_ky DROP FOREIGN KEY fk_dang_ky_sinh_vien;
        END IF;
        ALTER TABLE dang_ky
            DROP INDEX uq_dang_ky_sv_mon_ky,
            DROP COLUMN ma_sv,
            MODIFY COLUMN id_sv INT UNSIGNED NOT NULL,
            ADD UNIQUE KEY uq_dang_ky_sv_mon_ky (id_sv, ma_mon, nam_hoc_bat_dau, hoc_ky);
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.referential_constraints
        WHERE constraint_schema = DATABASE() AND constraint_name = 'fk_dang_ky_sv_id'
    ) THEN
        ALTER TABLE dang_ky ADD CONSTRAINT fk_dang_ky_sv_id FOREIGN KEY (id_sv) REFERENCES sinh_vien (id_sv);
    END IF;
END$$
DELIMITER ;

CALL cntn_doi_khoa_chinh();
DROP PROCEDURE cntn_doi_khoa_chinh;
