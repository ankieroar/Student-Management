export const purposeNames = {
    ke_hoach: 'Theo kế hoạch',
    hoc_vuot: 'Học vượt',
    hoc_lai: 'Học lại',
    cai_thien: 'Cải thiện',
    tu_chon: 'Môn tự chọn'
};

export const statusNames = {
    cho_duyet: 'Chờ duyệt',
    dang_hoc: 'Đang học',
    hoan_tat: 'Hoàn tất',
    tu_choi: 'Từ chối',
    da_rut: 'Rút được duyệt',
    da_huy: 'Môn đã hủy'
};

export const conclusions = { dat: 'Đạt', chua_dat: 'Chưa đạt' };

export class InputError extends Error {
    constructor(message, status = 400) {
        super(message);
        this.status = status;
    }
}

function requireValue(condition, message, status) {
    if (!condition) throw new InputError(message, status);
}

export function integer(value, from, to, name) {
    const input = String(value ?? '').trim();
    const result = Number(input);
    requireValue(/^\d+$/.test(input) && Number.isInteger(result) && result >= from && result <= to,
        name + ' phải từ ' + from + ' đến ' + to + '.');
    return result;
}

export function period(input, defaults = {}) {
    return {
        year: integer(input.get('nam') ?? defaults.year, 1900, 9999, 'Năm bắt đầu'),
        term: integer(input.get('ky') ?? defaults.term, 1, 255, 'Học kỳ')
    };
}

export function code(value, name) {
    const result = (value ?? '').trim().toUpperCase();
    requireValue(/^[A-Z0-9_-]{1,20}$/.test(result), name + ' chỉ dùng chữ cái, số, dấu gạch và tối đa 20 ký tự.');
    return result;
}

export function studentId(value) {
    const result = (value ?? '').trim();
    requireValue(/^\d{8}$/.test(result), 'MSSV phải gồm 8 chữ số.');
    return result;
}

function name(value, length, label) {
    const result = (value ?? '').trim();
    requireValue(result && result.length <= length, label + ' cần từ 1 đến ' + length + ' ký tự.');
    return result;
}

function score(value, label, optional = false) {
    const input = (value ?? '').trim().replace(',', '.');
    if (optional && !input) return null;
    requireValue(/^(?:[0-9]|10)(?:\.\d{1,2})?$/.test(input) && Number(input) <= 10,
        label + ' phải từ 0 đến 10, tối đa hai chữ số thập phân.');
    return input;
}

export function getClasses(db) {
    return db.select({ id: 'ma_lop', name: 'ten_lop', faculty: 'khoa', cohort: 'khoa_tuyen_sinh' },
        'FROM lop ORDER BY ma_lop');
}

async function getClassKey(db, classCode) {
    const [row] = await db.select({ key: 'id_lop' }, 'FROM lop WHERE ma_lop = ?', [classCode]);
    requireValue(row, 'Lớp không tồn tại.', 404);
    return row.key;
}

export function createClass(db, input) {
    return db.execute('INSERT INTO lop (ma_lop, ten_lop, khoa, khoa_tuyen_sinh) VALUES (?, ?, ?, ?)', [
        code(input.get('ma_lop'), 'Mã lớp'), name(input.get('ten_lop'), 150, 'Tên lớp'),
        name(input.get('khoa'), 150, 'Tên khoa'),
        integer(input.get('khoa_tuyen_sinh'), 1900, 9999, 'Khóa tuyển sinh')
    ]);
}

export function getStudents(db, id = null) {
    const filters = id ? 'WHERE s.ma_sv = ?' : '';
    return db.select({
        id: 's.ma_sv', studentKey: 's.id_sv', name: 's.ho_ten',
        classId: 'l.ma_lop', classKey: 's.id_lop', email: 's.email_sinh_vien',
        hasRegistrations: 'EXISTS (SELECT 1 FROM dang_ky d WHERE d.id_sv = s.id_sv)'
    }, 'FROM sinh_vien s JOIN lop l USING (id_lop) ' + filters + ' ORDER BY s.ma_sv', id ? [id] : []);
}

