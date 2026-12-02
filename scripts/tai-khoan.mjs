import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { config, project, studentPassword } from '../src/config.mjs';

try {
    const [, , account, mode] = process.argv;
    const localEnv = join(resolve(process.env.CNTN_LOCAL_DIR || join(project, '.local')), 'app.env');
    const manual = mode === '--manual' || !existsSync(localEnv);
    const settings = manual ? config() : config(localEnv, {});
    if (account === 'giao-vu') {
        console.log('Vai trò: Giáo vụ');
        console.log('Mật khẩu: ' + settings.adminPassword);
    } else {
        if (!/^\d{8}$/.test(account ?? '')) throw new Error('Nhập MSSV 8 chữ số hoặc giao-vu.');
        console.log('Vai trò: Sinh viên');
        console.log('MSSV: ' + account);
        console.log('Mật khẩu: ' + studentPassword(settings.studentSecret, account));
    }
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
