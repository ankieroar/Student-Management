USE cntn_k26;

DROP PROCEDURE IF EXISTS cntn_doi_truong_thanh_khoa;
DELIMITER $$
CREATE PROCEDURE cntn_doi_truong_thanh_khoa()
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = DATABASE() AND table_name = 'lop' AND column_name = 'truong'
    ) THEN
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = DATABASE() AND table_name = 'lop' AND column_name = 'khoa'
        ) THEN
            ALTER TABLE lop ADD COLUMN khoa VARCHAR(150) NULL AFTER ten_lop;
        END IF;
        UPDATE lop SET khoa = CASE
            WHEN TRIM(truong) LIKE 'Khoa %' THEN TRIM(truong)
            WHEN ma_lop IN ('25CTT1TN', '26CTT1TN') OR ten_lop LIKE 'Cử nhân tài năng Công nghệ thông tin%'
                THEN 'Khoa Công nghệ thông tin'
            ELSE 'Chưa xác định'
        END
        WHERE khoa IS NULL;
        ALTER TABLE lop MODIFY COLUMN khoa VARCHAR(150) NOT NULL, DROP COLUMN truong;
    END IF;
END$$
DELIMITER ;

CALL cntn_doi_truong_thanh_khoa();
DROP PROCEDURE cntn_doi_truong_thanh_khoa;
