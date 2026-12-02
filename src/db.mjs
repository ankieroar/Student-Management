import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline';

function startClient(settings) {
    const args = [
        '--no-defaults', '--no-login-paths', '--protocol=TCP', '--default-character-set=utf8mb4',
        '--batch', '--raw', '--skip-column-names', '--unbuffered', '--skip-reconnect',
        '--binary-mode', '--local-infile=0', '--connect-timeout=3',
        '--host=' + settings.host, '--port=' + settings.port, '--user=' + settings.user
    ];
    if (settings.database) args.push('--database=' + settings.database);

    return spawn(settings.bin, args, {
        env: { ...process.env, MYSQL_PWD: settings.password },
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true
    });
}

function clientExit(child, timeout) {
    let stderr = '';
    let spawnError;
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-4000); });
    child.on('error', error => { spawnError = error; });
    child.stdin.on('error', () => {});
    const timer = setTimeout(() => child.kill(), timeout).unref();
    return new Promise(resolve => child.once('close', code => {
        clearTimeout(timer);
        if (code === 0) return resolve(null);
        const error = new Error(stderr.trim() || spawnError?.message || 'MySQL đã ngắt kết nối.');
        error.mysqlCode = Number(stderr.match(/ERROR (\d+)/)?.[1]);
        resolve(error);
    }));
}

export async function runMysqlBatch(settings, sql) {
    const child = startClient(settings);
    const finished = clientExit(child, 30000);
    child.stdout.setEncoding('utf8');
    let output = '';
    child.stdout.on('data', chunk => { output += chunk; });
    child.stdin.end(sql, 'utf8');
    const error = await finished;
    if (error) throw error;
    return output.trim();
}

// Tham số chuỗi được mã hóa hex trước khi gán cho biến MySQL.
// MySQL thực thi truy vấn với PREPARE và EXECUTE USING trên cùng kết nối.
function literal(value) {
    if (value === null) return 'NULL';
    if (Number.isSafeInteger(value)) return String(value);
    if (typeof value === 'string') {
        return "CONVERT(X'" + Buffer.from(value, 'utf8').toString('hex') + "' USING utf8mb4)";
    }
    throw new TypeError('Kiểu tham số SQL không hợp lệ.');
}

function prepared(sql, parameters) {
    if (!parameters.length) return sql + ';';
    const variables = parameters.map((_, index) => '@cntn_p' + index);
    const assignments = variables.map((variable, index) => variable + ' = ' + literal(parameters[index]));
    return [
        'SET @cntn_sql = ' + literal(sql) + ', ' + assignments.join(', ') + ';',
        'PREPARE cntn_stmt FROM @cntn_sql;',
        'EXECUTE cntn_stmt USING ' + variables.join(', ') + ';',
        'DEALLOCATE PREPARE cntn_stmt;'
    ].join('\n');
}

async function withConnection(settings, action) {
    const child = startClient(settings);
    const finished = clientExit(child, 30000);
    const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
    const stream = lines[Symbol.asyncIterator]();

    async function execute(sql, parameters = []) {
        const end = randomUUID();
        child.stdin.write(prepared(sql, parameters) + "\nSELECT '" + end + "';\n", 'utf8');
        const result = [];
        for (;;) {
            const line = await stream.next();
            if (line.done) throw (await finished) ?? new Error('MySQL đã đóng kết nối.');
            if (line.value === end) return result;
            result.push(line.value);
        }
    }

    // Các biểu thức cột và mệnh đề là SQL trong mã nguồn. Giá trị từ form đi qua parameters.
    async function select(fields, clause = '', parameters = []) {
        const keys = Object.entries(fields).map(([field, expression]) => "'" + field + "', " + expression);
        const result = await execute('SELECT JSON_OBJECT(' + keys.join(', ') + ') ' + clause, parameters);
        return result.map(line => JSON.parse(line));
    }

    try {
        return await action({ execute, select });
    } finally {
        child.stdin.end();
        await finished;
        lines.close();
    }
}

export function database(mysql) {
    return {
        read: action => withConnection(mysql, action),
        write: action => withConnection(mysql, async connection => {
            // Các thao tác ghi của ứng dụng được tuần tự hóa để duyệt, hủy và chốt không ghi đè nhau.
            const [lock] = await connection.select({ acquired: "GET_LOCK('cntn_k26.write', 5)" });
            if (lock.acquired !== 1) {
                throw Object.assign(new Error('Đang có thao tác cập nhật. Hãy thử lại.'), { status: 503 });
            }
            await connection.execute('START TRANSACTION');
            const value = await action(connection);
            await connection.execute('COMMIT');
            // Đóng kết nối sẽ giải phóng khóa và rollback nếu chưa COMMIT.
            return value;
        })
    };
}
