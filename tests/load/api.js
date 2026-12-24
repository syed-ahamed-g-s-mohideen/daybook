import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:4340';

export const options = {
    stages: [
        { duration: '10s', target: 20 },
        { duration: '30s', target: 20 },
        { duration: '10s', target: 0 },
    ],
    thresholds: {
        http_req_failed: ['rate<0.01'],
        http_req_duration: ['p(95)<500'],
        // A failed check does not fail a run without a threshold.
        checks: ['rate>0.99'],
    },
};

/**
 * @returns A value that keeps this run's workspaces apart from those of earlier runs.
 */
export function setup() {
    return { runId: Date.now().toString(36) };
}

/**
 * One person records money and a task, reads them back and clears the workspace.
 * Requests run one after another, so nothing writes to the same workspace at once.
 */
export default function ({ runId }) {
    // k6 empties its cookie jar after each iteration, so the cookie goes with every request.
    const cookies = { workspace: `load-${runId}-${__VU}` };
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
