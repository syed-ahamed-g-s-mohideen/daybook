import type { Account } from '../../shared/schemas';
import { scoped, signedInAs } from './scope';

export type Profile = { id: string; name: string; icon: string };

export type WorkspaceMeta = {
    noteColors: Record<string, number>;
    noteOrder: string[];
    categoryIcons: Record<string, string>;
    accountIcons: Record<string, string>;
};

const PROFILES_KEY = 'daybook:profiles';
/**
 * Name under which the settings of a profile are stored.
 * @param workspace - Id of the profile.
 * @returns The key.
 */
const metaKey = (workspace: string) => scoped(`daybook:meta:${workspace}`);
/**
 * Where the order was kept before.
 * @param workspace - Id of the profile.
 * @returns The key.
 */
const oldOrderKey = (workspace: string) => scoped(`daybook:note-order:${workspace}`);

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

// Another window may have changed the shared cookie. Each account has its own.
const workspaceHere = new Map<string, string>();

/**
 * Name of the cookie that remembers the open profile of the signed-in account.
 * @returns The name.
 */
const workspaceCookie = () => {
    const { isOwner, username } = signedInAs();
    return isOwner ? 'workspace' : `workspace-${username.toLowerCase()}`;
};

/**
 * This window's workspace.
 * @returns Its id.
 */
export function readWorkspace(): string {
    const name = workspaceCookie();
    // A user name holds only letters, numbers, - and _, so the name is safe in a pattern.
    const match = new RegExp(`(?:^|;\\s*)${name}=([^;]+)`).exec(document.cookie);
    const here = workspaceHere.get(name) ?? (match ? decodeURIComponent(match[1]) : 'default');
    workspaceHere.set(name, here);
    return here;
}

/**
 * Switches workspace and remembers it.
 * @param id - Valid workspace id.
 */
export function writeWorkspace(id: string): void {
    workspaceHere.set(workspaceCookie(), id);
    document.cookie = `${workspaceCookie()}=${encodeURIComponent(id)}; path=/; SameSite=Lax; Max-Age=${365 * 24 * 60 * 60}`;
}

/**
 * Loads the profiles, including the current one.
 * @param current - Active workspace id.
 * @returns Non-empty list of profiles.
 */
export function loadProfiles(current: string): Profile[] {
    const raw = localStorage.getItem(scoped(PROFILES_KEY));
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
    localStorage.setItem(scoped(PROFILES_KEY), JSON.stringify(profiles));
}

/**
 * Creates a unique valid workspace slug from a profile name.
 * @param name - Profile name entered by the user.
 * @param taken - Existing workspace ids.
 * @returns Cookie-safe slug.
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
 * Loads the stored settings of a workspace.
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