export async function getStudent(db, id) {
    const [student] = await getStudents(db, id);
    requireValue(student, 'Sinh viên không tồn tại.', 404);
    return student;
}

export async function saveStudent(db, input, editing) {
    const id = studentId(input.get('ma_sv'));
    const studentName = name(input.get('ho_ten'), 100, 'Họ tên');
    const email = input.get('email')?.trim() || null;
    requireValue(!email || (email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)), 'Email không hợp lệ.');

    if (editing) {
        const student = await getStudent(db, id);
        const classId = input.has('ma_lop') ? code(input.get('ma_lop'), 'Mã lớp') : student.classId;
        const classKey = classId === student.classId ? student.classKey : await getClassKey(db, classId);
        await db.execute('UPDATE sinh_vien SET ho_ten = ?, email_sinh_vien = ?, id_lop = ? WHERE id_sv = ?',
            [studentName, email, classKey, student.studentKey]);
        return { id, name: studentName, classId };
    } else {
        const classKey = await getClassKey(db, code(input.get('ma_lop'), 'Mã lớp'));
        await db.execute('INSERT INTO sinh_vien (ma_sv, ho_ten, id_lop, email_sinh_vien) VALUES (?, ?, ?, ?)',
            [id, studentName, classKey, email]);
    }
}

export async function deleteStudent(db, id) {
    const student = await getStudent(db, id);
    requireValue(!student.hasRegistrations, 'Sinh viên đã có đăng ký môn. Bạn có thể đổi lớp trong mục Sửa.', 409);
    await db.execute('DELETE FROM sinh_vien WHERE id_sv = ?', [student.studentKey]);
}

export function getCourses(db) {
    return db.select({
        id: 'm.ma_mon', name: 'm.ten_mon', credits: 'm.so_tin_chi',
        components: "(SELECT GROUP_CONCAT(loai ORDER BY loai) FROM thanh_phan_mon WHERE ma_mon = m.ma_mon)"
    }, 'FROM mon_hoc m ORDER BY m.ten_mon, m.ma_mon');
}

export async function saveCourse(db, input, editing) {
    const id = code(input.get('ma_mon'), 'Mã môn');
    const title = name(input.get('ten_mon'), 100, 'Tên môn');
    const credits = integer(input.get('tin_chi'), 1, 255, 'Tín chỉ');
    const selected = ['LT', 'TH'].filter(type => input.getAll('loai').includes(type));
    requireValue(selected.length, 'Chọn ít nhất một thành phần điểm.');

    if (editing) {
        const [course] = await db.select({ credits: 'so_tin_chi' }, 'FROM mon_hoc WHERE ma_mon = ?', [id]);
        requireValue(course, 'Môn học không tồn tại.', 404);
        if (credits !== course.credits) {
            const [result] = await db.select({ found: '1' },
                'FROM ket_qua k JOIN dang_ky d USING (id_dk) WHERE d.ma_mon = ? LIMIT 1', [id]);
            requireValue(!result, 'Môn đã có kết quả chính thức. Số tín chỉ dùng để tính điểm kỳ cũ.');
        }
        await db.execute('UPDATE mon_hoc SET ten_mon = ?, so_tin_chi = ? WHERE ma_mon = ?', [title, credits, id]);
    } else {
        await db.execute('INSERT INTO mon_hoc (ma_mon, ten_mon, so_tin_chi) VALUES (?, ?, ?)', [id, title, credits]);
    }

    const types = await db.select({ type: 'loai' }, 'FROM thanh_phan_mon WHERE ma_mon = ?', [id]);
    const present = types.map(row => row.type);
    for (const type of present.filter(type => !selected.includes(type))) {
        await db.execute('DELETE FROM thanh_phan_mon WHERE ma_mon = ? AND loai = ?', [id, type]);
    }
    for (const type of selected.filter(type => !present.includes(type))) {
        await db.execute('INSERT INTO thanh_phan_mon (ma_mon, loai) VALUES (?, ?)', [id, type]);
    }
}

