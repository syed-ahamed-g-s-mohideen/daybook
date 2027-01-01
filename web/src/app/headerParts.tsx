import type { BookData } from '../book/types';
import type { BookTheme } from './settings';
import type { Dispatch, SetStateAction } from 'react';
import type { ModalRequest } from '../modal/types';
import type { Profile } from '../profiles';
import { ProfileDropdown } from '../book/ProfileDropdown';
import { signedInAs } from '../scope';

/**
 * What the buttons and lines at the top of a page are drawn from.
 */
export type HeaderContext = {
    cycleTheme: () => void;
    curThemeObj: { id: BookTheme; label: string; icon: string };
    chooseTheme: (next: BookTheme) => void;
    nextThemeObj: { label: string };
    handleResetSample: () => void;
    profiles: Profile[];
    workspace: string;
    data: BookData;
    openProfileDd: boolean;
    setOpenProfileDd: Dispatch<SetStateAction<boolean>>;
    onSwitchProfile: (id: string) => void;
    handleChangeCurrency: (currency: BookData['settings']['currency']) => void;
    setModalReq: Dispatch<SetStateAction<ModalRequest | null>>;
    handleClearWorkspace: () => void;
    notice: string;
    activeProfile: Profile;
};

/**
 * The buttons and lines at the top of a page.
 * @param header - What they show and do.
 * @returns What it shows.
 */
export function headerParts(header: HeaderContext) {
    const { cycleTheme, curThemeObj, nextThemeObj, handleResetSample, profiles, workspace, data } = header;
    const { openProfileDd, setOpenProfileDd, onSwitchProfile, handleChangeCurrency, setModalReq } = header;
    const { handleClearWorkspace, notice, activeProfile, chooseTheme } = header;

    // Shared with the turning copy, so the text does not jump.
    /**
     * Sign and label of a pill at the head of a page.
     * @param icon - The sign.
     * @param label - The words.
     * @param labelClass - Classes of the words.
     * @returns The two.
     */
    const renderPillText = (icon: string, label: string, labelClass = '') => (
        <span className="mx-auto flex min-w-0 items-center gap-1.5 truncate">
            <span className="shrink-0" aria-hidden>
                {icon}
            </span>
            <span className={`truncate ${labelClass}`}>{label}</span>
        </span>
    );

    const themeButton = (
        <button
            type="button"
            data-test="theme-toggle"
            title={`Switch to ${nextThemeObj.label} theme`}
            aria-label={`Book theme: ${curThemeObj.label}. Switch to ${nextThemeObj.label}`}
            className="book-dd-trigger shrink-0 whitespace-nowrap text-xs sm:min-w-[118px] sm:text-sm"
            onClick={cycleTheme}
        >
            {renderPillText(curThemeObj.icon, curThemeObj.label, 'hidden sm:inline')}
        </button>
    );

    // Only the Admin book has sample pages to go back to.
    const resetButton = signedInAs().isOwner && (
        <button
            type="button"
            data-test="reset-data"
            title="Reset journal to sample data"
            aria-label="Reset journal to sample data"
            className="book-dd-trigger shrink-0 text-xs sm:text-sm"
            onClick={handleResetSample}
        >
            {renderPillText('↺', 'Reset', 'hidden md:inline')}
        </button>
    );

    const profileDropdown = (
        <ProfileDropdown
            profiles={profiles}
            workspace={workspace}
            currency={data.settings.currency}
            isOpen={openProfileDd}
            onToggle={() => setOpenProfileDd((v) => !v)}
            onSwitchProfile={(id) => {
                setOpenProfileDd(false);
                onSwitchProfile(id);
            }}
            onChangeCurrency={handleChangeCurrency}
            theme={curThemeObj.id}
            onChangeTheme={chooseTheme}
            onNewProfile={() => {
                setOpenProfileDd(false);
                setModalReq({ type: 'profile' });
            }}
            onClearWorkspace={handleClearWorkspace}
        />
    );

    const noticeLine = (
        <p
            role="status"
            data-test="status"
            className={
                notice
                    ? 'mb-2.5 rounded-xl bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)]'
                    : ''
            }
        >
            {notice}
        </p>
    );

    /**
     * A pill as a turning page shows it, which cannot be pressed.
     * @param icon - The sign.
     * @param label - The words.
     * @param extraClass - More classes of the pill.
     * @returns The pill.
     */
    const renderStaticPill = (icon: string, label: string, extraClass = '') => (
        <span className={`book-dd-trigger pointer-events-none shrink-0 text-xs sm:text-sm ${extraClass}`} aria-hidden>
            {renderPillText(icon, label)}
        </span>
    );

    /**
     * The profile pill as a turning page shows it.
     * @returns The pill.
     */
    const renderStaticProfilePill = () => (
        <span
            className="book-dd-trigger pointer-events-none w-full max-w-[150px] text-xs sm:max-w-[205px] sm:text-sm"
            aria-hidden
        >
            <span className="flex min-w-0 items-center gap-1.5 truncate">
                <span className="shrink-0">{activeProfile.icon}</span>
                <span className="truncate">{activeProfile.name}</span>
            </span>
            <svg
                className="dd-chev h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
            >
                <path d="m6 9 6 6 6-6" />
            </svg>
        </span>
    );

    return {
        themeButton,
        resetButton,
        profileDropdown,
        noticeLine,
        renderStaticPill,
        renderStaticProfilePill,
    };
}
