class Markup {
    constructor(value) { this.value = value; }
    toString() { return this.value; }
}

function content(value) {
    if (value instanceof Markup) return value.value;
    if (Array.isArray(value)) return value.map(content).join('');
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
}

export function html(strings, ...values) {
    return new Markup(strings.reduce((result, part, index) => result + part + content(values[index]), ''));
}

export function url(path, parameters = {}) {
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries(parameters)) {
        if (value != null && value !== '') query.set(name, value);
    }
    return query.size ? path + '?' + query : path;
}

export const hidden = (name, value) => html`<input type="hidden" name="${name}" value="${value}">`;
export const anchor = (label, href) => html`<a href="${href}">${label}</a>`;
export const button = label => html`<button type="submit">${label}</button>`;

export function form(session, action, fields, classes = 'fields') {
    return html`<form method="post" action="${action}" class="${classes}">
        ${hidden('csrf', session.csrf)}${fields}
    </form>`;
}

export function option(value, label, selected) {
    return html`<option value="${value}"${String(value) === String(selected) ? html` selected` : ''}>${label}</option>`;
}

export function table(headers, rows, empty = 'Chưa có dữ liệu.') {
    if (!rows.length) return html`<p class="muted">${empty}</p>`;
    return html`<div class="table-wrap"><table>
        <thead><tr>${headers.map(head => html`<th scope="col">${head}</th>`)}</tr></thead>
        <tbody>${rows.map(row => html`<tr>${row.map(cell => html`<td>${cell}</td>`)}</tr>`)}</tbody>
    </table></div>`;
}

export function layout({ title, view, session, current, notice, error }) {
    const admin = session?.role === 'admin';
    const menus = [
        ['/', 'Trang chủ'],
        ...(admin ? [['/lop', 'Lớp và sinh viên'], ['/mon-hoc', 'Môn học']] : []),
        ['/chuong-trinh', 'Chương trình'],
        ['/dang-ky', 'Đăng ký'],
        ...(admin ? [['/du-thi', 'Dự thi'], ['/diem', 'Nhập điểm']] : []),
        ['/bang-diem', 'Bảng điểm'],
        ['/ten-dang-nhap', 'Tên đăng nhập']
    ];

    return html`<!doctype html>
    <html lang="vi">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>${title} | Quản lý sinh viên</title>
        <link rel="stylesheet" href="/style.css">
    </head>
    <body>
        <header class="top">
            <div class="header-line">
                <strong>Quản lý sinh viên</strong>
                ${session ? html`<div class="account">
                    <span>${admin ? 'Giáo vụ' : session.name + ' · ' + session.studentId}</span>
                    ${form(session, '/dang-xuat', button('Đăng xuất'), 'inline')}
                </div>` : ''}
            </div>
            ${session ? html`<nav aria-label="Chức năng">${menus.map(([to, label]) => html`
                <a href="${to}"${current === to ? html` aria-current="page"` : ''}>${label}</a>`)}</nav>` : ''}
        </header>
        <main>
            <h1>${title}</h1>
            ${notice ? html`<p class="notice" role="status">${notice}</p>` : ''}
            ${error ? html`<p class="error" role="alert">${error}</p>` : ''}
            ${view}
        </main>
    </body>
    </html>`;
}