export function getPlan(db, classId, { year, term }) {
    return db.select({ id: 'p.ma_mon', name: 'm.ten_mon', credits: 'm.so_tin_chi', canceled: 'p.da_huy' },
        `FROM chuong_trinh p JOIN mon_hoc m USING (ma_mon) JOIN lop l USING (id_lop)
         WHERE l.ma_lop = ? AND p.nam_hoc_bat_dau = ? AND p.hoc_ky = ?
         ORDER BY m.ten_mon`, [classId, year, term]);
}

export async function createPlan(db, classId, subject, { year, term }) {
    const classKey = await getClassKey(db, classId);
    return db.execute('INSERT INTO chuong_trinh (id_lop, nam_hoc_bat_dau, hoc_ky, ma_mon) VALUES (?, ?, ?, ?)',
        [classKey, year, term, subject]);
}

export async function cancelPlan(db, classId, subject, { year, term }) {
    const classKey = await getClassKey(db, classId);
    const [entry] = await db.select({ canceled: 'da_huy' },
        'FROM chuong_trinh WHERE id_lop = ? AND ma_mon = ? AND nam_hoc_bat_dau = ? AND hoc_ky = ?',
        [classKey, subject, year, term]);
    requireValue(entry, 'Môn chưa có trong kế hoạch của lớp.', 404);
    await db.execute('UPDATE chuong_trinh SET da_huy = 1 WHERE id_lop = ? AND ma_mon = ? AND nam_hoc_bat_dau = ? AND hoc_ky = ?',
        [classKey, subject, year, term]);
    await db.execute(`UPDATE dang_ky d JOIN sinh_vien s USING (id_sv)
                      SET d.trang_thai = 'da_huy', d.yeu_cau_rut = 0
                      WHERE s.id_lop = ? AND d.ma_mon = ? AND d.nam_hoc_bat_dau = ? AND d.hoc_ky = ?
                        AND d.muc_dich = 'ke_hoach' AND d.trang_thai IN ('cho_duyet', 'dang_hoc')`,
        [classKey, subject, year, term]);
}

const passedBeforePlan = `EXISTS (
    SELECT 1 FROM dang_ky old JOIN ket_qua k USING (id_dk)
    WHERE old.id_sv = s.id_sv AND old.ma_mon = p.ma_mon AND old.trang_thai = 'hoan_tat'
      AND k.ket_luan = 'dat'
      AND (old.nam_hoc_bat_dau, old.hoc_ky) < (p.nam_hoc_bat_dau, p.hoc_ky)
)`;

export async function enrollClass(db, classId, selectedPeriod) {
    const { year, term } = selectedPeriod;
    const plans = await getPlan(db, classId, selectedPeriod);
    requireValue(plans.some(entry => !entry.canceled), 'Kỳ đã chọn chưa có môn đang áp dụng cho lớp.');
    await db.execute(`INSERT INTO dang_ky (id_sv, ma_mon, nam_hoc_bat_dau, hoc_ky, muc_dich, trang_thai)
        SELECT s.id_sv, p.ma_mon, p.nam_hoc_bat_dau, p.hoc_ky, 'ke_hoach', 'dang_hoc'
        FROM sinh_vien s JOIN chuong_trinh p USING (id_lop) JOIN lop l USING (id_lop)
        WHERE l.ma_lop = ? AND p.nam_hoc_bat_dau = ? AND p.hoc_ky = ? AND p.da_huy = 0
          AND NOT EXISTS (
              SELECT 1 FROM dang_ky d WHERE d.id_sv = s.id_sv AND d.ma_mon = p.ma_mon
              AND d.nam_hoc_bat_dau = p.nam_hoc_bat_dau AND d.hoc_ky = p.hoc_ky
          )
          AND NOT ${passedBeforePlan}`, [classId, year, term]);
}

