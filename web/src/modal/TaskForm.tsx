import { BookDateField } from './BookDateField';
import { BookSelectField } from './BookSelectField';
import type { Form, FormContext } from './formContext';
import type { Todo } from '../../../shared/schemas';
import { api } from '../api';
import { changedFields } from '../forms';
import { useState } from 'react';

/**
 * The form for a task: what is typed into it, how it is saved and how it looks.
 * @param form - What every form of the dialog works with.
 * @returns The typed fields, the save and the fields to show.
 */
export function useTaskForm(form: FormContext): Form {
    const { request, today, openDd, setOpenDd, toggleDd, isGone, onSaved, onClose } = form;
    // Task draft state
    const taskEdit = request.type === 'task' ? request.editing : undefined;
    const [taskTitle, setTaskTitle] = useState(taskEdit?.title ?? '');
    const [taskPriority, setTaskPriority] = useState<Todo['priority']>(taskEdit?.priority ?? 'normal');
    const [taskDue, setTaskDue] = useState(taskEdit?.due ?? today);

    const save = async () => {
        if (taskEdit && !isGone) {
            await api(
                `/todos/${taskEdit.id}`,
                'PATCH',
                changedFields(taskEdit, {
                    title: taskTitle.trim(),
                    priority: taskPriority,
                    due: taskDue || null,
                }),
            );
        } else {
            await api('/todos', 'POST', {
                title: taskTitle.trim(),
                priority: taskPriority,
                due: taskDue || undefined,
                done: false,
            });
        }
        await onSaved();
        onClose();
        return;
    };

    return {
        fields: [taskTitle, taskPriority, taskDue],
        save,
        body: (
            <div className="space-y-3">
                <label
                    className="block text-[11px] font-semibold tracking-wide uppercase"
                    style={{ color: 'var(--ink-muted)' }}
                >
                    Task Title
                    <input
                        name="title"
                        data-test="task-title"
                        required
                        value={taskTitle}
                        onChange={(e) => setTaskTitle(e.target.value)}
                        placeholder="e.g. Renew bike insurance"
                        className="mt-1 w-full rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1.5 text-sm normal-case text-[var(--ink)]"
                    />
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                    <BookSelectField
                        fieldKey="priority"
                        label="Priority"
                        options={[
                            { value: 'high', label: 'High', icon: '🔥' },
                            { value: 'normal', label: 'Normal', icon: '⭐' },
                            { value: 'low', label: 'Low', icon: '🌿' },
                        ]}
                        value={taskPriority}
                        openKey={openDd}
                        onToggle={toggleDd}
                        onPick={(val) => {
                            setTaskPriority(val as Todo['priority']);
                            setOpenDd(null);
                        }}
                    />
                    <BookDateField
                        fieldKey="taskDue"
                        label="Due Date"
                        value={taskDue}
                        align="right"
                        allowClear
                        openKey={openDd}
                        onToggle={toggleDd}
                        onPick={(iso) => {
                            setTaskDue(iso);
                            setOpenDd(null);
                        }}
                    />
                </div>
            </div>
        ),
    };
}
