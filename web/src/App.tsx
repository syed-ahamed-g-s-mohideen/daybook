import { BookShell } from './app/BookShell';
import { CHAPTERS } from './app/chapters';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MONEY_PAGES, TODAY_PAGES } from './book/types';
import { loadProfiles, readWorkspace, saveProfiles, slugifyProfile, writeWorkspace } from './profiles';
import { reopenLastPage } from './app/settings';
import { useEffect, useState } from 'react';
import type { SignedIn } from '../../shared/account';
import { api, ApiError, SIGNED_OUT } from './api';
import { enterScope } from './scope';
import { SignInBook } from './signin/SignInBook';

/**
 * The sign-in book until someone is known, then that account's book.
 * @returns Daybook React root tree.
 */
export function App() {
    const [account, setAccount] = useState<SignedIn | null>();
    const [problem, setProblem] = useState('');
    /**
     * Opens the book of an account.
     * @param next - Who signed in.
     */
    const enter = (next: SignedIn) => {
        enterScope(next);
        setProblem('');
        setAccount(next);
    };

    useEffect(() => {
        /**
         * Asks for a sign in again.
         * @returns Nothing.
         */
        const leave = () => setAccount(null);

        api<SignedIn>('/auth/me').then(enter, (error: Error) => {
            // Not being signed in is the usual case; anything else is said on the page.
            setProblem(error instanceof ApiError && error.status === 401 ? '' : error.message);
            setAccount(null);
        });
        window.addEventListener(SIGNED_OUT, leave);
        return () => window.removeEventListener(SIGNED_OUT, leave);
    }, []);

    if (account === undefined) {
        return (
            <main className="desk-surface signin-desk" aria-busy>
                <p role="status">Opening your book…</p>
            </main>
        );
    }
    if (!account) return <SignInBook problem={problem} onSignedIn={enter} />;
    return <Journal key={account.username} />;
}

/**
 * Routes of the signed-in book and its profile switching.
 * @returns The book.
 */
function Journal() {
    useState(reopenLastPage);
    const [workspace, setWorkspace] = useState(readWorkspace);
    const [profiles, setProfiles] = useState(() => loadProfiles(workspace));

    /**
     * Opens another profile and remembers it.
     * @param id - Which profile.
     */
    const switchProfile = (id: string) => {
        writeWorkspace(id);
        setWorkspace(id);
    };

    /**
     * Makes a profile and opens it.
     * @param name - Its name.
     * @param icon - Its sign.
     */
    const createProfile = (name: string, icon: string) => {
        const id = slugifyProfile(
            name,
            profiles.map((p) => p.id),
        );
        const updated = [...profiles, { id, name, icon }];
        saveProfiles(updated);
        setProfiles(updated);
        switchProfile(id);
    };

    return (
        <HashRouter>
            <Routes>
                {[...CHAPTERS.slice(1), ...TODAY_PAGES, ...MONEY_PAGES.slice(1)].map(({ to }) => (
                    <Route
                        key={to}
                        path={to}
                        element={
                            <BookShell
                                key={workspace}
                                workspace={workspace}
                                profiles={profiles}
                                onSwitchProfile={switchProfile}
                                onCreateProfile={createProfile}
                            />
                        }
                    />
                ))}
                {/* Old addresses. */}
                <Route path="/money/transactions" element={<Navigate to="/money" replace />} />
                <Route path="/settings" element={<Navigate to="/" replace state="settings" />} />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </HashRouter>
    );
}
