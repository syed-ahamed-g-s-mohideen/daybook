import {
    CalendarDays,
    CheckSquare,
    LayoutDashboard,
    ListChecks,
    NotebookPen,
    Plus,
    Settings as Cog,
    Sun,
    Wallet,
} from 'lucide-react';
import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { HashRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { Settings } from '../../shared/schemas';
import { Checklists } from './pages/Checklists';
import { Dashboard } from './pages/Dashboard';
import { MoneyPages } from './pages/Money';
import { Notes } from './pages/Notes';
import { Schedule } from './pages/Schedule';
import { SettingsPage } from './pages/Settings';
import { Tasks } from './pages/Tasks';
import { Today } from './pages/Today';
import { loadProfiles, readWorkspace, saveProfiles, slugifyProfile, writeWorkspace, type Profile } from './profiles';
import { BUTTON, CurrencyContext, QUIET_COMPACT } from './ui';
import { useData } from './useData';

type BookTheme = 'forest' | 'espresso' | 'midnight';

const THEME_KEY = 'daybook:theme';
const THEMES: { id: BookTheme; label: string; icon: string }[] = [
    { id: 'forest', label: 'Forest', icon: '🌿' },
    { id: 'espresso', label: 'Espresso', icon: '☕' },
    { id: 'midnight', label: 'Midnight', icon: '🌙' },
];

const LINKS = [
    { to: '/', label: 'Today', icon: Sun, tabVar: 'var(--tab-0)' },
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, tabVar: 'var(--tab-1)' },
    { to: '/schedule', label: 'Schedule', icon: CalendarDays, tabVar: 'var(--tab-2)' },
    { to: '/tasks', label: 'To-do', icon: CheckSquare, tabVar: 'var(--tab-3)' },
    { to: '/checklists', label: 'Checklists', icon: ListChecks, tabVar: 'var(--tab-4)' },
    { to: '/notes', label: 'Notes', icon: NotebookPen, tabVar: 'var(--tab-5)' },
    { to: '/money', label: 'Money', icon: Wallet, tabVar: 'var(--tab-6)' },
    { to: '/settings', label: 'Settings', icon: Cog, tabVar: 'var(--tab-7)' },
];

const RINGS = [0, 1, 2, 3, 4, 5, 6, 7];

function readTheme(): BookTheme | '' {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'forest' || saved === 'espresso' || saved === 'midnight' ? saved : '';
}

/**
 * @returns The routed pages inside a container that turns like a book page on navigation.
 */
function BookPages() {
    const { pathname } = useLocation();

    return (
        <div key={pathname} className="book-page min-w-0">
            <Routes>
                <Route path="/" element={<Today />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/schedule" element={<Schedule />} />
                <Route path="/tasks" element={<Tasks />} />
                <Route path="/checklists" element={<Checklists />} />
                <Route path="/notes" element={<Notes />} />
                <Route path="/money/*" element={<MoneyPages />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </div>
    );
}

/**
 * Header profile switcher letting a person keep separate Daybook workspaces.
 * @param props - Active workspace id, available profiles, and handlers to switch or add one.
 * @returns The profile switcher widget.
 */
function WorkspaceSwitcher({
    workspace,
    profiles,
    onSwitch,
    onCreate,
}: {
    workspace: string;
    profiles: Profile[];
    onSwitch: (id: string) => void;
    onCreate: (name: string) => void;
}) {
    const [adding, setAdding] = useState(false);
    const [name, setName] = useState('');

    /**
     * Submits a new profile name and closes the inline creator.
     * @param event - Form submission.
     */
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) return;
        onCreate(trimmed);
        setName('');
        setAdding(false);
    };

    return (
        <div data-test="workspace-switcher" className="relative flex flex-wrap items-center gap-1.5">
            <label htmlFor="workspace-select" className="sr-only">
                Account profile
            </label>
            <select
                id="workspace-select"
                data-test="workspace-select"
                className="h-8 w-auto min-w-32 py-0 text-xs font-semibold"
                value={workspace}
                onChange={(event) => onSwitch(event.target.value)}
            >
                {profiles.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                        {profile.name}
                    </option>
                ))}
            </select>
            <button
                type="button"
                data-test="new-workspace"
                className={`${QUIET_COMPACT} flex h-8 items-center gap-1 px-2.5 text-xs`}
                onClick={() => setAdding((open) => !open)}
            >
                <Plus aria-hidden className="size-3.5" />
                New
            </button>
            {adding && (
                <form
                    data-test="workspace-form"
                    onSubmit={submit}
                    className="journal-card mt-2 flex w-full flex-wrap items-center gap-1.5 rounded-xl p-2 sm:w-auto"
                >
                    <input
                        aria-label="Profile name"
                        data-test="workspace-name"
                        className="w-36 py-1 text-xs"
                        placeholder="e.g. Business"
                        required
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                    />
                    <button type="submit" data-test="workspace-create" className={`${BUTTON} px-2.5 py-1 text-xs`}>
                        Create
                    </button>
                    <button
                        type="button"
                        className={`${QUIET_COMPACT} px-2 text-xs`}
                        onClick={() => {
                            setAdding(false);
                            setName('');
                        }}
                    >
                        Cancel
                    </button>
                </form>
            )}
        </div>
    );
}

