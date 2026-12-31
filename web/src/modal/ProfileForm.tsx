import type { Form, FormContext } from './formContext';
import { PROFILE_ICONS } from '../profiles';
import { useState } from 'react';

/**
 * The form for a new profile: what is typed into it, how it is saved and how it looks.
 * @param form - What every form of the dialog works with.
 * @returns The typed fields, the save and the fields to show.
 */
export function useProfileForm(form: FormContext): Form {
    const { setError, onCreateProfile, onClose } = form;
    // Profile draft state
    const [profName, setProfName] = useState('');
    const [profIcon, setProfIcon] = useState('📔');

    const save = async () => {
        const trimmed = profName.trim();
        if (!trimmed) {
            setError('Enter a profile name.');
            return;
        }
        onCreateProfile(trimmed, profIcon);
        onClose();
        return;
    };

    return {
        fields: [profName, profIcon],
        save,
        body: (
            <div className="space-y-3.5">
                <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                    Each profile keeps its own separate ledger, schedule, tasks, and sticky notes.
                </p>
                <div>
                    <p className="mb-1.5 text-[11px] font-semibold tracking-wide uppercase text-[var(--ink-muted)]">
                        Choose Icon
                    </p>
                    <div className="grid grid-cols-6 gap-1.5">
                        {PROFILE_ICONS.map((ic) => (
                            <button
                                key={ic}
                                type="button"
                                data-test={`profile-icon-${ic}`}
                                aria-label={`Choose icon ${ic}`}
                                aria-pressed={profIcon === ic}
                                className="flex h-9 cursor-pointer items-center justify-center rounded-xl border text-base"
                                style={
                                    profIcon === ic
                                        ? {
                                              background: 'var(--accent-soft)',
                                              borderColor: 'var(--accent)',
                                          }
                                        : {
                                              background: 'var(--paper-card)',
                                              borderColor: 'var(--paper-border)',
                                          }
                                }
                                onClick={() => setProfIcon(ic)}
                            >
                                {ic}
                            </button>
                        ))}
                    </div>
                </div>
                <label
                    className="block text-[11px] font-semibold tracking-wide uppercase"
                    style={{ color: 'var(--ink-muted)' }}
                >
                    Profile Name
                    <input
                        name="name"
                        data-test="profile-name"
                        required
                        value={profName}
                        onChange={(e) => setProfName(e.target.value)}
                        placeholder="e.g. Business Ledger, Family Budget"
                        className="mt-1 w-full rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1.5 text-sm normal-case text-[var(--ink)]"
                    />
                </label>
            </div>
        ),
    };
}
