import type { Account } from '../../shared/schemas';

export type Profile = { id: string; name: string; icon: string };

export type WorkspaceMeta = {
    noteColors: Record<string, number>;
    noteOrder: string[];
    categoryIcons: Record<string, string>;
    accountIcons: Record<string, string>;
};

const PROFILES_KEY = 'daybook:profiles';
const metaKey = (workspace: string) => `daybook:meta:${workspace}`;
const oldOrderKey = (workspace: string) => `daybook:note-order:${workspace}`; // where the order was kept before

export const PROFILE_ICONS = ['📔', '💼', '🏡', '✈️', '🎯', '💰', '📚', '🏋️', '🎨', '🌱', '🚀', '❤️'];
export const ACCOUNT_ICON_CHOICES = ['🏛️', '💵', '💳', '📱', '🏦', '🪙', '💼', '💰', '🛍️', '✈️', '🏡', '📊'];
export const CATEGORY_ICON_CHOICES = ['🐾', '☕', '🏋️', '✈️', '🎮', '🩺', '🎁', '🚗', '📚', '🎵', '📱', '🏷️'];

export const BASE_CATEGORY_ICONS: Record<string, string> = {
    food: '🍽️',
    groceries: '🛒',
    rent: '🏠',
    utilities: '⚡',
    transport: '🚗',
    shopping: '🛍️',
    health: '🩺',
    entertainment: '🎬',
    travel: '✈️',
    education: '📚',
    salary: '💼',
    other: '🏷️',
};

export const BASE_ACCOUNT_ICONS: Record<Account['type'], string> = {
    bank: '🏛️',
    cash: '💵',
    card: '💳',
    savings: '🏦',
};

/**
 * Reads the active workspace id from the browser cookie.
 * @returns Workspace id, or "default" when unset.
 */
export function readWorkspace(): string {
    const match = /(?:^|;\s*)workspace=([^;]+)/.exec(document.cookie);
    return match ? decodeURIComponent(match[1]) : 'default';
}

/**
 * Persists the active workspace id in the browser cookie.
 * @param id - Valid workspace id.
 */
export function writeWorkspace(id: string): void {
    document.cookie = `workspace=${encodeURIComponent(id)}; path=/; SameSite=Lax`;
}

/**
 * Loads saved profiles and ensures the current workspace is selectable with an icon.
 * @param current - Active workspace id.
 * @returns Non-empty list of profiles.
 */
export function loadProfiles(current: string): Profile[] {
    const raw = localStorage.getItem(PROFILES_KEY);
    const parsed = raw
        ? (JSON.parse(raw) as { id: string; name: string; icon?: string }[])
        : [{ id: current, name: 'Personal Journal', icon: '📔' }];
    const normalized = parsed.map((item) => ({
        id: item.id,
        name: item.name,
        icon: item.icon ?? '📔',
    }));
    return normalized.some((item) => item.id === current)
        ? normalized
        : [{ id: current, name: 'Personal Journal', icon: '📔' }, ...normalized];
}

/**
 * Saves the profile list to localStorage.
 * @param profiles - Profiles to persist.
 */
export function saveProfiles(profiles: Profile[]): void {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
}

/**
 * Creates a unique valid workspace slug from a profile name.
 * @param name - Profile name entered by the user.
 * @param taken - Existing workspace ids.
 * @returns Lowercase slug matching workspace cookie rules.
 */
export function slugifyProfile(name: string, taken: string[]): string {
    const base =
        name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '')
            .slice(0, 56) || 'journal';
    let candidate = base;
    let suffix = 2;
    while (taken.includes(candidate)) candidate = `${base}-${suffix++}`;
    return candidate;
}

/**
 * Loads visual metadata (sticky note colors, note order, custom icons) for a workspace.
 * @param workspace - Workspace id.
 * @returns Workspace visual metadata.
 */
export function loadWorkspaceMeta(workspace: string): WorkspaceMeta {
    const raw = localStorage.getItem(metaKey(workspace));
    const parsed = JSON.parse(raw ?? '{}') as Partial<WorkspaceMeta>;
    const oldOrder = localStorage.getItem(oldOrderKey(workspace)) ?? '[]';
    return {
        noteColors: parsed.noteColors ?? {},
        noteOrder: parsed.noteOrder?.length ? parsed.noteOrder : (JSON.parse(oldOrder) as string[]),
        categoryIcons: parsed.categoryIcons ?? {},
        accountIcons: parsed.accountIcons ?? {},
    };
}

/**
 * Persists visual metadata for a workspace.
 * @param workspace - Workspace id.
 * @param meta - Metadata to store.
 */
export function saveWorkspaceMeta(workspace: string, meta: WorkspaceMeta): void {
    localStorage.setItem(metaKey(workspace), JSON.stringify(meta));
}
