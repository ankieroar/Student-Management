import { anchor, button, form, hidden, html, option, table, url } from './html.mjs';
import {
    code, conclusions, getClasses, getComponents, getCourses, getPlan, getRegistration, getRegistrations,
    getStudents, integer, pendingPlan, period, purposeNames, report, statusNames, studentId, InputError
} from './school.mjs';

const initialPeriod = { year: 2026, term: 1 };
const grade = value => value == null ? '—' : Number(value).toFixed(2);
const isAdmin = context => context.session.role === 'admin';
const selectedPeriod = context => period(context.query, initialPeriod);
const periodParams = ({ year, term }) => ({ nam: year, ky: term });
const periodHidden = ({ year, term }) => [hidden('nam', year), hidden('ky', term)];
const view = (title, body) => ({ title, view: body });

function periodFields({ year, term }) {
    return html`<label>Năm bắt đầu <input name="nam" type="number" min="1900" max="9999" required value="${year}"></label>
        <label>Học kỳ <input name="ky" type="number" min="1" max="255" required value="${term}"></label>`;
}

function picker(label, name, rows, selection, emptyOption) {
    return html`<label>${label}<select name="${name}">
        ${emptyOption ? option('', emptyOption, selection) : ''}
        ${rows.map(row => option(row.id, row.id + ' · ' + row.name, selection))}
    </select></label>`;
}

function filter(path, term, extra = '') {
    return html`<form method="get" action="${path}" class="fields panel">
        ${periodFields(term)}${extra}${button('Xem')}
    </form>`;
}

function action(session, path, label, fields) {
    return form(session, path, [Object.entries(fields).map(([key, value]) => hidden(key, value)), button(label)], 'inline');
}

function status(record) {
    return record.withdraw ? 'Đang học · Chờ duyệt rút' : statusNames[record.status];
}

async function home(db, ctx) {
    if (isAdmin(ctx)) {
        const [counts] = await db.select({
            students: '(SELECT COUNT(*) FROM sinh_vien)',
            pending: "(SELECT COUNT(*) FROM dang_ky WHERE trang_thai = 'cho_duyet' OR yeu_cau_rut = 1)"
        });
        const pendingLink = counts.pending
            ? anchor('Xem yêu cầu đang chờ', '/dang-ky?tat_ca=1') : 'Chưa có yêu cầu đang chờ.';
        return view('Quản lý lớp', html`<section class="panel">
            <p>${counts.students} sinh viên trong cơ sở dữ liệu.</p>
            <p>${counts.pending} yêu cầu đang chờ. ${pendingLink}</p>
            <ul class="links">
                <li>${anchor('Xem chương trình kỳ 1', '/chuong-trinh?nam=2026&ky=1')}</li>
                <li>${anchor('Xem chương trình kỳ 2', '/chuong-trinh?nam=2026&ky=2')}</li>
                <li>${anchor('Nhập điểm kỳ 1', '/diem?nam=2026&ky=1')}</li>
            </ul>
        </section>`);
    }
    return view('Trang sinh viên', html`<section class="panel">
        <ul class="links">
            <li>${anchor('Xem chương trình kỳ 1', '/chuong-trinh?nam=2026&ky=1')}</li>
            <li>${anchor('Xem chương trình kỳ 2', '/chuong-trinh?nam=2026&ky=2')}</li>
            <li>${anchor('Đăng ký và yêu cầu rút môn', '/dang-ky')}</li>
            <li>${anchor('Xem bảng điểm', '/bang-diem')}</li>
        </ul>
    </section>`);
}