/**
 * Loads currency and pages for the active workspace inside the Open-Book / Spiral-Pad shell.
 * @param props - Active workspace state, theme controls, and switcher callbacks.
 * @returns The open-book app shell.
 */
function AppShell({
    workspace,
    profiles,
    theme,
    onTheme,
    onSwitch,
    onCreate,
}: {
    workspace: string;
    profiles: Profile[];
    theme: BookTheme | '';
    onTheme: (next: BookTheme) => void;
    onSwitch: (id: string) => void;
    onCreate: (name: string) => void;
}) {
    const { data: settings, error, reload } = useData<Settings>('/settings');
    const currency = settings?.currency ?? 'INR';
    // Pages wait for the saved currency, so no amount is shown in the wrong one first.
    const ready = settings || error;

    const activeTheme = THEMES.find((item) => item.id === theme) ?? THEMES[0];
    const nextTheme = THEMES[(THEMES.indexOf(activeTheme) + 1) % THEMES.length];

    return (
        <CurrencyContext.Provider value={{ currency, reload }}>
            <div className="mx-auto max-w-[1400px] px-1.5 py-2 sm:px-4 sm:py-5">
                <div className="book-cover rounded-2xl p-2 sm:rounded-3xl sm:p-3.5 lg:pr-4">
                    <div aria-hidden className="spiral-bar lg:hidden">
                        {RINGS.map((ring) => (
                            <span key={ring} className="spiral-ring" />
                        ))}
                    </div>
                    <div className="relative flex flex-col lg:flex-row lg:items-stretch">
                        <div className="book-paper order-2 relative z-20 flex min-w-0 flex-1 flex-col overflow-x-clip rounded-b-xl sm:rounded-b-2xl lg:order-1 lg:min-h-[calc(100vh-4rem)] lg:rounded-2xl lg:rounded-r-md">
                            <div
                                aria-hidden
                                className="bookmark-ribbon pointer-events-none absolute top-0 right-5 z-20 hidden h-10 w-3.5 lg:block"
                            />
                            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--paper-border)] px-3 pt-4 pb-2.5 sm:px-6 lg:pt-3.5 lg:pr-12">
                                <div className="flex items-center gap-2">
                                    <span
                                        aria-hidden
                                        className="inline-flex size-6 items-center justify-center rounded-md bg-[var(--accent)] text-xs font-bold text-white"
                                    >
                                        D
                                    </span>
                                    <span className="font-serif text-lg font-bold tracking-tight text-[var(--ink)]">
                                        Daybook
                                    </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        data-test="theme-toggle"
                                        aria-label={`Book theme: ${activeTheme.label}. Switch to ${nextTheme.label}`}
                                        title={`Switch to ${nextTheme.label} theme`}
                                        className="inline-flex h-8 w-[106px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--paper-left)]"
                                        onClick={() => onTheme(nextTheme.id)}
                                    >
                                        <span aria-hidden>{activeTheme.icon}</span>
                                        <span>{activeTheme.label}</span>
                                    </button>
                                    <WorkspaceSwitcher
                                        workspace={workspace}
                                        profiles={profiles}
                                        onSwitch={onSwitch}
                                        onCreate={onCreate}
                                    />
                                </div>
                            </header>
                            <main className="book-spine min-w-0 flex-1 p-3 sm:p-6 lg:p-7">
                                {!settings && error && (
                                    <p
                                        role="alert"
                                        data-test="currency-error"
                                        className="mb-4 rounded-lg bg-[var(--error-bg)] px-3 py-2 text-[var(--error-ink)]"
                                    >
                                        Your currency could not be read, so amounts are shown in rupees.
                                    </p>
                                )}
                                {ready && <BookPages />}
                            </main>
                        </div>
                        <nav
                            aria-label="Main"
                            className="order-1 flex flex-wrap gap-1 rounded-t-xl border-b border-[var(--paper-border)] bg-[var(--paper-left)] px-3 pt-4 pb-2 sm:rounded-t-2xl sm:px-5 lg:order-2 lg:z-10 lg:w-10 lg:shrink-0 lg:flex-col lg:flex-nowrap lg:justify-start lg:gap-0 lg:rounded-none lg:border-b-0 lg:bg-transparent lg:px-0 lg:py-4 lg:pr-1"
                        >
                            {LINKS.map(({ to, label, icon: Icon, tabVar }, index) => (
                                <NavLink
                                    key={to}
                                    to={to}
                                    end={to === '/'}
                                    data-test={`nav-${label.toLowerCase()}`}
                                    style={{ '--tab-ink': tabVar, zIndex: LINKS.length - index } as CSSProperties}
                                    className="side-bookmark flex items-center gap-1.5 rounded-lg border border-transparent px-2 py-1 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--paper-card)] aria-[current=page]:bg-[var(--accent)] aria-[current=page]:text-white lg:aria-[current=page]:bg-[var(--paper-bg)] lg:aria-[current=page]:text-[var(--ink)]"
                                >
                                    <Icon aria-hidden className="size-3.5 shrink-0" />
                                    <span>{label}</span>
                                </NavLink>
                            ))}
                        </nav>
                    </div>
                </div>
            </div>
        </CurrencyContext.Provider>
    );
}

