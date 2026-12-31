import { BookDateField } from './BookDateField';
import { BookSelectField } from './BookSelectField';
import { BookTimeField } from './BookTimeField';
import type { Event } from '../../../shared/schemas';
import type { Form, FormContext } from './formContext';
import { api } from '../api';
import { changedFields } from '../forms';
import { useState } from 'react';

/**
 * The form for an event: what is typed into it, how it is saved and how it looks.
 * @param form - What every form of the dialog works with.
 * @returns The typed fields, the save and the fields to show.
 */
export function useEventForm(form: FormContext): Form {
    const { request, today, openDd, setOpenDd, toggleDd, isGone, onSaved, onClose } = form;
    // Event draft state
    const evEdit = request.type === 'ev' ? request.editing : undefined;
    const [evTitle, setEvTitle] = useState(evEdit?.title ?? '');
    const [evDate, setEvDate] = useState(evEdit?.start ?? today);
    const [evTime, setEvTime] = useState(evEdit?.time ?? '');
    const [evEnd, setEvEnd] = useState(evEdit?.end ?? '');
    const [evRepeat, setEvRepeat] = useState<Event['repeat']>(evEdit?.repeat ?? 'none');

    const save = async () => {
        if (evEdit && !isGone) {
            await api(
                `/events/${evEdit.id}`,
                'PATCH',
                changedFields(evEdit, {
                    title: evTitle.trim(),
                    start: evDate,
                    time: evTime || null,
                    repeat: evRepeat,
                    end: (evRepeat !== 'none' && evEnd) || null,
                }),
            );
        } else {
            await api('/events', 'POST', {
                title: evTitle.trim(),
                start: evDate,
                time: evTime || undefined,
                repeat: evRepeat,
                end: (evRepeat !== 'none' && evEnd) || undefined,
            });
        }
        await onSaved();
        onClose();
        return;
    };

    return {
        fields: [evTitle, evDate, evTime, evRepeat, evEnd],
        save,
        body: (
            <div className="space-y-3">
                <label
                    className="block text-[11px] font-semibold tracking-wide uppercase"
                    style={{ color: 'var(--ink-muted)' }}
                >
                    Title
                    <input
                        name="title"
                        data-test="event-title"
                        required
                        value={evTitle}
                        onChange={(e) => setEvTitle(e.target.value)}
                        placeholder="e.g. Design Review"
                        className="mt-1 w-full rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1.5 text-sm normal-case text-[var(--ink)]"
                    />
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                    <BookDateField
                        fieldKey="evDate"
                        label="Date"
                        value={evDate}
                        align="left"
                        openKey={openDd}
                        onToggle={toggleDd}
                        onPick={(iso) => {
                            setEvDate(iso);
                            setOpenDd(null);
                        }}
                    />
                    <BookTimeField
                        fieldKey="evTime"
                        label="Time"
                        value={evTime}
                        openKey={openDd}
                        onToggle={toggleDd}
                        onChange={setEvTime}
                    />
                </div>
                <BookSelectField
                    fieldKey="repeat"
                    label="Repeats"
                    options={[
                        { value: 'none', label: 'None', icon: '🚫' },
                        { value: 'daily', label: 'Daily', icon: '🔁' },
                        { value: 'weekly', label: 'Weekly', icon: '📅' },
                        { value: 'monthly', label: 'Monthly', icon: '🗓️' },
                        { value: 'yearly', label: 'Yearly', icon: '📆' },
                    ]}
                    value={evRepeat}
                    openKey={openDd}
                    onToggle={toggleDd}
                    onPick={(val) => {
                        setEvRepeat(val as Event['repeat']);
                        setOpenDd(null);
                    }}
                />
                {evRepeat !== 'none' && (
                    <BookDateField
                        fieldKey="evEnd"
                        label="Repeat until"
                        value={evEnd}
                        align="left"
                        allowClear
                        openKey={openDd}
                        onToggle={toggleDd}
                        onPick={(iso) => {
                            setEvEnd(iso);
                            setOpenDd(null);
                        }}
                    />
                )}
            </div>
        ),
    };
}
