import { existsSync, readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

export const project = fileURLToPath(new URL('../', import.meta.url));
export const defaultRanks = '9:Xuất sắc;8:Giỏi;7:Khá;5:Trung bình;0:Yếu';

export function config(file = join(project, '.env'), overrides = process.env) {
    const values = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {};
    const get = (key, fallback = '') => overrides[key] ?? values[key] ?? fallback;

    const port = (key, fallback) => {
        const value = Number(get(key, fallback));
        if (!Number.isInteger(value) || value < 1 || value > 65535) {
            throw new Error(key + ' phải là số cổng từ 1 đến 65535.');
        }
        return value;
    };
    const required = (key) => {
        const value = get(key);
        if (!value || value === 'CHANGE_ME') {
            throw new Error('Cần thiết lập ' + key + ' trong cấu hình. Xem README.md.');
        }
        return value;
    };

    const rankConfig = get('XEP_LOAI_KY').trim();
    const ranks = rankConfig ? rankConfig.split(';').map(entry => {
        const [minimum, name] = entry.split(':').map(field => field.trim());
        const score = Number(minimum);
        if (!minimum || !name || !Number.isFinite(score) || score < 0 || score > 10) {
            throw new Error('XEP_LOAI_KY có mục không hợp lệ.');
        }
        return { minimum: score, name };
    }).sort((a, b) => b.minimum - a.minimum) : [];
    if (ranks.length && (ranks.at(-1).minimum !== 0 ||
        new Set(ranks.map(rank => rank.minimum)).size !== ranks.length)) {
        throw new Error('XEP_LOAI_KY phải có ngưỡng 0 và các ngưỡng phải khác nhau.');
    }

    const publicAddress = get('APP_PUBLIC_ORIGIN').trim();
    const publicOrigin = URL.canParse(publicAddress) ? new URL(publicAddress) : null;
    if (publicAddress && (!publicOrigin || publicOrigin.protocol !== 'https:' ||
        publicOrigin.username || publicOrigin.password || publicOrigin.pathname !== '/' ||
        publicOrigin.search || publicOrigin.hash ||
        ['127.0.0.1', 'localhost'].includes(publicOrigin.hostname))) {
        throw new Error('APP_PUBLIC_ORIGIN phải là địa chỉ HTTPS của tên miền, ví dụ https://sinhvien.example.com.');
    }

    return {
        appPort: port('APP_PORT', '3000'),
        publicOrigin,
        adminPassword: required('ADMIN_PASSWORD'),
        studentSecret: required('STUDENT_SECRET'),
        ranks,
        mysql: {
            bin: get('MYSQL_BIN', 'mysql'),
            host: get('MYSQL_HOST', '127.0.0.1'),
            port: port('MYSQL_PORT', '3306'),
            user: get('MYSQL_USER', 'cntn_app'),
            password: required('MYSQL_PASSWORD'),
            database: 'cntn_k26'
        }
    };
}

export function studentPassword(secret, studentId) {
    return createHmac('sha256', secret).update(studentId).digest('base64url').slice(0, 20);
}
