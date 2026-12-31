import { BookShell } from './app/BookShell';
import { CHAPTERS } from './app/chapters';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MONEY_PAGES, TODAY_PAGES } from './book/types';
import { loadProfiles, readWorkspace, saveProfiles, slugifyProfile, writeWorkspace } from './profiles';
import { reopenLastPage } from './app/settings';
import { useState } from 'react';

/**
 * Root Daybook application mounting the 5-chapter Open-Book & Spiral-Pad routes and workspace profile switcher.
 * @returns Daybook React root tree.
 */
export function App() {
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
                {/* Addresses of pages that now belong to another one. */}
                <Route path="/money/transactions" element={<Navigate to="/money" replace />} />
                <Route path="/settings" element={<Navigate to="/" replace state="settings" />} />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </HashRouter>
    );
}