async function classes(db, { session, query }) {
    const classList = await getClasses(db);
    const students = await getStudents(db);
    const id = query.get('sua');
    const selected = id ? students.find(person => person.id === studentId(id)) : null;
    if (id && !selected) throw new InputError('Sinh viên không tồn tại.', 404);
    const studentForm = form(session, selected ? '/sinh-vien/sua' : '/sinh-vien/them', html`
        ${selected ? hidden('ma_sv', selected.id) : html`<label>MSSV
            <input name="ma_sv" inputmode="numeric" pattern="[0-9]{8}" maxlength="8" required>
        </label>`}
        <label>Họ tên <input name="ho_ten" maxlength="100" required value="${selected?.name}"></label>
        <label>Email <input name="email" type="email" maxlength="254" value="${selected?.email}"></label>
        ${picker('Lớp sinh hoạt', 'ma_lop', classList, selected?.classId ?? classList[0]?.id)}
        ${button(selected ? 'Lưu sinh viên' : 'Thêm sinh viên')}
        ${selected ? anchor('Hủy sửa', '/lop') : ''}
    `);
    const deleteControl = selected && (selected.hasRegistrations
        ? html`<p class="muted">Sinh viên đã có đăng ký môn. Dùng ô Lớp sinh hoạt để chuyển lớp và giữ lịch sử học.</p>`
        : html`<details class="delete-student">
            <summary>Xóa sinh viên</summary>
            <p>Xóa ${selected.name} (${selected.id}) khỏi danh sách?</p>
            <div class="actions">
                ${action(session, '/sinh-vien/xoa', 'Xác nhận xóa', { ma_sv: selected.id })}
                ${anchor('Hủy', '/lop')}
            </div>
        </details>`);
    return view('Lớp và sinh viên', html`
        <section class="panel">
            <h2>Lớp sinh hoạt</h2>
            ${table(['Mã lớp', 'Tên lớp', 'Khoa', 'Khóa tuyển sinh'], classList.map(row => [row.id, row.name, row.faculty, row.cohort]))}
            <details><summary>Thêm lớp</summary>
                ${form(session, '/lop/them', html`<label>Mã lớp <input name="ma_lop" maxlength="20" required></label>
                    <label>Tên lớp <input name="ten_lop" maxlength="150" required></label>
                    <label>Khoa <input name="khoa" maxlength="150" required></label>
                    <label>Khóa tuyển sinh <input name="khoa_tuyen_sinh" type="number" min="1900" max="9999" required value="2026"></label>
                    ${button('Thêm lớp')}`)}
            </details>
        </section>
        <section class="panel" id="sinh-vien">
            <h2>${selected ? 'Sửa sinh viên ' + selected.id : 'Thêm sinh viên'}</h2>
            ${studentForm}
            ${deleteControl || ''}
        </section>
        <h2>Danh sách ${students.length} sinh viên</h2>
        ${table(['MSSV', 'Họ tên', 'Lớp', 'Email', 'Thao tác'], students.map(person => [
            person.id, person.name, person.classId, person.email ?? '—',
            anchor('Sửa', url('/lop', { sua: person.id }) + '#sinh-vien')
        ]))}
    `);
}

async function courses(db, { session, query }) {
    const list = await getCourses(db);
    const id = query.get('sua');
    const selected = id && list.find(row => row.id === code(id, 'Mã môn'));
    if (id && !selected) throw new InputError('Môn học không tồn tại.', 404);
    const types = selected ? (selected.components ?? '').split(',') : ['LT'];
    return view('Môn học', html`<section class="panel" id="mon-hoc">
        <h2>${selected ? 'Sửa môn ' + selected.id : 'Thêm môn'}</h2>
        ${form(session, selected ? '/mon-hoc/sua' : '/mon-hoc/them', html`
            ${selected ? hidden('ma_mon', selected.id) : html`<label>Mã môn <input name="ma_mon" maxlength="20" required></label>`}
            <label>Tên môn <input name="ten_mon" maxlength="100" required value="${selected?.name}"></label>
            <label>Tín chỉ <input name="tin_chi" type="number" min="1" max="255" required value="${selected?.credits}"></label>
            <fieldset class="checks">
                <legend>Thành phần điểm</legend>
                ${['LT', 'TH'].map(type => html`<label>
                    <input type="checkbox" name="loai" value="${type}"${types.includes(type) ? html` checked` : ''}> ${type}
                </label>`)}
            </fieldset>
            ${button(selected ? 'Lưu môn' : 'Thêm môn')}
            ${selected ? anchor('Hủy sửa', '/mon-hoc') : ''}
        `)}
    </section>
    ${table(['Mã môn', 'Tên môn', 'Tín chỉ', 'Thành phần', 'Thao tác'], list.map(row => [
        row.id, row.name, row.credits, row.components ?? '—', anchor('Sửa', url('/mon-hoc', { sua: row.id }) + '#mon-hoc')
    ]))}`);
}

