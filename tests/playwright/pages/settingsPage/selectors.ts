import type { Page } from '@playwright/test';
import shellSelectors from '@pw/pages/bookShell/selectors';

const selectors = (page: Page) => ({
    ...shellSelectors(page), // stage, themeToggle, resetData, profileTrigger, profileMenu, currencyButton, clearWorkspaceBtn, newProfileBtn
});

export default selectors;