const registrationFields = {
    id: 'd.id_dk', studentId: 's.ma_sv', studentName: 's.ho_ten', studentKey: 'd.id_sv', classKey: 's.id_lop',
    courseId: 'd.ma_mon', courseName: 'm.ten_mon', credits: 'm.so_tin_chi',
    year: 'd.nam_hoc_bat_dau', term: 'd.hoc_ky', purpose: 'd.muc_dich', status: 'd.trang_thai',
    banned: 'd.cam_thi', withdraw: 'd.yeu_cau_rut', total: 'k.diem_tong_ket', conclusion: 'k.ket_luan',
    lt: "(SELECT diem FROM ket_qua_thanh_phan t WHERE t.id_dk = d.id_dk AND t.loai = 'LT')",
    th: "(SELECT diem FROM ket_qua_thanh_phan t WHERE t.id_dk = d.id_dk AND t.loai = 'TH')"
};

export function getRegistrations(db, filters) {
    const columns = {
        id: 'd.id_dk', studentId: 's.ma_sv', year: 'd.nam_hoc_bat_dau', term: 'd.hoc_ky',
        courseId: 'd.ma_mon', status: 'd.trang_thai', banned: 'd.cam_thi'
    };
    const entries = Object.entries(filters).filter(([, value]) => value != null && value !== '');
    const conditions = entries.map(([key]) => columns[key] + ' = ?').join(' AND ');
    return db.select(registrationFields, `FROM dang_ky d
        JOIN sinh_vien s USING (id_sv) JOIN mon_hoc m USING (ma_mon)
        LEFT JOIN ket_qua k USING (id_dk) WHERE ${conditions || '1 = 1'}
        ORDER BY s.ma_sv, d.nam_hoc_bat_dau DESC, d.hoc_ky DESC, m.ten_mon`,
        entries.map(([, value]) => value));
}

export async function getRegistration(db, id, ownId) {
    const [record] = await getRegistrations(db, { id, studentId: ownId });
    requireValue(record, 'Không tìm thấy đăng ký.', 404);
    return record;
}

async function validateRequest(db, { studentKey, classKey, courseId, year, term, purpose }) {
    const [course] = await db.select({ id: 'ma_mon' }, 'FROM mon_hoc WHERE ma_mon = ?', [courseId]);
    requireValue(course, 'Môn học không tồn tại.', 404);
    const prior = await db.select({ conclusion: 'k.ket_luan' }, `FROM dang_ky d JOIN ket_qua k USING (id_dk)
        WHERE d.id_sv = ? AND d.ma_mon = ? AND d.trang_thai = 'hoan_tat'
          AND (d.nam_hoc_bat_dau, d.hoc_ky) < (?, ?)`, [studentKey, courseId, year, term]);
    const passed = prior.some(row => row.conclusion === 'dat');
    if (purpose === 'hoc_lai') {
        requireValue(prior.length && !passed, 'Học lại cần có kết quả chưa đạt và chưa từng đạt môn này.');
    } else if (purpose === 'cai_thien') {
        requireValue(passed, 'Cần có kết quả đạt ở kỳ trước để xin cải thiện.');
    } else {
        requireValue(!passed, 'Bạn đã đạt môn này. Chọn cải thiện nếu muốn học lại để nâng điểm.');
        const plans = await db.select({ year: 'nam_hoc_bat_dau', term: 'hoc_ky', canceled: 'da_huy' },
            'FROM chuong_trinh WHERE id_lop = ? AND ma_mon = ?', [classKey, courseId]);
        const current = plans.find(item => item.year === year && item.term === term);
        requireValue(!current?.canceled, 'Môn trong kế hoạch của lớp đã bị hủy ở kỳ này.');
        const active = plans.filter(item => !item.canceled);
        if (purpose === 'hoc_vuot') {
            const future = active.some(item => item.year > year || (item.year === year && item.term > term));
            requireValue(!current && future, 'Học vượt cần chọn kỳ sớm hơn kỳ dự kiến của lớp.');
        } else {
            requireValue(!active.length, 'Môn này thuộc kế hoạch của lớp. Dùng đăng ký theo kế hoạch hoặc xin học vượt.');
        }
    }
}