/**
 * @returns The app: an open-book shell, theme & profile switchers, paper index tabs, and the chosen page.
 */
export function App() {
    const [workspace, setWorkspace] = useState(readWorkspace);
    const [profiles, setProfiles] = useState<Profile[]>(() => loadProfiles(workspace));
    const [theme, setTheme] = useState<BookTheme | ''>(readTheme);

    useEffect(() => {
        if (theme) document.documentElement.dataset.theme = theme;
        else delete document.documentElement.dataset.theme;
    }, [theme]);

    /**
     * Switches the active book cover theme and saves it in localStorage.
     * @param next - Book theme to apply.
     */
    const chooseTheme = (next: BookTheme) => {
        localStorage.setItem(THEME_KEY, next);
        setTheme(next);
    };

    /**
     * Switches the active profile workspace and reloads the shell cleanly.
     * @param id - Workspace id to activate.
     */
    const switchWorkspace = (id: string) => {
        writeWorkspace(id);
        setWorkspace(id);
    };

    /**
     * Creates a new profile workspace with a unique slug and activates it.
     * @param name - Display name for the new profile.
     */
    const createWorkspace = (name: string) => {
        const id = slugifyProfile(
            name,
            profiles.map((profile) => profile.id),
        );
        const next = [...profiles, { id, name }];
        saveProfiles(next);
        setProfiles(next);
        switchWorkspace(id);
    };

    return (
        <HashRouter>
            <AppShell
                key={workspace}
                workspace={workspace}
                profiles={profiles}
                theme={theme}
                onTheme={chooseTheme}
                onSwitch={switchWorkspace}
                onCreate={createWorkspace}
            />
        </HashRouter>
    );
}
