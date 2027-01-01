import type { Event, Note, Recurring, Todo, Transaction } from '../../../shared/schemas';

export type ModalRequest =
    | { type: 'tx'; editing?: Transaction }
    | { type: 'bill'; editing?: Recurring }
    | { type: 'task'; editing?: Todo }
    | { type: 'ev'; editing?: Event }
    | { type: 'note'; editing?: Note; colorIdx: number }
    | { type: 'profile' };

export type DropdownOption = {
    value: string;
    label: string;
    icon: string;
    isAction?: boolean;
};