async function plan(db, ctx) {
    const { session, query } = ctx;
    const admin = isAdmin(ctx);
    const term = selectedPeriod(ctx);
    const classList = admin ? await getClasses(db) : [];
    const classId = admin ? code(query.get('lop') || classList[0]?.id, 'Mã lớp') : session.classId;
    const rows = await getPlan(db, classId, term);
    const list = admin ? await getCourses(db) : [];
    const count = rows.filter(row => !row.canceled).reduce((sum, row) => sum + row.credits, 0);
    return view('Chương trình học', html`
        ${filter('/chuong-trinh', term, admin ? picker('Lớp', 'lop', classList, classId) : '')}
        <p>Lớp ${classId} có ${count} tín chỉ theo kế hoạch của kỳ này.</p>
        ${table(['Mã môn', 'Môn học', 'Tín chỉ', 'Trạng thái', ...(admin ? ['Thao tác'] : [])], rows.map(row => [
            row.id, row.name, row.credits, row.canceled ? 'Đã hủy' : 'Theo kế hoạch',
            ...(admin ? [row.canceled ? '—' : action(session, '/chuong-trinh/huy', 'Hủy môn', {
                ...periodParams(term), ma_lop: classId, ma_mon: row.id
            })] : [])
        ]))}
        ${admin ? html`<section class="panel">
            <h2>Thêm môn vào kỳ đang xem</h2>
            ${form(session, '/chuong-trinh/them', html`
                ${periodHidden(term)}${hidden('ma_lop', classId)}
                ${picker('Môn học', 'ma_mon', list, '')}${button('Thêm vào kế hoạch')}
            `)}
            <p>Ghi danh cho sinh viên của lớp theo các môn đang áp dụng trong kỳ này.</p>
            ${action(session, '/chuong-trinh/ghi-danh', 'Ghi danh theo kế hoạch', {
                ...periodParams(term), ma_lop: classId
            })}
        </section>` : ''}
    `);
}

function registrationActions(session, row) {
    if (session.role === 'student') {
        if (row.status !== 'dang_hoc' || row.withdraw) return '—';
        return action(session, '/dang-ky/xin-rut', 'Xin rút', { id: row.id });
    }
    const path = row.withdraw ? '/dang-ky/xu-ly-rut' : '/dang-ky/xu-ly';
    if (row.status !== 'cho_duyet' && !row.withdraw) return '—';
    return html`<div class="actions">
        ${action(session, path, row.withdraw ? 'Duyệt rút' : 'Duyệt học', { id: row.id, chap_nhan: 1 })}
        ${action(session, path, 'Từ chối', { id: row.id, chap_nhan: 0 })}
    </div>`;
}

async function registrations(db, ctx) {
    const { session, query } = ctx;
    const admin = isAdmin(ctx);
    const term = selectedPeriod(ctx);
    const all = admin && query.get('tat_ca') === '1';
    let rows = await getRegistrations(db, { ...(all ? {} : term), studentId: session.studentId });
    if (all) rows = rows.filter(row => row.withdraw || row.status === 'cho_duyet');
    const list = admin ? [] : await getCourses(db);
    const purposes = Object.entries(purposeNames).filter(([key]) => key !== 'ke_hoach');
    return view(admin ? 'Duyệt đăng ký' : 'Đăng ký học', html`
        ${filter('/dang-ky', term)}
        ${admin ? html`<p>${anchor('Yêu cầu đang chờ ở tất cả các kỳ', '/dang-ky?tat_ca=1')}</p>
            <p class="muted">Xác nhận môn có mở và kiểm tra điều kiện riêng nếu có trước khi bấm Duyệt học.</p>`
            : html`<section class="panel">
                <h2>Gửi yêu cầu</h2>
                ${form(session, '/dang-ky/gui', html`${periodFields(term)}
                    ${picker('Môn học', 'ma_mon', list, '')}
                    <label>Mục đích <select name="muc_dich">${purposes.map(([key, text]) => option(key, text, ''))}</select></label>
                    ${button('Gửi yêu cầu')}
                `)}
            </section>`}
        <h2>${all ? 'Tất cả yêu cầu đang chờ' : 'Đăng ký kỳ ' + term.term + ' · ' + term.year}</h2>
        ${table([...(admin ? ['MSSV', 'Họ tên'] : []), ...(all ? ['Năm / kỳ'] : []),
            'Môn học', 'Mục đích', 'Trạng thái', 'Cấm thi', 'Thao tác'], rows.map(row => [
            ...(admin ? [row.studentId, row.studentName] : []),
            ...(all ? [row.year + ' / ' + row.term] : []),
            row.courseName, purposeNames[row.purpose], status(row),
            row.status === 'dang_hoc' || row.status === 'hoan_tat' ? (row.banned ? 'Có' : 'Không') : '—',
            registrationActions(session, row)
        ]))}
    `);
}

