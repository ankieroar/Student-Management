import { createServer } from 'node:http';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, studentPassword } from './config.mjs';
import { database } from './db.mjs';
import { anchor, button, html, layout, url } from './html.mjs';
import { pages } from './pages.mjs';
import {
    InputError, cancelPlan, code, createClass, createPlan, decideRequest, decideWithdrawal, deleteStudent, enrollClass,
    getStudents, integer, period, recordAbsent, requestWithdrawal, saveCourse, saveGrades, saveStudent,
    setExamBan, studentId, submitRequest
} from './school.mjs';

const maxSessionAge = 8 * 60 * 60;
const token = () => randomBytes(32).toString('base64url');
const idField = input => integer(input.get('id'), 1, 4294967295, 'Mã đăng ký');
const classField = input => code(input.get('ma_lop'), 'Mã lớp');
const courseField = input => code(input.get('ma_mon'), 'Mã môn');
const yesNo = (input, key) => integer(input.get(key), 0, 1, 'Lựa chọn') === 1;

function destination(path, { year, term }, extra = {}) {
    return url(path, { nam: year, ky: term, ...extra });
}

const adminPages = new Set(['/lop', '/mon-hoc', '/du-thi', '/diem']);
const adminActions = {
    '/lop/them': async (db, input) => {
        await createClass(db, input);
        return ['/lop', 'Đã thêm lớp.'];
    },
    '/sinh-vien/them': async (db, input) => {
        await saveStudent(db, input, false);
        return ['/lop', 'Đã thêm sinh viên.'];
    },
    '/sinh-vien/sua': async (db, input) => {
        const student = await saveStudent(db, input, true);
        return ['/lop', 'Đã lưu thông tin sinh viên.', student];
    },
    '/sinh-vien/xoa': async (db, input) => {
        const id = studentId(input.get('ma_sv'));
        await deleteStudent(db, id);
        return ['/lop', 'Đã xóa sinh viên ' + id + '.', { id, deleted: true }];
    },
    '/mon-hoc/them': async (db, input) => {
        await saveCourse(db, input, false);
        return ['/mon-hoc', 'Đã thêm môn học.'];
    },
    '/mon-hoc/sua': async (db, input) => {
        await saveCourse(db, input, true);
        return ['/mon-hoc', 'Đã lưu môn học.'];
    },
    '/chuong-trinh/them': async (db, input) => {
        const term = period(input);
        const classId = classField(input);
        await createPlan(db, classId, courseField(input), term);
        return [destination('/chuong-trinh', term, { lop: classId }), 'Đã thêm môn vào kế hoạch.'];
    },
    '/chuong-trinh/huy': async (db, input) => {
        const term = period(input);
        const classId = classField(input);
        await cancelPlan(db, classId, courseField(input), term);
        return [destination('/chuong-trinh', term, { lop: classId }), 'Đã hủy môn trong kế hoạch của lớp.'];
    },
    '/chuong-trinh/ghi-danh': async (db, input) => {
        const term = period(input);
        const classId = classField(input);
        await enrollClass(db, classId, term);
        return [destination('/chuong-trinh', term, { lop: classId }), 'Đã ghi danh theo kế hoạch.'];
    },
    '/dang-ky/xu-ly': async (db, input) => {
        const approved = yesNo(input, 'chap_nhan');
        const record = await decideRequest(db, idField(input), approved);
        return [destination('/dang-ky', record), approved ? 'Đã duyệt đăng ký.' : 'Đã từ chối đăng ký.'];
    },
    '/dang-ky/xu-ly-rut': async (db, input) => {
        const approved = yesNo(input, 'chap_nhan');
        const record = await decideWithdrawal(db, idField(input), approved);
        return [destination('/dang-ky', record), approved ? 'Đã duyệt rút môn.' : 'Đã từ chối yêu cầu rút.'];
    },
    '/du-thi/cap-nhat': async (db, input) => {
        const banned = yesNo(input, 'cam_thi');
        const record = await setExamBan(db, idField(input), banned);
        return [destination('/du-thi', record, { mon: input.get('mon') }), banned ? 'Đã cấm thi.' : 'Đã gỡ cấm thi.'];
    },
    '/diem/luu': async (db, input) => {
        const record = await saveGrades(db, idField(input), input, false);
        return [destination('/diem', record, { mon: record.courseId, dk: record.id }) + '#nhap-diem', 'Đã lưu điểm thành phần.'];
    },
    '/diem/chot': async (db, input) => {
        const record = await saveGrades(db, idField(input), input, true);
        return [destination('/diem', record, { mon: record.courseId }), 'Đã chốt kết quả chính thức.'];
    },
    '/diem/bo-mon': async (db, input) => {
        const term = period(input);
        const subject = courseField(input);
        await recordAbsent(db, studentId(input.get('ma_sv')), subject, term);
        return [destination('/diem', term, { mon: subject }), 'Đã chốt 0 điểm, chưa đạt.'];
    }
};

