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
import { useState, type FormEvent } from 'react';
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

const LINKS = [
    { to: '/', label: 'Today', icon: Sun },
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/schedule', label: 'Schedule', icon: CalendarDays },
    { to: '/tasks', label: 'To-do', icon: CheckSquare },
    { to: '/checklists', label: 'Checklists', icon: ListChecks },
    { to: '/notes', label: 'Notes', icon: NotebookPen },
    { to: '/money', label: 'Money', icon: Wallet },
    { to: '/settings', label: 'Settings', icon: Cog },
];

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
 * Sidebar profile switcher letting a person keep separate Daybook workspaces.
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
        <div
            data-test="workspace-switcher"
            className="w-full border-t border-amber-200/80 pt-3 lg:mt-auto lg:pt-4 dark:border-stone-800"
        >
            <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                    htmlFor="workspace-select"
                    className="text-xs font-semibold tracking-wide text-stone-600 uppercase dark:text-stone-400"
                >
                    Account profile
                </label>
                <button
                    type="button"
                    data-test="new-workspace"
                    className={`${QUIET_COMPACT} flex items-center gap-1 px-2 text-xs`}
                    onClick={() => setAdding((open) => !open)}
                >
                    <Plus aria-hidden className="size-3.5" />
                    New
                </button>
            </div>
            <select
                id="workspace-select"
                data-test="workspace-select"
                value={workspace}
                onChange={(event) => onSwitch(event.target.value)}
            >
                {profiles.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                        {profile.name}
                    </option>
                ))}
            </select>
            {adding && (
                <form data-test="workspace-form" onSubmit={submit} className="mt-2 flex flex-col gap-2">
                    <input
                        aria-label="Profile name"
                        data-test="workspace-name"
                        placeholder="e.g. Business"
                        required
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                    />
                    <div className="flex gap-2">
                        <button type="submit" data-test="workspace-create" className={`${BUTTON} px-3 py-1.5 text-xs`}>
                            Create
                        </button>
                        <button
                            type="button"
                            className={`${QUIET_COMPACT} px-2.5 text-xs`}
                            onClick={() => {
                                setAdding(false);
                                setName('');
                            }}
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
}

/**
 * Loads currency and pages for the active workspace.
 * @param props - Active workspace state and switcher callbacks.
 * @returns The open-book app shell.
 */
function AppShell({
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
    const { data: settings, error, reload } = useData<Settings>('/settings');
    const currency = settings?.currency ?? 'INR';
    // Pages wait for the saved currency, so no amount is shown in the wrong one first.
    const ready = settings || error;

    return (
        <CurrencyContext.Provider value={{ currency, reload }}>
            <div className="mx-auto max-w-7xl sm:px-6 sm:py-4 lg:py-6">
                <div className="overflow-x-clip border-y border-amber-200/90 bg-[#fcfaf5] shadow-xl sm:rounded-2xl sm:border lg:grid lg:min-h-[calc(100vh-3rem)] lg:grid-cols-[240px_1fr] dark:border-stone-800 dark:bg-[#171513]">
                    <nav
                        aria-label="Main"
                        className="flex flex-wrap items-center gap-1 border-b border-amber-200/90 bg-amber-50/70 p-3 lg:flex-col lg:items-stretch lg:border-r lg:border-b-0 lg:p-5 dark:border-stone-800 dark:bg-stone-900/70"
                    >
                        <div className="mr-auto lg:mr-0 lg:mb-5 lg:border-b lg:border-amber-200/80 lg:pb-4 dark:lg:border-stone-800">
                            <span className="font-serif text-xl font-bold text-teal-800 dark:text-teal-300">
                                Daybook
                            </span>
                            <span className="mt-0.5 hidden text-xs text-stone-600 lg:block dark:text-stone-400">
                                Daily planner &amp; ledger
                            </span>
                        </div>
                        {LINKS.map(({ to, label, icon: Icon }) => (
                            <NavLink
                                key={to}
                                to={to}
                                end={to === '/'}
                                data-test={`nav-${label.toLowerCase()}`}
                                className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-stone-800 hover:bg-amber-100/90 aria-[current=page]:bg-teal-800 aria-[current=page]:text-white dark:text-stone-200 dark:hover:bg-stone-800 dark:aria-[current=page]:bg-teal-700 dark:aria-[current=page]:text-white"
                            >
                                <Icon aria-hidden className="size-4 shrink-0" />
                                {label}
                            </NavLink>
                        ))}
                        <WorkspaceSwitcher
                            workspace={workspace}
                            profiles={profiles}
                            onSwitch={onSwitch}
                            onCreate={onCreate}
                        />
                    </nav>
                    <main className="book-spine min-w-0 p-3 sm:p-6 lg:p-8">
                        {!settings && error && (
                            <p
                                role="alert"
                                data-test="currency-error"
                                className="mb-4 rounded-lg bg-red-100 px-3 py-2 text-red-900"
                            >
                                Your currency could not be read, so amounts are shown in rupees.
                            </p>
                        )}
                        {ready && <BookPages />}
                    </main>
                </div>
            </div>
        </CurrencyContext.Provider>
    );
}

/**
 * @returns The app: a menu, profile switcher, and the chosen page.
 */
export function App() {
    const [workspace, setWorkspace] = useState(readWorkspace);
    const [profiles, setProfiles] = useState<Profile[]>(() => loadProfiles(workspace));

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
                onSwitch={switchWorkspace}
                onCreate={createWorkspace}
            />
        </HashRouter>
    );
}
