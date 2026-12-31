import { INPUT, QUIET_BUTTON } from '../forms';
import { addMonths, localDate } from '../../../shared/dates';
import { useState } from 'react';

/**
 * Picks a month by one step, from the browser's own picker, or by typing it.
 * @param props - The month shown, as YYYY-MM, and what to do with another one.
 * @param props.month - Month shown, as YYYY-MM.
 * @param props.onPick - Takes another month.
 * @returns The picker.
 */
export function MonthPicker({ month, onPick }: { month: string; onPick: (month: string) => void }) {
    // Firefox and Safari on a computer show a text box, so what is typed is kept until it is a whole month.
    const [typed, setTyped] = useState(month);

    /**
     * Moves by some months.
     * @param months - How many, back when negative.
     */
    const step = (months: number) => {
        const next = addMonths(`${month}-01`, months).slice(0, 7);
        setTyped(next);
        onPick(next);
    };
    /**
     * A button that moves the month.
     * @param months - How far it moves.
     * @param label - Its spoken name.
     * @param sign - What it shows.
     * @returns The button.
     */
    const arrow = (months: number, label: string, sign: string) => (
        <button type="button" aria-label={label} className={QUIET_BUTTON} onClick={() => step(months)}>
            {sign}
        </button>
    );

    return (
        <div className="mb-2 flex shrink-0 items-center gap-1.5 lg:pl-3">
            {arrow(-1, 'Previous month', '‹')}
            <input
                type="month"
                data-test="month"
                aria-label="Month"
                value={typed}
                className={`${INPUT} max-w-48`}
                onChange={(event) => {
                    // An emptied box means this month. It is left empty, so another can be typed.
                    const value = event.target.value || localDate(new Date()).slice(0, 7);

                    setTyped(event.target.value);
                    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) onPick(value);
                }}
                onBlur={() => setTyped(month)}
            />
            {arrow(1, 'Next month', '›')}
        </div>
    );
}