async function exam(db, ctx) {
    const { session, query } = ctx;
    const term = selectedPeriod(ctx);
    const list = await getCourses(db);
    const courseId = query.get('mon') ? code(query.get('mon'), 'Mã môn') : null;
    const rows = await getRegistrations(db, { ...term, courseId, status: 'dang_hoc' });
    const onlyEligible = query.get('duoc_thi') === '1';
    const shown = rows.filter(row => !onlyEligible || !row.banned);
    return view('Danh sách dự thi', html`
        ${filter('/du-thi', term, html`${picker('Môn', 'mon', list, courseId, 'Tất cả môn')}
            <label><input type="checkbox" name="duoc_thi" value="1"${onlyEligible ? html` checked` : ''}> Chỉ người được dự thi</label>`)}
        <p>${rows.filter(row => !row.banned).length} lượt được dự thi · ${rows.filter(row => row.banned).length} lượt bị cấm.</p>
        ${table(['MSSV', 'Họ tên', 'Môn', 'Quyền dự thi', 'Thao tác'], shown.map(row => [
            row.studentId, row.studentName, row.courseName, row.banned ? 'Bị cấm thi' : 'Được dự thi',
            action(session, '/du-thi/cap-nhat', row.banned ? 'Gỡ cấm thi' : 'Cấm thi', {
                id: row.id, cam_thi: row.banned ? 0 : 1, mon: courseId
            })
        ]))}
    `);
}

function gradeEditor(session, record, components) {
    const previous = { LT: record.lt, TH: record.th };
    return html`<section class="panel" id="nhap-diem">
        <h2>${record.studentName} · ${record.courseName}</h2>
        ${form(session, '/diem/luu', html`
            ${hidden('id', record.id)}
            ${components.map(({ kind }) => html`<label>Điểm ${kind}
                <input name="diem_${kind.toLowerCase()}" inputmode="decimal" size="7" value="${previous[kind]}"></label>`)}
            <label>Tổng kết <input name="tong_ket" inputmode="decimal" size="7"></label>
            <label>Kết luận <select name="ket_luan">
                ${option('', 'Chọn khi chốt', '')}
                ${Object.entries(conclusions).map(([key, title]) => option(key, title, ''))}
            </select></label>
            <div class="actions">
                ${button('Lưu điểm LT/TH')}
                ${record.withdraw ? '' : html`<button type="submit" formaction="/diem/chot">Chốt kết quả</button>`}
            </div>
        `)}
        <p class="muted">${record.withdraw ? 'Hãy xử lý yêu cầu rút môn trước khi chốt.'
            : 'Nhập tổng kết và chọn kết luận khi chốt. Để trống thành phần chưa có điểm.'}</p>
    </section>`;
}

async function grades(db, ctx) {
    const { query, session } = ctx;
    const term = selectedPeriod(ctx);
    const list = await getCourses(db);
    const courseId = code(query.get('mon') || 'VTP1', 'Mã môn');
    const id = query.get('dk');
    let editor = '';
    if (id) {
        const record = await getRegistration(db, integer(id, 1, 4294967295, 'Mã đăng ký'));
        if (record.status !== 'dang_hoc') throw new InputError('Đăng ký đã ngừng nhận điểm.', 409);
        editor = gradeEditor(session, record, await getComponents(db, record.courseId));
    }
    const rows = await getRegistrations(db, { ...term, courseId });
    const pending = await pendingPlan(db, { ...term, courseId });
    const pendingByStudent = new Map(pending.map(row => [row.studentId, row]));
    const absentAction = id => action(session, '/diem/bo-mon', 'Xác nhận bỏ môn · 0 điểm', {
        ma_sv: id, ma_mon: courseId, ...periodParams(term)
    });
    const gradeRows = rows.map(row => {
        const allowAbsent = pendingByStudent.has(row.studentId) && !row.withdraw && row.status !== 'cho_duyet';
        return [row.studentId, row.studentName, status(row), grade(row.lt), grade(row.th), grade(row.total),
            conclusions[row.conclusion] ?? '—', html`<div class="actions">
                ${row.status === 'dang_hoc' ? anchor('Nhập điểm', url('/diem', {
                    ...periodParams(term), mon: courseId, dk: row.id
                }) + '#nhap-diem') : ''}
                ${allowAbsent ? absentAction(row.studentId) : ''}
            </div>`
        ];
    });
    for (const noRecord of pending.filter(row => row.id == null)) {
        gradeRows.push([noRecord.studentId, noRecord.studentName, 'Chưa ghi danh', '—', '—', '—', '—', absentAction(noRecord.studentId)]);
    }
    return view('Nhập điểm và chốt môn', html`
        ${filter('/diem', term, picker('Môn', 'mon', list, courseId))}
        ${editor}
        <h2>Điểm môn ${courseId} · Kỳ ${term.term}</h2>
        <p class="muted">Chỉ xác nhận 0 điểm sau khi đã xác minh sinh viên bỏ môn bắt buộc.</p>
        ${table(['MSSV', 'Họ tên', 'Trạng thái', 'LT', 'TH', 'Tổng kết', 'Kết luận', 'Thao tác'], gradeRows)}
    `);
}

