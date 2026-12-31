import appPage from '@support/pages/appPage/appPage';

const look = (label: string) =>
    cy.document().then((doc) => {
        const el = doc.activeElement!;
        const text = `${label}: ${el.tagName} ${el.getAttribute('data-test')} focus=${doc.hasFocus()} cover=${!!doc.querySelector('[data-test="closed-cover-front"]')} log=${JSON.stringify((doc as unknown as { keys: string[] }).keys)}`;
        cy.exec(`echo "DEBUG ${text.replaceAll('"', "'")}" >> /tmp/debug.txt`);
    });
const listen = () =>
    cy.document().then((doc) => {
        const store = doc as unknown as { keys: string[] };
        store.keys = [];
        ['keydown', 'click', 'keyup', 'focusin', 'pointerdown'].forEach((name) =>
            doc.addEventListener(name, (ev) => store.keys.push(`${name}:${(ev.target as HTMLElement).getAttribute?.('data-test')}`), true),
        );
    });

describe('debug', { retries: 0 }, () => {
    it('press', () => {
        appPage.visit('/');
        appPage.verifyChapter('today', 'Today');
        listen();
        cy.get('[data-test="peel-prev"]').focus();
        look('focused');
        cy.press(Cypress.Keyboard.Keys.ENTER);
        look('pressed');
        cy.wait(1500);
        look('later');
    });
    it('type', () => {
        appPage.visit('/');
        appPage.verifyChapter('today', 'Today');
        listen();
        cy.get('[data-test="peel-prev"]').focus();
        cy.get('[data-test="peel-prev"]').type('{enter}');
        look('typed');
        cy.wait(1500);
        look('typed later');
    });
});
