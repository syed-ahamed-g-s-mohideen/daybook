import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

/**
 * Loads one API address and runs changes against it.
 * @param path - Path after "/api".
 * @returns The data, the last failure and a way to make a change and load again.
 */
export function useData<T>(path: string) {
    const [data, setData] = useState<T>();
    const [error, setError] = useState('');

    const latest = useRef(0);

    const load = useCallback(() => {
        // Answers can arrive out of order, so only the newest request may change the page.
        const request = ++latest.current;
        return api<T>(path)
            .then((answer) => {
                if (request !== latest.current) return;
                setData(() => answer);
                setError('');
            })
            .catch((failure: Error) => {
                if (request === latest.current) setError(failure.message);
            });
    }, [path]);

    useEffect(() => void load(), [load]);

    /**
     * Makes a change, then loads again.
     * @param change - What to do.
     * @returns Whether it worked.
     */
    const run = async (change: () => Promise<unknown>) => {
        setError('');
        try {
            await change();
        } catch (failure) {
            setError((failure as Error).message);
            return false;
        }
        await load();
        return true;
    };

    return { data, error, run, load };
}