export async function submitRequest(db, id, courseId, selectedPeriod, purpose) {
    requireValue(['hoc_vuot', 'hoc_lai', 'cai_thien', 'tu_chon'].includes(purpose), 'Chọn mục đích đăng ký hợp lệ.');
    const student = await getStudent(db, id);
    const { year, term } = selectedPeriod;
    await validateRequest(db, { studentKey: student.studentKey, classKey: student.classKey, courseId, year, term, purpose });

    const [record] = await getRegistrations(db, { studentId: id, courseId, year, term });
    if (record) {
        requireValue(record.status === 'tu_choi', 'Đã có đăng ký môn này trong kỳ đã chọn.', 409);
        await db.execute("UPDATE dang_ky SET muc_dich = ?, trang_thai = 'cho_duyet' WHERE id_dk = ?", [purpose, record.id]);
    } else {
        await db.execute(`INSERT INTO dang_ky (id_sv, ma_mon, nam_hoc_bat_dau, hoc_ky, muc_dich, trang_thai)
            VALUES (?, ?, ?, ?, ?, 'cho_duyet')`, [student.studentKey, courseId, year, term, purpose]);
    }
}

export async function decideRequest(db, id, approved) {
    const record = await getRegistration(db, id);
    requireValue(record.status === 'cho_duyet', 'Yêu cầu này đã được xử lý.', 409);
    if (approved) await validateRequest(db, record);
    await db.execute('UPDATE dang_ky SET trang_thai = ? WHERE id_dk = ?', [approved ? 'dang_hoc' : 'tu_choi', id]);
    return record;
}

export async function requestWithdrawal(db, id, ownId) {
    const record = await getRegistration(db, id, ownId);
    requireValue(record.status === 'dang_hoc', 'Chỉ gửi yêu cầu rút cho môn đang học.');
    await db.execute('UPDATE dang_ky SET yeu_cau_rut = 1 WHERE id_dk = ?', [id]);
    return record;
}

export async function decideWithdrawal(db, id, approved) {
    const record = await getRegistration(db, id);
    requireValue(record.status === 'dang_hoc' && record.withdraw, 'Yêu cầu rút môn này đã được xử lý.', 409);
    await db.execute('UPDATE dang_ky SET trang_thai = ?, yeu_cau_rut = 0 WHERE id_dk = ?',
        [approved ? 'da_rut' : 'dang_hoc', id]);
    return record;
}

export async function setExamBan(db, id, banned) {
    const record = await getRegistration(db, id);
    requireValue(record.status === 'dang_hoc', 'Chỉ cập nhật cấm thi cho môn đang học.');
    await db.execute('UPDATE dang_ky SET cam_thi = ? WHERE id_dk = ?', [banned ? 1 : 0, id]);
    return record;
}

export function getComponents(db, courseId) {
    return db.select({ kind: 'loai' }, 'FROM thanh_phan_mon WHERE ma_mon = ? ORDER BY loai', [courseId]);
}

async function finalize(db, id, total, conclusion) {
    await db.execute('INSERT INTO ket_qua (id_dk, diem_tong_ket, ket_luan) VALUES (?, ?, ?)', [id, total, conclusion]);
    await db.execute("UPDATE dang_ky SET trang_thai = 'hoan_tat', yeu_cau_rut = 0 WHERE id_dk = ?", [id]);
}

export async function saveGrades(db, id, input, closing) {
    const record = await getRegistration(db, id);
    requireValue(record.status === 'dang_hoc', 'Chỉ nhập điểm khi môn đang học.');
    if (closing) requireValue(!record.withdraw, 'Hãy xử lý yêu cầu rút môn trước khi chốt điểm.');
    const components = await getComponents(db, record.courseId);

    for (const { kind } of components) {
        const grade = score(input.get('diem_' + kind.toLowerCase()), 'Điểm ' + kind, true);
        if (grade === null) {
            await db.execute('DELETE FROM ket_qua_thanh_phan WHERE id_dk = ? AND loai = ?', [id, kind]);
        } else {
            await db.execute(`INSERT INTO ket_qua_thanh_phan (id_dk, ma_mon, loai, diem) VALUES (?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE diem = ?`, [id, record.courseId, kind, grade, grade]);
        }
    }
    if (closing) {
        const total = score(input.get('tong_ket'), 'Điểm tổng kết');
        const conclusion = input.get('ket_luan');
        requireValue(Object.hasOwn(conclusions, conclusion), 'Chọn kết luận đạt hoặc chưa đạt.');
        await finalize(db, id, total, conclusion);
    }
    return record;
}

