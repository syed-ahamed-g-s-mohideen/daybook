import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:4350';

export const options = {
    setupTimeout: '120s',
    scenarios: {
        write_cycle: {
            executor: 'ramping-vus',
            stages: [
                { duration: '10s', target: 15 },
                { duration: '25s', target: 15 },
                { duration: '10s', target: 0 },
            ],
            exec: 'writeCycle',
        },
        heavy_reads: {
            executor: 'constant-vus',
            vus: 5,
            duration: '35s',
            exec: 'heavyReads',
        },
    },
    thresholds: {
        http_req_failed: ['rate<0.01'],
        checks: ['rate>0.99'],
        'http_req_duration{name:POST /accounts}': ['p(95)<250'],
        'http_req_duration{name:POST /transactions}': ['p(95)<250'],
        'http_req_duration{name:GET /accounts}': ['p(95)<250'],
        'http_req_duration{name:GET /summary/month}': ['p(95)<300'],
        'http_req_duration{name:GET /today}': ['p(95)<300'],
        'http_req_duration{name:GET /accounts (heavy)}': ['p(95)<500'],
        'http_req_duration{name:GET /summary/year (heavy)}': ['p(95)<600'],
        'http_req_duration{name:GET /today (heavy)}': ['p(95)<500'],
    },
};

// The Admin signs in once, and every virtual user sends that session.
function signIn() {
    const answer = http.post(`${BASE_URL}/api/auth/login`, JSON.stringify({ username: 'Admin', password: 'Admin' }), {
        headers: { 'Content-Type': 'application/json' },
    });
    if (answer.status !== 200) throw new Error(`sign in failed: ${answer.status}`);
    return answer.cookies.session[0].value;
}

export function setup() {
    const session = signIn();
    const runId = Date.now().toString(36);
    const heavyWorkspace = `load-heavy-${runId}`;
    const headers = { 'Content-Type': 'application/json' };
    const cookies = { workspace: heavyWorkspace, session };
    const today = new Date().toISOString().slice(0, 10);
    const year = today.slice(0, 4);

    const acc = http.post(
        `${BASE_URL}/api/accounts`,
        JSON.stringify({ name: 'Heavy account', type: 'bank', opening: 5000000 }),
        { cookies, headers },
    );
    const accountId = acc.json('id');

    // Seed 50 recurring bills and 2,000 transactions into the heavy-read workspace.
    for (let i = 0; i < 50; i++) {
        http.post(
            `${BASE_URL}/api/recurring`,
            JSON.stringify({
                name: `Bill ${i}`,
                kind: 'expense',
                amount: 1000 + i * 10,
                accountId,
                category: 'utilities',
                every: 'monthly',
                start: `${year}-01-01`,
            }),
            { cookies, headers },
        );
    }

    for (let i = 0; i < 2000; i++) {
        const month = String((i % 12) + 1).padStart(2, '0');
        const day = String((i % 28) + 1).padStart(2, '0');
        http.post(
            `${BASE_URL}/api/transactions`,
            JSON.stringify({
                date: `${year}-${month}-${day}`,
                kind: i % 10 === 0 ? 'income' : 'expense',
                amount: 1000 + (i % 500),
                accountId,
                category: i % 10 === 0 ? 'salary' : 'food',
                note: `Seeded ${i}`,
            }),
            { cookies, headers },
        );
    }

    return { runId, heavyWorkspace, year, today, session };
}

/**
 * One person records money and a task, reads them back and clears the workspace.
 * @param data - Setup output with run id.
 */
export function writeCycle({ runId, session }) {
    const cookies = { workspace: `load-${runId}-${__VU}`, session };
    const params = (name) => ({ cookies, headers: { 'Content-Type': 'application/json' }, tags: { name } });
    const get = (path, name) => http.get(`${BASE_URL}/api${path}`, params(name));
    const post = (path, body) => http.post(`${BASE_URL}/api${path}`, JSON.stringify(body), params(`POST ${path}`));
    const today = new Date().toISOString().slice(0, 10);

    const account = post('/accounts', { name: 'Load account', type: 'bank', opening: 100000 });
    if (check(account, { 'account created': (r) => r.status === 201 })) {
        const accountId = account.json('id');

        const purchase = post('/transactions', {
            date: today,
            kind: 'expense',
            amount: 2500,
            accountId,
            category: 'food',
            note: 'Load purchase',
        });
        check(purchase, { 'purchase created': (r) => r.status === 201 });

        const task = post('/todos', { title: 'Load task', priority: 'normal', done: false });
        check(task, { 'task created': (r) => r.status === 201 });

        check(get('/accounts', 'GET /accounts'), {
            'balance is lowered by the purchase': (r) =>
                r.status === 200 && r.json().some((item) => item.id === accountId && item.balance === 97500),
        });
        check(get(`/summary/month?month=${today.slice(0, 7)}`, 'GET /summary/month'), {
            'month summary counts the purchase': (r) => r.status === 200 && r.json('expense') === 2500,
        });
        check(get(`/today?date=${today}`, 'GET /today'), {
            'today shows the spending': (r) => r.status === 200 && r.json('spent') === 2500,
        });
    }

    const cleared = http.del(`${BASE_URL}/api/data`, null, params('DELETE /data'));
    check(cleared, { 'workspace cleared': (r) => r.status === 204 });

    sleep(1);
}

/**
 * Measures summaries over a large workspace.
 * @param data - Setup output with heavy workspace id and current year/date.
 */
export function heavyReads({ heavyWorkspace, year, today, session }) {
    const cookies = { workspace: heavyWorkspace, session };
    const params = (name) => ({ cookies, tags: { name } });

    check(http.get(`${BASE_URL}/api/accounts`, params('GET /accounts (heavy)')), {
        'heavy accounts returned': (r) => r.status === 200 && r.json().length === 1,
    });
    check(http.get(`${BASE_URL}/api/summary/year?year=${year}`, params('GET /summary/year (heavy)')), {
        'heavy year summary returned': (r) => r.status === 200 && r.json('months').length === 12,
    });
    check(http.get(`${BASE_URL}/api/today?date=${today}`, params('GET /today (heavy)')), {
        'heavy today returned': (r) => r.status === 200 && r.json('empty') === false,
    });

    sleep(0.5);
}

/**
 * Removes what was put into the heavy workspace.
 * @param data - Setup output with heavy workspace id.
 */
export function teardown({ heavyWorkspace, session }) {
    http.del(`${BASE_URL}/api/data`, null, { cookies: { workspace: heavyWorkspace, session } });
}

/**
 * Saves the k6 summary as JSON so CI can upload it as an artifact.
 * @param data - k6 end-of-test summary object.
 * @returns Map of output filenames to content.
 */
export function handleSummary(data) {
    return {
        'test-results/k6-summary.json': JSON.stringify(data, null, 2),
    };
}
