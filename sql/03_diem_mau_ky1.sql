-- Điểm LT minh họa cho dữ liệu mẫu CNTN K26 kỳ 1.
INSERT INTO ket_qua_thanh_phan (id_dk, ma_mon, loai, diem)
SELECT
    d.id_dk,
    d.ma_mon,
    t.loai,
    4.50 + MOD(CAST(RIGHT(s.ma_sv, 2) AS UNSIGNED) * IF(d.ma_mon = 'VTP1', 7, 11) + 3, 23) / 4
FROM dang_ky AS d
JOIN sinh_vien AS s ON s.id_sv = d.id_sv
JOIN lop AS l ON l.id_lop = s.id_lop
JOIN thanh_phan_mon AS t ON t.ma_mon = d.ma_mon AND t.loai = 'LT'
WHERE l.ma_lop = '26CTT1TN'
  AND s.ma_sv BETWEEN '26000001' AND '26000050'
  AND s.email_sinh_vien = CONCAT(s.ma_sv, '@example.test')
  AND d.nam_hoc_bat_dau = 2026 AND d.hoc_ky = 1
  AND d.ma_mon IN ('VTP1', 'TRR')
  AND d.muc_dich = 'ke_hoach' AND d.trang_thai = 'dang_hoc'
ON DUPLICATE KEY UPDATE diem = ket_qua_thanh_phan.diem;