export function pendingPlan(db, { year, term, courseId, student: id }) {
    const filters = [];
    const args = [year, term];
    if (courseId) {
        filters.push('p.ma_mon = ?');
        args.push(courseId);
    }
    if (id) {
        filters.push('s.ma_sv = ?');
        args.push(id);
    }

    return db.select({ studentId: 's.ma_sv', studentKey: 's.id_sv', studentName: 's.ho_ten', courseId: 'p.ma_mon', courseName: 'm.ten_mon',
        id: 'd.id_dk', status: 'd.trang_thai', withdraw: 'd.yeu_cau_rut' },
    `FROM chuong_trinh p JOIN sinh_vien s USING (id_lop) JOIN mon_hoc m ON m.ma_mon = p.ma_mon
     LEFT JOIN dang_ky d ON d.id_sv = s.id_sv AND d.ma_mon = p.ma_mon
        AND d.nam_hoc_bat_dau = p.nam_hoc_bat_dau AND d.hoc_ky = p.hoc_ky
     WHERE p.nam_hoc_bat_dau = ? AND p.hoc_ky = ? AND p.da_huy = 0
       AND (d.id_dk IS NULL OR d.trang_thai IN ('cho_duyet', 'tu_choi', 'dang_hoc'))
       AND NOT ${passedBeforePlan} ${filters.map(filter => 'AND ' + filter).join(' ')}
     ORDER BY s.ma_sv, m.ten_mon`, args);
}

export async function recordAbsent(db, id, courseId, selectedPeriod) {
    const { year, term } = selectedPeriod;
    const [entry] = await pendingPlan(db, { ...selectedPeriod, courseId, student: id });
    requireValue(entry, 'Môn này đã xử lý hoặc không thuộc kế hoạch phải học.', 409);
    requireValue(!entry.withdraw && entry.status !== 'cho_duyet', 'Hãy xử lý yêu cầu đang chờ trước khi ghi nhận.');
    let registrationId = entry.id;
    if (registrationId == null) {
        await db.execute(`INSERT INTO dang_ky (id_sv, ma_mon, nam_hoc_bat_dau, hoc_ky, muc_dich, trang_thai)
                          VALUES (?, ?, ?, ?, 'ke_hoach', 'dang_hoc')`, [entry.studentKey, courseId, year, term]);
        const [row] = await db.select({ id: 'LAST_INSERT_ID()' });
        registrationId = row.id;
    }
    await finalize(db, registrationId, '0', 'chua_dat');
}

export async function report(db, student, selectedPeriod, ranks) {
    const rows = await getRegistrations(db, { studentId: student, ...selectedPeriod });
    const pending = await pendingPlan(db, { ...selectedPeriod, student });
    const completed = rows.filter(row => row.status === 'hoan_tat' && row.total != null);
    const credits = completed.reduce((sum, row) => sum + row.credits, 0);
    const weightedCents = completed.reduce((sum, row) => sum + Math.round(Number(row.total) * 100) * row.credits, 0);
    const average = credits ? Math.round(weightedCents / credits) / 100 : null;
    const ready = pending.length === 0 && !rows.some(row => row.status === 'dang_hoc' || row.status === 'cho_duyet');
    const rank = ready && average != null ? ranks.find(rule => average >= rule.minimum)?.name : null;

    const [totals] = await db.select({ credits: 'COALESCE(SUM(m.so_tin_chi), 0)' },
        `FROM mon_hoc m WHERE EXISTS (
            SELECT 1 FROM dang_ky d JOIN ket_qua k USING (id_dk) JOIN sinh_vien s USING (id_sv)
            WHERE s.ma_sv = ? AND d.ma_mon = m.ma_mon AND d.trang_thai = 'hoan_tat' AND k.ket_luan = 'dat'
        )`, [student]);
    return { rows, pending, credits, average, ready, rank, accumulated: totals.credits };
}
