USE cntn_k26;

START TRANSACTION;

INSERT INTO lop (ma_lop, ten_lop, truong, khoa_tuyen_sinh)
VALUES ('26CTT1TN', 'Cử nhân tài năng Công nghệ thông tin khóa 2026',
        'Trường Đại học Khoa học Tự nhiên, ĐHQG TP.HCM', 2026)
ON DUPLICATE KEY UPDATE ma_lop = lop.ma_lop;

SET @id_lop_mau = (SELECT id_lop FROM lop WHERE ma_lop = '26CTT1TN');

INSERT INTO sinh_vien (ma_sv, ho_ten, id_lop, email_sinh_vien)
VALUES
    ('26000001', 'Sinh viên 1', @id_lop_mau, '26000001@example.test'),
    ('26000002', 'Sinh viên 2', @id_lop_mau, '26000002@example.test'),
    ('26000003', 'Sinh viên 3', @id_lop_mau, '26000003@example.test'),
    ('26000004', 'Sinh viên 4', @id_lop_mau, '26000004@example.test'),
    ('26000005', 'Sinh viên 5', @id_lop_mau, '26000005@example.test'),
    ('26000006', 'Sinh viên 6', @id_lop_mau, '26000006@example.test'),
    ('26000007', 'Sinh viên 7', @id_lop_mau, '26000007@example.test'),
    ('26000008', 'Sinh viên 8', @id_lop_mau, '26000008@example.test'),
    ('26000009', 'Sinh viên 9', @id_lop_mau, '26000009@example.test'),
    ('26000010', 'Sinh viên 10', @id_lop_mau, '26000010@example.test'),
    ('26000011', 'Sinh viên 11', @id_lop_mau, '26000011@example.test'),
    ('26000012', 'Sinh viên 12', @id_lop_mau, '26000012@example.test'),
    ('26000013', 'Sinh viên 13', @id_lop_mau, '26000013@example.test'),
    ('26000014', 'Sinh viên 14', @id_lop_mau, '26000014@example.test'),
    ('26000015', 'Sinh viên 15', @id_lop_mau, '26000015@example.test'),
    ('26000016', 'Sinh viên 16', @id_lop_mau, '26000016@example.test'),
    ('26000017', 'Sinh viên 17', @id_lop_mau, '26000017@example.test'),
    ('26000018', 'Sinh viên 18', @id_lop_mau, '26000018@example.test'),
    ('26000019', 'Sinh viên 19', @id_lop_mau, '26000019@example.test'),
    ('26000020', 'Sinh viên 20', @id_lop_mau, '26000020@example.test'),
    ('26000021', 'Sinh viên 21', @id_lop_mau, '26000021@example.test'),
    ('26000022', 'Sinh viên 22', @id_lop_mau, '26000022@example.test'),
    ('26000023', 'Sinh viên 23', @id_lop_mau, '26000023@example.test'),
    ('26000024', 'Sinh viên 24', @id_lop_mau, '26000024@example.test'),
    ('26000025', 'Sinh viên 25', @id_lop_mau, '26000025@example.test'),
    ('26000026', 'Sinh viên 26', @id_lop_mau, '26000026@example.test'),
    ('26000027', 'Sinh viên 27', @id_lop_mau, '26000027@example.test'),
    ('26000028', 'Sinh viên 28', @id_lop_mau, '26000028@example.test'),
    ('26000029', 'Sinh viên 29', @id_lop_mau, '26000029@example.test'),
    ('26000030', 'Sinh viên 30', @id_lop_mau, '26000030@example.test'),
    ('26000031', 'Sinh viên 31', @id_lop_mau, '26000031@example.test'),
    ('26000032', 'Sinh viên 32', @id_lop_mau, '26000032@example.test'),
    ('26000033', 'Sinh viên 33', @id_lop_mau, '26000033@example.test'),
    ('26000034', 'Sinh viên 34', @id_lop_mau, '26000034@example.test'),
    ('26000035', 'Sinh viên 35', @id_lop_mau, '26000035@example.test'),
    ('26000036', 'Sinh viên 36', @id_lop_mau, '26000036@example.test'),
    ('26000037', 'Sinh viên 37', @id_lop_mau, '26000037@example.test'),
    ('26000038', 'Sinh viên 38', @id_lop_mau, '26000038@example.test'),
    ('26000039', 'Sinh viên 39', @id_lop_mau, '26000039@example.test'),
    ('26000040', 'Sinh viên 40', @id_lop_mau, '26000040@example.test'),
    ('26000041', 'Sinh viên 41', @id_lop_mau, '26000041@example.test'),
    ('26000042', 'Sinh viên 42', @id_lop_mau, '26000042@example.test'),
    ('26000043', 'Sinh viên 43', @id_lop_mau, '26000043@example.test'),
    ('26000044', 'Sinh viên 44', @id_lop_mau, '26000044@example.test'),
    ('26000045', 'Sinh viên 45', @id_lop_mau, '26000045@example.test'),
    ('26000046', 'Sinh viên 46', @id_lop_mau, '26000046@example.test'),
    ('26000047', 'Sinh viên 47', @id_lop_mau, '26000047@example.test'),
    ('26000048', 'Sinh viên 48', @id_lop_mau, '26000048@example.test'),
    ('26000049', 'Sinh viên 49', @id_lop_mau, '26000049@example.test'),
    ('26000050', 'Sinh viên 50', @id_lop_mau, '26000050@example.test')
