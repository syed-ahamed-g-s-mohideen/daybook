import type { Form, FormContext } from './formContext';
import type { Note } from '../../../shared/schemas';
import { STICKY_COLORS } from './labels';
import { api } from '../api';
import { changedFields } from '../forms';
import { useState } from 'react';

/**
 * The form for a note: what is typed into it, how it is saved and how it looks.
 * @param form - What every form of the dialog works with.
 * @returns The typed fields, the save and the fields to show.
 */
export function useNoteForm(form: FormContext): Form {
    const { request, isGone, onUpdateMeta, onSaved, onClose } = form;
    // Note draft state
    const noteEdit = request.type === 'note' ? request.editing : undefined;
    const [noteTitle, setNoteTitle] = useState(noteEdit?.title ?? '');
    const [noteBody, setNoteBody] = useState(noteEdit?.body ?? '');
    const [noteColorIdx, setNoteColorIdx] = useState(request.type === 'note' ? request.colorIdx : 0);

    const save = async () => {
        // request.type === 'note'
        if (noteEdit && !isGone) {
            await api(
                `/notes/${noteEdit.id}`,
                'PATCH',
                changedFields(noteEdit, {
                    title: noteTitle.trim(),
                    body: noteBody,
                }),
            );
            onUpdateMeta((m) => ({ ...m, noteColors: { ...m.noteColors, [noteEdit.id]: noteColorIdx } }));
        } else {
            const created = await api<Note>('/notes', 'POST', {
                title: noteTitle.trim(),
                body: noteBody,
                pinned: false,
            });
            onUpdateMeta((m) => ({ ...m, noteColors: { ...m.noteColors, [created.id]: noteColorIdx } }));
        }
        await onSaved();
        onClose();
    };

    return {
        fields: [noteTitle, noteBody, noteColorIdx],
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
                        data-test="note-title"
                        required
                        value={noteTitle}
                        onChange={(e) => setNoteTitle(e.target.value)}
                        placeholder="Quick idea..."
                        className="mt-1 w-full rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1.5 text-sm normal-case text-[var(--ink)]"
                    />
                </label>
                <label
                    className="block text-[11px] font-semibold tracking-wide uppercase"
                    style={{ color: 'var(--ink-muted)' }}
                >
                    Text
                    <textarea
                        name="body"
                        data-test="note-body"
                        rows={4}
                        value={noteBody}
                        onChange={(e) => setNoteBody(e.target.value)}
                        placeholder="Write your sticky note..."
                        className="mt-1 w-full rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1.5 text-sm normal-case text-[var(--ink)]"
                    />
                </label>
                <div>
                    <p className="mb-1.5 text-[11px] font-semibold tracking-wide uppercase text-[var(--ink-muted)]">
                        Sticker Color
                    </p>
                    <div className="flex gap-2">
                        {STICKY_COLORS.map((c, idx) => (
                            <button
                                key={c.name}
                                type="button"
                                data-test={`note-color-${idx}`}
                                aria-label={c.name}
                                aria-pressed={noteColorIdx === idx}
                                title={c.name}
                                className={`h-7 w-7 cursor-pointer rounded-full border-2 ${noteColorIdx === idx ? 'ring-2 ring-offset-2' : ''}`}
                                style={{
                                    background: c.bg,
                                    borderColor: c.border,
                                }}
                                onClick={() => setNoteColorIdx(idx)}
                            />
                        ))}
                    </div>
                </div>
            </div>
        ),
    };
}
