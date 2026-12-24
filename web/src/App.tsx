import { CalendarDays, CheckSquare, ListChecks, NotebookPen, Settings as Cog, Sun, Wallet } from 'lucide-react';
import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import type { Settings } from '../../shared/schemas';
import { Checklists } from './pages/Checklists';
import { MoneyPages } from './pages/Money';
import { Notes } from './pages/Notes';
import { Schedule } from './pages/Schedule';
import { SettingsPage } from './pages/Settings';
import { Tasks } from './pages/Tasks';
import { Today } from './pages/Today';
import { CurrencyContext } from './ui';
import { useData } from './useData';

const LINKS = [
    { to: '/', label: 'Today', icon: Sun },
    { to: '/schedule', label: 'Schedule', icon: CalendarDays },
    { to: '/tasks', label: 'To-do', icon: CheckSquare },
    { to: '/checklists', label: 'Checklists', icon: ListChecks },
    { to: '/notes', label: 'Notes', icon: NotebookPen },
    { to: '/money', label: 'Money', icon: Wallet },
    { to: '/settings', label: 'Settings', icon: Cog },
];

/**
 * @returns The app: a menu and the chosen page.
 */
export function App() {
    const { data: settings, error, load } = useData<Settings>('/settings');
    const currency = settings?.currency ?? 'INR';
    // Pages wait for the saved currency, so no amount is shown in the wrong one first.
    const ready = settings || error;

    return (
        <CurrencyContext.Provider value={{ currency, reload: load }}>
            <HashRouter>
                <div className="mx-auto max-w-4xl px-4 py-4">
                    <nav aria-label="Main" className="mb-6 flex flex-wrap items-center gap-1">
                        <span className="mr-auto text-lg font-bold text-teal-700 dark:text-teal-400">Daybook</span>
                        {LINKS.map(({ to, label, icon: Icon }) => (
                            <NavLink
                                key={to}
                                to={to}
                                end={to === '/'}
                                data-test={`nav-${label.toLowerCase()}`}
                                className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm aria-[current=page]:bg-teal-700 aria-[current=page]:text-white"
                            >
                                <Icon aria-hidden className="size-4" />
                                {label}
                            </NavLink>
                        ))}
                    </nav>
                    <main>
                        {!settings && error && (
                            <p
                                role="alert"
                                data-test="currency-error"
                                className="mb-4 rounded-lg bg-red-100 px-3 py-2 text-red-900"
                            >
                                Your currency could not be read, so amounts are shown in rupees.
                            </p>
                        )}
                        {ready && (
                            <Routes>
                                <Route path="/" element={<Today />} />
                                <Route path="/schedule" element={<Schedule />} />
                                <Route path="/tasks" element={<Tasks />} />
                                <Route path="/checklists" element={<Checklists />} />
                                <Route path="/notes" element={<Notes />} />
                                <Route path="/money/*" element={<MoneyPages />} />
                                <Route path="/settings" element={<SettingsPage />} />
                                <Route path="*" element={<Navigate to="/" replace />} />
                            </Routes>
                        )}
                    </main>
                </div>
            </HashRouter>
        </CurrencyContext.Provider>
    );
}