ON DUPLICATE KEY UPDATE ma_sv = sinh_vien.ma_sv;

-- Các tín chỉ của kỳ 2 là giá trị mẫu.
INSERT INTO mon_hoc (ma_mon, ten_mon, so_tin_chi)
VALUES
    ('VTP1', 'Vi tích phân 1', 4),
    ('TRR', 'Toán rời rạc', 4),
    ('CSLT', 'Cơ sở lập trình', 4),
    ('NMCNTT', 'Nhập môn Công nghệ thông tin', 4),
    ('VTP2', 'Vi tích phân 2', 4),
    ('DSTT', 'Đại số tuyến tính', 4),
    ('CTDLGT', 'Cấu trúc dữ liệu và giải thuật', 4),
    ('KHTNDC', 'Lý/Hóa/Sinh đại cương', 3),
    ('KNM', 'Kỹ năng mềm (CNTN)', 2),
    ('PLDC', 'Pháp luật đại cương', 2)
ON DUPLICATE KEY UPDATE ma_mon = mon_hoc.ma_mon;

INSERT INTO thanh_phan_mon (ma_mon, loai)
VALUES
    ('VTP1', 'LT'), ('VTP1', 'TH'), ('TRR', 'LT'), ('TRR', 'TH'),
    ('CSLT', 'LT'), ('CSLT', 'TH'), ('NMCNTT', 'LT'), ('NMCNTT', 'TH'),
    ('VTP2', 'LT'), ('DSTT', 'LT'), ('CTDLGT', 'LT'), ('CTDLGT', 'TH'),
    ('KHTNDC', 'LT'), ('KNM', 'LT'), ('PLDC', 'LT')
ON DUPLICATE KEY UPDATE loai = thanh_phan_mon.loai;

INSERT INTO chuong_trinh (id_lop, nam_hoc_bat_dau, hoc_ky, ma_mon)
VALUES
    (@id_lop_mau, 2026, 1, 'VTP1'),
    (@id_lop_mau, 2026, 1, 'TRR'),
    (@id_lop_mau, 2026, 1, 'CSLT'),
    (@id_lop_mau, 2026, 1, 'NMCNTT'),
    (@id_lop_mau, 2026, 2, 'VTP2'),
    (@id_lop_mau, 2026, 2, 'DSTT'),
    (@id_lop_mau, 2026, 2, 'CTDLGT'),
    (@id_lop_mau, 2026, 2, 'KHTNDC'),
    (@id_lop_mau, 2026, 2, 'KNM'),
    (@id_lop_mau, 2026, 2, 'PLDC')
ON DUPLICATE KEY UPDATE ma_mon = chuong_trinh.ma_mon;

INSERT INTO dang_ky (id_sv, ma_mon, nam_hoc_bat_dau, hoc_ky, muc_dich, trang_thai)
SELECT s.id_sv, p.ma_mon, p.nam_hoc_bat_dau, p.hoc_ky, 'ke_hoach', 'dang_hoc'
FROM sinh_vien AS s
JOIN chuong_trinh AS p ON p.id_lop = s.id_lop
WHERE s.id_lop = @id_lop_mau
  AND s.ma_sv BETWEEN '26000001' AND '26000050'
  AND p.nam_hoc_bat_dau = 2026 AND p.hoc_ky = 1 AND p.da_huy = 0
  AND p.ma_mon IN ('VTP1', 'TRR', 'CSLT', 'NMCNTT')
ORDER BY s.ma_sv, p.ma_mon
ON DUPLICATE KEY UPDATE id_dk = dang_ky.id_dk;

COMMIT;