const studentActions = {
    '/dang-ky/gui': async (db, input, session) => {
        const term = period(input);
        await submitRequest(db, session.studentId, courseField(input), term, input.get('muc_dich'));
        return [destination('/dang-ky', term), 'Đã gửi yêu cầu đăng ký.'];
    },
    '/dang-ky/xin-rut': async (db, input, session) => {
        const record = await requestWithdrawal(db, idField(input), session.studentId);
        return [destination('/dang-ky', record), 'Đã gửi yêu cầu rút môn.'];
    }
};

function page(response, data, status = 200) {
    response.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end(String(layout(data)));
}

function loginPage(response, error = null, status = 200) {
    page(response, { title: 'Đăng nhập', error, view: html`
        <form method="post" action="/dang-nhap" class="panel login">
            <label>Vai trò <select name="role">
                <option value="student">Sinh viên</option>
                <option value="admin">Giáo vụ</option>
            </select></label>
            <label>MSSV <input name="ma_sv" inputmode="numeric" maxlength="8" autocomplete="username"></label>
            <label>Mật khẩu <input name="password" type="password" autocomplete="current-password" required></label>
            ${button('Đăng nhập')}
            <p class="muted">Giáo vụ để trống MSSV.</p>
        </form>` }, status);
}

function redirect(response, location, cookie) {
    const headers = { Location: location };
    if (cookie) headers['Set-Cookie'] = cookie;
    response.writeHead(303, headers);
    response.end();
}

function valueMatches(actual, expected) {
    const digest = value => createHash('sha256').update(value).digest();
    return timingSafeEqual(digest(actual), digest(expected));
}

async function formData(request) {
    if (request.headers['content-type']?.split(';')[0] !== 'application/x-www-form-urlencoded') {
        throw new InputError('Cần gửi dữ liệu từ biểu mẫu.');
    }
    const chunks = [];
    let bytes = 0;
    for await (const chunk of request) {
        bytes += chunk.length;
        if (bytes > 16384) throw new InputError('Biểu mẫu vượt kích thước cho phép.', 413);
        chunks.push(chunk);
    }
    return new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
}

function sessionCookie(id, age, secure) {
    return 'cntn_session=' + id + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + age + (secure ? '; Secure' : '');
}

function backLink(request, origin, current) {
    const candidate = request.headers.referer;
    if (candidate) {
        try {
            const ref = new URL(candidate);
            if (ref.origin === origin && Object.hasOwn(pages, ref.pathname)) {
                return ref.pathname + ref.search;
            }
        } catch {
            // Dùng liên kết mặc định nếu trình duyệt gửi địa chỉ không hợp lệ.
        }
    }
    return Object.hasOwn(pages, current) ? current : '/';
}

