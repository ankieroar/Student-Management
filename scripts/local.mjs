import { mkdir, mkdtemp, readFile, realpath, rm, rmdir, symlink, unlink, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { config, defaultRanks, project } from '../src/config.mjs';
import { runMysqlBatch } from '../src/db.mjs';

const directory = resolve(process.env.CNTN_LOCAL_DIR || join(project, '.local'));
const data = join(directory, 'mysql');
const envFile = join(directory, 'app.env');
const rootFile = join(directory, 'root-password');
const log = join(directory, 'mysql.log');
const initialized = join(data, 'mysql.ibd');
const seeded = join(directory, 'seeded');
const gradesSeeded = join(directory, 'diem-mau-ky1');
const mysqlServer = process.env.CNTN_MYSQLD_BIN || 'mysqld';
const secret = () => randomBytes(24).toString('hex');

function launch(args, cwd) {
    const child = spawn(mysqlServer, args, { cwd, stdio: 'ignore', windowsHide: true });
    let launchError;
    child.on('error', error => { launchError = error; });
    const exit = new Promise(resolveExit => child.once('close', code => resolveExit({ code, launchError })));
    return { child, exit, get error() { return launchError; } };
}

async function workingDirectory() {
    await mkdir(directory, { recursive: true, mode: 0o700 });
    if (process.platform !== 'win32' || /^[\x20-\x7e]+$/.test(directory)) {
        return { path: directory, cleanup: async () => {} };
    }
    // MySQL trên Windows có thể cần đường dẫn ASCII khi tạo tiến trình.
    // Junction chỉ là tên tạm dẫn đến cùng thư mục .local của dự án.
    const temporary = await mkdtemp(join(tmpdir(), 'cntn-k26-'));
    const link = join(temporary, 'data');
    try {
        await symlink(directory, link, 'junction');
    } catch (error) {
        await rmdir(temporary);
        throw error;
    }
    return { path: link, cleanup: async () => {
        await unlink(link);
        await rmdir(temporary);
    } };
}

async function prepareLocal(work, initFile) {
    if (!existsSync(envFile)) {
        await writeFile(envFile, [
            'MYSQL_HOST=127.0.0.1',
            'MYSQL_PORT=33306',
            'MYSQL_USER=cntn_app',
            'MYSQL_PASSWORD=' + secret(),
            'APP_PORT=3000',
            'ADMIN_PASSWORD=' + secret(),
            'STUDENT_SECRET=' + secret(),
            'XEP_LOAI_KY="' + defaultRanks + '"'
        ].join('\n') + '\n', { flag: 'wx', mode: 0o600 });
    }
    if (!existsSync(rootFile)) {
        await writeFile(rootFile, secret(), { flag: 'wx', mode: 0o600 });
    }

    const settings = config(envFile, {
        MYSQL_BIN: process.env.CNTN_MYSQL_BIN,
        APP_PUBLIC_ORIGIN: process.env.APP_PUBLIC_ORIGIN
    });
    const rootPassword = (await readFile(rootFile, 'utf8')).trim();
    if (!/^[a-f0-9]{48}$/.test(rootPassword) || !/^[a-f0-9]{48}$/.test(settings.mysql.password) ||
        settings.mysql.host !== '127.0.0.1' || settings.mysql.user !== 'cntn_app') {
        throw new Error('Cấu hình MySQL riêng không hợp lệ.');
    }
    const root = { ...settings.mysql, user: 'root', password: rootPassword, database: null };
    const args = ['--no-defaults', '--datadir=' + join(work, 'mysql'), '--log-error=' + join(work, 'mysql.log'),
        '--skip-log-bin', '--innodb-redo-log-capacity=33554432'];
    if (!existsSync(initialized)) {
        await mkdir(data, { recursive: true });
        console.log('Đang khởi tạo MySQL riêng cho lớp 26CTT1TN...');
        const { code, launchError } = await launch([...args, '--initialize-insecure'], work).exit;
        if (launchError) throw launchError;
        if (code !== 0) throw new Error('Khởi tạo MySQL thất bại. Xem ' + log);
    }
    await writeFile(initFile, [
        "ALTER USER 'root'@'localhost' IDENTIFIED BY '" + rootPassword + "';",
        "CREATE USER IF NOT EXISTS 'cntn_app'@'127.0.0.1' IDENTIFIED BY '" + settings.mysql.password + "';",
        "ALTER USER 'cntn_app'@'127.0.0.1' IDENTIFIED BY '" + settings.mysql.password + "';",
        "GRANT SELECT, INSERT, UPDATE, DELETE ON cntn_k26.* TO 'cntn_app'@'127.0.0.1';"
    ].join('\n') + '\n', { mode: 0o600 });

    return { settings, root, args };
}

async function waitForDatabase(mysql, root, pidFile) {
    let lastError;
    for (let attempt = 0; attempt < 40; attempt++) {
        if (mysql.error) throw mysql.error;
        if (mysql.child.exitCode !== null) break;
        try {
            const [directoryInUse, serverPidFile] = (await runMysqlBatch(root, 'SELECT @@datadir, @@pid_file;\n')).split('\t');
            if (await realpath(directoryInUse) !== await realpath(data) ||
                await realpath(serverPidFile) !== await realpath(pidFile)) {
                throw new Error('Cổng đang trỏ đến MySQL khác.');
            }
            return;
        } catch (error) {
            lastError = error;
            await delay(250);
        }
    }
    throw new Error('MySQL chưa sẵn sàng. Xem ' + log, { cause: lastError });
}

async function local() {
    const work = await workingDirectory();
    const runId = secret();
    const initFile = join(work.path, 'mysql-init-' + runId + '.sql');
    const pidFile = join(work.path, 'mysql-' + runId + '.pid');
    try {
        await runLocal(work.path, initFile, pidFile);
    } finally {
        await rm(initFile, { force: true });
        await work.cleanup();
    }
}

async function prepareSchema(root) {
    const apply = async file => runMysqlBatch(root, await readFile(join(project, 'sql', file), 'utf8'));
    const needsSeed = !existsSync(seeded);
    if (needsSeed) {
        console.log('Đang tạo 8 bảng và nạp dữ liệu mẫu...');
        await apply('01_schema.sql');
    }
    const idForeignKeys = await runMysqlBatch(root, `SELECT COUNT(*)
        FROM information_schema.referential_constraints
        WHERE constraint_schema = 'cntn_k26'
          AND constraint_name IN ('fk_sinh_vien_lop_id', 'fk_chuong_trinh_lop_id', 'fk_dang_ky_sv_id');`);
    if (idForeignKeys !== '3') {
        console.log('Đang chuyển khóa chính sang id_lop và id_sv...');
        await apply('04_doi_khoa_chinh.sql');
    }
    const hasSchoolColumn = await runMysqlBatch(root, `SELECT COUNT(*)
        FROM information_schema.columns
        WHERE table_schema = 'cntn_k26' AND table_name = 'lop' AND column_name = 'truong';`);
    if (hasSchoolColumn === '1') {
        console.log('Đang chuyển thông tin lớp từ trường sang khoa...');
        await apply('05_doi_truong_thanh_khoa.sql');
    }
    if (needsSeed) {
        await apply('02_seed.sql');
        await writeFile(seeded, 'cntn_k26\n');
    }
}

async function runLocal(work, initFile, pidFile) {
    const { settings, root, args } = await prepareLocal(work, initFile);
    const mysql = launch([...args, '--bind-address=127.0.0.1', '--mysqlx=OFF',
        '--port=' + settings.mysql.port, '--init-file=' + initFile, '--pid-file=' + pidFile], work);
    let ready = false;
    let server;
    let stopping = false;
    const stop = async () => {
        if (stopping) return;
        stopping = true;
        server?.close();
        if (ready && mysql.child.exitCode === null) {
            try {
                await runMysqlBatch(root, 'SHUTDOWN;\n');
            } catch {
                mysql.child.kill();
            }
        } else if (mysql.child.exitCode === null) {
            mysql.child.kill();
        }
        await mysql.exit;
    };
    const stopOnSignal = () => { void stop(); };
    process.on('SIGINT', stopOnSignal);
    process.on('SIGTERM', stopOnSignal);

    try {
        await waitForDatabase(mysql, root, pidFile);
        ready = true;
        await prepareSchema(root);
        if (!existsSync(gradesSeeded)) {
            await runMysqlBatch(settings.mysql, await readFile(join(project, 'sql', '03_diem_mau_ky1.sql'), 'utf8'));
            await writeFile(gradesSeeded, 'cntn_k26\n');
        }
        await rm(initFile, { force: true });
        const { startServer } = await import('../src/server.mjs');
        server = await startServer(settings);
        const result = await mysql.exit;
        if (!stopping) throw new Error('MySQL đã dừng. Xem ' + log, { cause: result.launchError });
    } finally {
        await stop();
        process.off('SIGINT', stopOnSignal);
        process.off('SIGTERM', stopOnSignal);
    }
}

local().catch(error => {
    console.error(error.message);
    if (error.code === 'ENOENT' || error.cause?.code === 'ENOENT') {
        console.error('Kiểm tra mysqld và mysql trong PATH. Xem README.md.');
    }
    process.exitCode = 1;
});
