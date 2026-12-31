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
    isGone: boolean; // Deleted elsewhere, so saved as new.
};

/**
 * One form of the dialog.
 */
export type Form = { fields: unknown[]; save: () => Promise<void>; body: ReactNode };

/**
 * Lists the categories of an entry type.
 * @param extraCategories - Added categories.
 * @returns Gives the categories of a type.
 */
export function categoryLister(extraCategories: string[]) {
    return (kind: Transaction['kind']) => {
        const base = TYPE_CATEGORIES[kind];
        return [...new Set([...base, ...extraCategories.map((c) => c.toLowerCase())])];
    };
}
