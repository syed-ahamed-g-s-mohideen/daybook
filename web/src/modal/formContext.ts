import type { Account, Transaction } from '../../../shared/schemas';
import type { ModalRequest } from './types';
import { TYPE_CATEGORIES } from '../utils/labels';
import type { WorkspaceMeta } from '../profiles';

import type { Dispatch, ReactNode, SetStateAction } from 'react';

/**
 * What every form of the dialog works with.
 */
export type FormContext = {
    request: ModalRequest;
    today: string;
    accounts: Account[];
    extraCategories: string[];
    meta: WorkspaceMeta;
    onUpdateMeta: (updater: (prev: WorkspaceMeta) => WorkspaceMeta) => void;
    onCreateProfile: (name: string, icon: string) => void;
    onSaved: (createdDate?: string) => Promise<void>;
    onClose: () => void;
    openDd: string | null;
    setOpenDd: Dispatch<SetStateAction<string | null>>;
    toggleDd: (key: string) => void;
    setError: (message: string) => void;
    isGone: boolean; // the edited entry was deleted elsewhere, so it is saved as a new one
};

/**
 * One form of the dialog.
 */
export type Form = { fields: unknown[]; save: () => Promise<void>; body: ReactNode };

/**
 * Lists the categories of a type of entry, with the ones that the person has added.
 * @param extraCategories - Categories that are in use besides the built-in ones.
 * @returns Gives the categories of a type.
 */
export function categoryLister(extraCategories: string[]) {
    return (kind: Transaction['kind']) => {
        const base = TYPE_CATEGORIES[kind];
        return [...new Set([...base, ...extraCategories.map((c) => c.toLowerCase())])];
    };
}