export async function startServer(settings) {
    const db = database(settings.mysql);
    try {
        await db.read(connection => connection.select({ faculty: 'l.khoa' },
            'FROM lop l JOIN sinh_vien USING (id_lop) JOIN chuong_trinh USING (id_lop) JOIN dang_ky USING (id_sv) LIMIT 0'));
    } catch (error) {
        if (error.mysqlCode === 1054) {
            throw new Error('CSDL cần được cập nhật. Xem mục Cập nhật CSDL có sẵn trong README.md.', { cause: error });
        }
        throw error;
    }
    const css = await readFile(new URL('../public/style.css', import.meta.url));
    const sessions = new Map();
    const origins = new Map(['127.0.0.1', 'localhost'].map(host => {
        const address = host + ':' + settings.appPort;
        return [address, new URL('http://' + address).origin];
    }));
    if (settings.appPort === 80) {
        origins.set('127.0.0.1', 'http://127.0.0.1');
        origins.set('localhost', 'http://localhost');
    }
    if (settings.publicOrigin) origins.set(settings.publicOrigin.host, settings.publicOrigin.origin);

    async function login(input) {
        const password = input.get('password') ?? '';
        const role = input.get('role');
        if (role === 'admin' && valueMatches(password, settings.adminPassword)) return { role };
        if (role === 'student') {
            const id = input.get('ma_sv')?.trim() ?? '';
            if (/^\d{8}$/.test(id) && valueMatches(password, studentPassword(settings.studentSecret, id))) {
                const [student] = await db.read(connection => getStudents(connection, id));
                if (student) return { role, studentId: id, name: student.name, classId: student.classId };
            }
        }
        return null;
    }

    const server = createServer(async (request, response) => {
        const origin = origins.get(request.headers.host);
        const secure = origin != null && origin === settings.publicOrigin?.origin;
        response.setHeader('Cache-Control', 'no-store');
        response.setHeader('X-Content-Type-Options', 'nosniff');
        response.setHeader('Referrer-Policy', 'same-origin');
        response.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
        const id = request.headers.cookie?.match(/(?:^|;\s*)cntn_session=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1];
        for (const [key, record] of sessions) {
            if (Date.now() > record.expires) sessions.delete(key);
        }
        const session = sessions.get(id);
        let path = '/';
        try {
            if (!origin) throw new InputError('Địa chỉ truy cập chưa được cấu hình.', 400);
            if (secure && request.headers['x-forwarded-proto'] !== 'https') {
                throw new InputError('Hãy mở địa chỉ HTTPS đã cấu hình.', 400);
            }
            const location = new URL(request.url, origin);
            path = location.pathname;
            if (request.method === 'GET' && path === '/style.css') {
                response.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' });
                response.end(css);
                return;
            }
            if (request.method === 'GET' && path === '/dang-nhap') {
                if (session) redirect(response, '/');
                else loginPage(response);
                return;
            }
            if (request.method === 'POST' && request.headers.origin && request.headers.origin !== origin) {
                throw new InputError('Nguồn biểu mẫu không hợp lệ.', 403);
            }
            if (request.method === 'POST' && path === '/dang-nhap') {
                const user = await login(await formData(request));
                if (!user) return loginPage(response, 'Vai trò, MSSV hoặc mật khẩu chưa đúng.', 401);
                sessions.delete(id);
                const key = token();
                sessions.set(key, { ...user, csrf: token(), expires: Date.now() + maxSessionAge * 1000 });
                return redirect(response, '/', sessionCookie(key, maxSessionAge, secure));
            }
            if (!session) return redirect(response, '/dang-nhap');

            if (request.method === 'GET' && Object.hasOwn(pages, path)) {
                if (adminPages.has(path) && session.role !== 'admin') throw new InputError('Chức năng dành cho giáo vụ.', 403);
                const data = await db.read(connection => pages[path](connection, { session, query: location.searchParams, settings }));
                const notice = session.notice;
                delete session.notice;
                return page(response, { ...data, session, current: path, notice });
            }

            if (request.method === 'POST') {
                const input = await formData(request);
                if (input.get('csrf') !== session.csrf) throw new InputError('Phiên biểu mẫu đã hết hạn. Hãy tải lại trang.', 403);
                if (path === '/dang-xuat') {
                    sessions.delete(id);
                    return redirect(response, '/dang-nhap', sessionCookie('', 0, secure));
                }
                const administratorOnly = Object.hasOwn(adminActions, path);
                const studentOnly = Object.hasOwn(studentActions, path);
                if ((administratorOnly && session.role !== 'admin') || (studentOnly && session.role !== 'student')) {
                    throw new InputError('Bạn không có quyền thực hiện thao tác này.', 403);
                }
                const run = administratorOnly ? adminActions[path] : studentOnly ? studentActions[path] : null;
                if (run) {
                    const [to, notice, studentChange] = await db.write(connection => run(connection, input, session));
                    if (studentChange) {
                        for (const [key, active] of sessions) {
                            if (active.studentId !== studentChange.id) continue;
                            if (studentChange.deleted) sessions.delete(key);
                            else {
                                active.name = studentChange.name;
                                active.classId = studentChange.classId;
                            }
                        }
                    }
                    session.notice = notice;
                    return redirect(response, to);
                }
            }

            throw new InputError('Không tìm thấy trang.', 404);
        } catch (error) {
            let status = error.status ?? 500;
            let message = error.message;
            if (error.mysqlCode === 1062) {
                status = 409;
                message = 'Dòng dữ liệu, mã hoặc email này đã tồn tại.';
            } else if (error.mysqlCode === 1451) {
                status = 409;
                message = 'Dữ liệu này đang được dùng, ví dụ thành phần đã có điểm.';
            } else if ([1452, 3819].includes(error.mysqlCode)) {
                status = 400;
                message = 'Dữ liệu tham chiếu hoặc giá trị chưa hợp lệ.';
            }
            if (status === 500) {
                console.error(request.method, path, error.message);
                message = 'Thao tác chưa thực hiện được. Xem chi tiết ở cửa sổ chạy ứng dụng.';
            }
            page(response, { title: 'Thông báo', error: message, session,
                view: anchor('Quay lại', session ? backLink(request, origin, path) : '/dang-nhap') }, status);
        }
    });

    await new Promise((resolveListen, reject) => {
        server.once('error', reject);
        server.listen(settings.appPort, '127.0.0.1', () => {
            server.removeListener('error', reject);
            resolveListen();
        });
    });
    console.log('CNTN K26: http://127.0.0.1:' + settings.appPort);
    return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    try {
        await startServer(config());
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}
