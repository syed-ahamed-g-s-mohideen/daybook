import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';

const selectors = (page: Page) => {
    const note = (title: string) =>
        page.locator('[data-test="sticky-note"]', { has: page.locator('h4', { hasText: title }) });

    return {
        ...shellSelectors(page),
        pinnedZone: page.locator('[data-test="pinned-notes-zone"]'),
        allZone: page.locator('[data-test="all-notes-zone"]'),
        openNoteModal: page.locator('[data-test="open-note-modal"]'),
        searchInput: page.locator('[data-test="note-search"]'),
        stickyNotes: page.locator('[data-test="sticky-note"]'),
        pinnedTitles: page.locator('[data-test="pinned-notes-zone"] [data-test="sticky-note"] h4'),
        allTitles: page.locator('[data-test="all-notes-zone"] [data-test="sticky-note"] h4'),
        note,
        pinButton: (title: string) => note(title).getByRole('button', { name: `Pin ${title}`, exact: true }),
        editButton: (title: string) => note(title).getByRole('button', { name: `Edit ${title}` }),
        deleteButton: (title: string) => note(title).getByRole('button', { name: `Delete ${title}` }),
        pinnedPager: page.locator('[data-test="pager-pinnedNotes"]'),
        pinnedNext: page.locator('[data-test="subpage-next-pinnedNotes"]'),
        allNotesHeading: page.locator('[data-test="all-notes-zone"] h3'), // it counts the notes
        notesPager: page.locator('[data-test="pager-notes"]'),
        notesNext: page.locator('[data-test="subpage-next-notes"]'),
        noteTitleInput: page.locator('[data-test="note-title"]'),
        noteBodyInput: page.locator('[data-test="note-body"]'),
        noteColor: (idx: number) => page.locator(`[data-test="note-color-${idx}"]`),
    };
};

export default selectors;
