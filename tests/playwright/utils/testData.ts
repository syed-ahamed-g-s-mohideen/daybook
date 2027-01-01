export const TODAY = '2026-06-10'; // mid-month, so the sample rent and music both fall in it
export const NOW = `${TODAY}T09:00:00Z`; // the browser clock is held here

/**
 * Events of the fixed day, one for each hour from eight in the morning.
 * @param count - How many, up to sixteen.
 * @returns The events, in order.
 */
export const eventsOfToday = (count: number) =>
    Array.from({ length: count }, (_, index) => ({
        title: `Event ${index + 1}`,
        start: TODAY,
        time: `${String(index + 8).padStart(2, '0')}:00`,
        repeat: 'none',
    }));