async function studentSelection(db, ctx) {
    const students = isAdmin(ctx) ? await getStudents(db) : await getStudents(db, ctx.session.studentId);
    const who = isAdmin(ctx) && ctx.query.has('sv') ? studentId(ctx.query.get('sv')) : students[0]?.id;
    const student = students.find(row => row.id === who);
    if (!student) throw new InputError('Không tìm thấy sinh viên để tra cứu.', 404);
    return { students, student };
}

async function transcript(db, ctx) {
    const { students, student } = await studentSelection(db, ctx);
    const term = selectedPeriod(ctx);
    const { rows, pending, credits, average, ready, rank, accumulated } =
        await report(db, student.id, term, ctx.settings.ranks);
    return view('Bảng điểm và xếp loại kỳ', html`
        ${filter('/bang-diem', term, isAdmin(ctx) ? picker('Sinh viên', 'sv', students, student.id) : '')}
        <h2>${student.name} · ${student.id}</h2>
        <section class="panel">
            <p>${ready ? 'Điểm trung bình kỳ' : 'Điểm trung bình tạm tính'} <strong>${grade(average)}</strong>
                · ${credits} tín chỉ đã có kết quả</p>
            <p>Xếp loại kỳ <strong>${rank ?? (!ready ? 'Chờ chốt đủ môn' : '—')}</strong>
                ${rank ? html`<span class="muted">(theo ngưỡng đã cấu hình)</span>` : ''}</p>
            <p>Tín chỉ tích lũy <strong>${accumulated}</strong></p>
        </section>
        ${table(['Môn học', 'Tín chỉ', 'Trạng thái', 'LT', 'TH', 'Tổng kết', 'Kết luận'], rows.map(row => [
            row.courseName, row.credits, status(row), grade(row.lt), grade(row.th), grade(row.total),
            conclusions[row.conclusion] ?? '—'
        ]))}
        ${pending.some(row => row.id == null) ? html`<section class="panel">
            <h2>Môn trong kế hoạch chưa ghi danh</h2>
            <ul>${pending.filter(row => row.id == null).map(row => html`<li>${row.courseName}</li>`)}</ul>
        </section>` : ''}
    `);
}

async function accounts(db, ctx) {
    const { students, student } = await studentSelection(db, ctx);
    return view('Tra cứu tên đăng nhập', html`
        ${isAdmin(ctx) ? html`<form method="get" class="fields panel">
            ${picker('Sinh viên', 'sv', students, student.id)}${button('Tra cứu')}</form>` : ''}
        <h2>${student.name} · ${student.id}</h2>
        ${table(['Hệ thống', 'Tên đăng nhập'], [
            ['Portal', student.id], ['Thư viện', '12000' + student.id],
            ['Moodle Khoa CNTT', student.email ?? 'Chưa bổ sung'],
            ['Moodle Trường HCMUS', student.email ?? 'Chưa bổ sung'],
            ['Microsoft', student.email ?? 'Chưa bổ sung']
        ])}
    `);
}

export const pages = {
    '/': home,
    '/lop': classes,
    '/mon-hoc': courses,
    '/chuong-trinh': plan,
    '/dang-ky': registrations,
    '/du-thi': exam,
    '/diem': grades,
    '/bang-diem': transcript,
    '/ten-dang-nhap': accounts
};
