CREATE DATABASE IF NOT EXISTS cntn_k26
    CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE cntn_k26;

CREATE TABLE IF NOT EXISTS lop (
    id_lop INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_lop VARCHAR(20) NOT NULL,
    ten_lop VARCHAR(150) NOT NULL,
    truong VARCHAR(150) NOT NULL,
    khoa_tuyen_sinh SMALLINT UNSIGNED NOT NULL,
    UNIQUE KEY uq_lop_ma_lop (ma_lop)
) ENGINE = InnoDB;

CREATE TABLE IF NOT EXISTS sinh_vien (
    id_sv INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_sv VARCHAR(20) NOT NULL,
    ho_ten VARCHAR(100) NOT NULL,
    id_lop INT UNSIGNED NOT NULL,
    email_sinh_vien VARCHAR(254) UNIQUE,
    UNIQUE KEY uq_sinh_vien_ma_sv (ma_sv),
    CONSTRAINT fk_sinh_vien_lop_id FOREIGN KEY (id_lop) REFERENCES lop (id_lop)
) ENGINE = InnoDB;

CREATE TABLE IF NOT EXISTS mon_hoc (
    ma_mon VARCHAR(20) PRIMARY KEY,
    ten_mon VARCHAR(100) NOT NULL,
    so_tin_chi TINYINT UNSIGNED NOT NULL,
    CONSTRAINT chk_so_tin_chi CHECK (so_tin_chi > 0)
) ENGINE = InnoDB;

CREATE TABLE IF NOT EXISTS thanh_phan_mon (
    ma_mon VARCHAR(20) NOT NULL,
    loai ENUM('LT', 'TH') NOT NULL,
    PRIMARY KEY (ma_mon, loai),
    CONSTRAINT fk_thanh_phan_mon FOREIGN KEY (ma_mon) REFERENCES mon_hoc (ma_mon)
) ENGINE = InnoDB;

CREATE TABLE IF NOT EXISTS chuong_trinh (
    id_lop INT UNSIGNED NOT NULL,
    nam_hoc_bat_dau SMALLINT UNSIGNED NOT NULL,
    hoc_ky TINYINT UNSIGNED NOT NULL,
    ma_mon VARCHAR(20) NOT NULL,
    da_huy BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (id_lop, nam_hoc_bat_dau, hoc_ky, ma_mon),
    CONSTRAINT fk_chuong_trinh_lop_id FOREIGN KEY (id_lop) REFERENCES lop (id_lop),
    CONSTRAINT fk_chuong_trinh_mon FOREIGN KEY (ma_mon) REFERENCES mon_hoc (ma_mon),
    CONSTRAINT chk_chuong_trinh_hoc_ky CHECK (hoc_ky >= 1),
    CONSTRAINT chk_chuong_trinh_da_huy CHECK (da_huy IN (0, 1))
) ENGINE = InnoDB;

CREATE TABLE IF NOT EXISTS dang_ky (
    id_dk INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_sv INT UNSIGNED NOT NULL,
    ma_mon VARCHAR(20) NOT NULL,
    nam_hoc_bat_dau SMALLINT UNSIGNED NOT NULL,
    hoc_ky TINYINT UNSIGNED NOT NULL,
    muc_dich ENUM('ke_hoach', 'hoc_vuot', 'hoc_lai', 'cai_thien', 'tu_chon') NOT NULL,
    trang_thai ENUM('cho_duyet', 'dang_hoc', 'hoan_tat', 'tu_choi', 'da_rut', 'da_huy') NOT NULL,
    cam_thi BOOLEAN NOT NULL DEFAULT FALSE,
    yeu_cau_rut BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE KEY uq_dang_ky_sv_mon_ky (id_sv, ma_mon, nam_hoc_bat_dau, hoc_ky),
    UNIQUE KEY uq_dang_ky_id_mon (id_dk, ma_mon),
    KEY idx_dang_ky_ky_mon (nam_hoc_bat_dau, hoc_ky, ma_mon),
    CONSTRAINT fk_dang_ky_sv_id FOREIGN KEY (id_sv) REFERENCES sinh_vien (id_sv),
    CONSTRAINT fk_dang_ky_mon FOREIGN KEY (ma_mon) REFERENCES mon_hoc (ma_mon),
    CONSTRAINT chk_dang_ky_hoc_ky CHECK (hoc_ky >= 1),
    CONSTRAINT chk_dang_ky_cam_thi CHECK (cam_thi IN (0, 1)),
    CONSTRAINT chk_dang_ky_rut CHECK (yeu_cau_rut = 0 OR (yeu_cau_rut = 1 AND trang_thai = 'dang_hoc'))
) ENGINE = InnoDB;

CREATE TABLE IF NOT EXISTS ket_qua (
    id_dk INT UNSIGNED PRIMARY KEY,
    diem_tong_ket DECIMAL(4, 2) NOT NULL,
    ket_luan ENUM('dat', 'chua_dat') NOT NULL,
    CONSTRAINT fk_ket_qua_dang_ky FOREIGN KEY (id_dk) REFERENCES dang_ky (id_dk),
    CONSTRAINT chk_diem_tong_ket CHECK (diem_tong_ket BETWEEN 0 AND 10)
) ENGINE = InnoDB;

CREATE TABLE IF NOT EXISTS ket_qua_thanh_phan (
    id_dk INT UNSIGNED NOT NULL,
    ma_mon VARCHAR(20) NOT NULL,
    loai ENUM('LT', 'TH') NOT NULL,
    diem DECIMAL(4, 2) NOT NULL,
    PRIMARY KEY (id_dk, loai),
    CONSTRAINT fk_diem_dang_ky FOREIGN KEY (id_dk, ma_mon) REFERENCES dang_ky (id_dk, ma_mon),
    CONSTRAINT fk_diem_thanh_phan FOREIGN KEY (ma_mon, loai) REFERENCES thanh_phan_mon (ma_mon, loai),
    CONSTRAINT chk_diem_thanh_phan CHECK (diem BETWEEN 0 AND 10)
) ENGINE = InnoDB;
