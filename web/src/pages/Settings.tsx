import { useContext, useState } from 'react';
import { localDate } from '../../../shared/dates';
import { CURRENCIES, type Currency } from '../../../shared/money';
import { api } from '../api';
import { Card, CurrencyContext, Field, Page, QUIET } from '../ui';

/**
 * @returns Currency, sample data and starting over.
 */
export function SettingsPage() {
    const { currency, reload } = useContext(CurrencyContext);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    /**
     * @param change - What to do.
     * @param done - What to say when it worked.
     */
    const run = async (change: () => Promise<unknown>, done: string) => {
        setError('');
        setMessage('');
        try {
            await change();
            await reload();
            setMessage(done);
        } catch (failure) {
            setError((failure as Error).message);
        }
    };

    return (
        <Page title="Settings" error={error}>
            <p role="status" data-test="status" className="mb-3 text-sm">
                {message}
            </p>
            <Card title="Currency" test="currency">
                <div className="max-w-48">
                    <Field label="Currency of your amounts">
                        <select
                            data-test="currency-select"
                            aria-describedby="currency-note"
                            value={currency}
                            onChange={(event) => {
                                const value = event.target.value as Currency;
                                void run(() => api('/settings', 'PUT', { currency: value }), 'Currency saved');
                            }}
                        >
                            {CURRENCIES.map((value) => (
                                <option key={value}>{value}</option>
                            ))}
                        </select>
                    </Field>
                </div>
                <p id="currency-note" className="mt-2 text-sm text-[var(--ink-muted)]">
                    Amounts are not converted.
                </p>
            </Card>
            <Card title="Your data" test="data">
                <div className="flex gap-2">
                    <button
                        type="button"
                        className={QUIET}
                        onClick={() => {
                            if (window.confirm('Replace everything you have added with sample data?'))
                                void run(
                                    () => api(`/data/sample?date=${localDate(new Date())}&replace=true`, 'POST'),
                                    'Sample data loaded',
                                );
                        }}
                    >
                        Replace with sample data
                    </button>
                    <button
                        type="button"
                        className={QUIET}
                        onClick={() => {
                            if (window.confirm('Delete everything you have added?'))
                                void run(() => api('/data', 'DELETE'), 'Everything was deleted');
                        }}
                    >
                        Delete everything
                    </button>
                </div>
            </Card>
        </Page>
    );
}
