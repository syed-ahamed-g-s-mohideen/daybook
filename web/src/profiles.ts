export type Profile = { id: string; name: string };

const PROFILES_KEY = 'daybook:profiles';

/**
 * Reads the active workspace id from the browser cookie.
 * @returns Workspace id, or "default" when unset.
 */
export function readWorkspace() {
    const match = /(?:^|;\s*)workspace=([^;]+)/.exec(document.cookie);
    return match ? decodeURIComponent(match[1]) : 'default';
}

/**
 * Persists the active workspace id in the browser cookie.
 * @param id - Valid workspace id.
 */
export function writeWorkspace(id: string) {
    document.cookie = `workspace=${encodeURIComponent(id)}; path=/; SameSite=Lax`;
}

/**
 * Loads saved profiles and ensures the current workspace is selectable.
 * @param current - Active workspace id.
 * @returns Non-empty list of profiles.
 */
export function loadProfiles(current: string): Profile[] {
    const saved = localStorage.getItem(PROFILES_KEY);
    const list = saved ? (JSON.parse(saved) as Profile[]) : [{ id: current, name: 'Personal' }];
    return list.some((item) => item.id === current) ? list : [{ id: current, name: 'Personal' }, ...list];
}

/**
 * Saves the profile list to localStorage.
 * @param profiles - Profiles to keep.
 */
export function saveProfiles(profiles: Profile[]) {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
}

/**
 * Creates a unique valid workspace slug from a profile name.
 * @param name - Profile name entered by the user.
 * @param taken - Existing workspace ids.
 * @returns A lowercase slug matching the workspace cookie rules.
 */
export function slugifyProfile(name: string, taken: string[]) {
    const base =
        name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '')
            .slice(0, 56) || 'account';
    let candidate = base;
    let suffix = 2;
    while (taken.includes(candidate)) candidate = `${base}-${suffix++}`;
    return candidate;
}
