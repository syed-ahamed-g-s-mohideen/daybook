import appPage from '@support/pages/appPage/appPage';
import modalPage from '@support/pages/modalPage/modalPage';
import settingsPage from '@support/pages/settingsPage/settingsPage';
import todayPage from '@support/pages/todayPage/todayPage';
import { failRequest, holdRequest, verifyOneRequestHeld } from '@support/utils/network';
import { TEST_TAG_REGRESSION } from '@support/utils/tags';

describe('Loading & API Errors', () => {
    /**
     * Test Description: Displays the inline error banner when /api/today fails and recovers when Retry is clicked.
     */
    it('Shows API error banner on /api/today failure and recovers on retry', TEST_TAG_REGRESSION, () => {
        cy.intercept(
            { method: 'GET', pathname: '/api/today', times: 1 },
            { statusCode: 500, body: { error: 'Temporary outage' } },
        );
        appPage.visit('/');
        appPage.verifyError('Temporary outage');
        appPage.clickRetry();
        appPage.verifyError();

        failRequest('GET', '/api/todos', 'Todos unavailable');
        cy.reload();
        appPage.verifyError('Todos unavailable');
    });

    /**
     * Test Description: Verifies plain-language error messages for network failures, non-JSON responses, empty 500 bodies, and failed saves.
     */
    it('Reports plain-language API errors when actions or settings fail', TEST_TAG_REGRESSION, () => {
        todayPage.open();
        todayPage.verifyEmptyBanner(true);

        cy.intercept({ method: 'POST', pathname: '/api/data/sample' }, { forceNetworkError: true });
        todayPage.loadSample();
        appPage.verifyError('Cannot reach the server. Check your connection and try again.');

        cy.intercept({ method: 'POST', pathname: '/api/data/sample' }, { statusCode: 502, body: '<html>Bad</html>' });
        todayPage.loadSample();
        appPage.verifyError('The server could not answer (502)');

        cy.intercept({ method: 'POST', pathname: '/api/data/sample' }, { statusCode: 500, body: {} });
        todayPage.loadSample();
        appPage.verifyError('The server could not answer (500)');

        failRequest('PUT', '/api/settings', 'Settings save failed');
        settingsPage.chooseCurrency('USD');
        appPage.verifyError('Settings save failed');

        failRequest('POST', '/api/todos', 'Cannot create');
        todayPage.openModal('task');
        modalPage.fillTask({ title: 'Will fail' });
        modalPage.submit();
        modalPage.verifyError('Cannot create');
        modalPage.cancel();
        appPage.answerQuestion('yes');
        modalPage.verifyClosed();
    });

    /**
     * Test Description: Holds an initial /api/todos request and verifies the page renders cleanly without crashing until the response arrives.
     */
    it('Loads cleanly without premature crash during a slow response', TEST_TAG_REGRESSION, () => {
        const release = holdRequest('GET', '/api/todos');

        appPage.visit('/');
        appPage.verifyChapter('today', 'Today');
        appPage.verifyError();
        release();

        verifyOneRequestHeld();
        todayPage.verifyEmptyBanner(true);
    });
});
