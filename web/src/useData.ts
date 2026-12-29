import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

/**
 * Loads one API address and runs changes against it. It loads again when the person comes back to the
 * window, because another one may have changed the data.
 * @param path - Path after "/api".
 * @returns The data once it has loaded, the last failure and a way to make a change and load again.
 */
export function useData<T>(path: string) {
    const [loaded, setLoaded] = useState<{ path: string; data: T }>();
    const [error, setError] = useState('');

    const latest = useRef(0);

    const load = useCallback(() => {
        // Answers can arrive out of order, so only the newest request may change the page.
        const request = ++latest.current;
        return api<T>(path)
            .then((data) => {
                if (request !== latest.current) return;
                setLoaded({ path, data });
                setError('');
            })
            .catch((failure: Error) => {
                if (request !== latest.current) return;
                setError(failure.message);
                // What another address answered must not stay under the new one.
                setLoaded((last) => (last?.path === path ? last : undefined));
            });
    }, [path]);

    const currentLoad = useRef(load);

    useEffect(() => {
        currentLoad.current = load;
        const again = () => void load();

        again();
        window.addEventListener('focus', again);
        return () => window.removeEventListener('focus', again);
    }, [load]);

    const reload = useCallback(() => currentLoad.current(), []);

    /**
     * Makes a change, then loads again. A refused change loads again too, to show what is really saved.
     * @param change - What to do.
     * @returns Whether it worked.
     */
    const run = async (change: () => Promise<unknown>) => {
        setError('');
        let refusal = '';
        try {
            await change();
        } catch (failure) {
            refusal = (failure as Error).message;
        }
        await reload();
        if (refusal) setError(refusal);
        return !refusal;
    };

    return { data: loaded?.data, error, run, reload };
}
