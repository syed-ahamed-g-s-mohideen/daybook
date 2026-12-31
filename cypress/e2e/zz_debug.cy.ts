import appPage from '@support/pages/appPage/appPage';

let found: string[] = [];
const look = (label: string) =>
    cy.document().then((doc) => {
        const el = doc.activeElement!;
        const { keys } = doc as unknown as { keys: string[] };
        found.push(`${label}: ${el.tagName} ${el.getAttribute('data-test')} focus=${doc.hasFocus()} cover=${!!doc.querySelector('[data-test="closed-cover-front"]')} ${keys.join(' ')}`);
    });
const listen = () =>
    cy.document().then((doc) => {
        const store = doc as unknown as { keys: string[] };
        store.keys = [];
        ['keydown', 'click', 'keyup', 'focusin', 'pointerdown'].forEach((name) =>
            doc.addEventListener(name, (ev) => store.keys.push(`${name}:${(ev.target as HTMLElement).getAttribute?.('data-test')}:${ev.isTrusted}:${ev.defaultPrevented}`), true),
        );
    });
const start = () => {
    found = [];
    appPage.visit('/');
    appPage.verifyChapter('today', 'Today');
    listen();
    cy.get('[data-test="peel-prev"]').focus();
    look('focused');
};
const end = () => {
    look('now');
    cy.wait(1500);
    look('later');
    cy.then(() => expect(found.join(' ## ')).to.equal('DEBUG'));
};

describe('debug', { retries: 0 }, () => {
    it('press', () => {
        start();
        cy.press(Cypress.Keyboard.Keys.ENTER);
        end();
    });
    it('press space', () => {
        start();
        cy.press(Cypress.Keyboard.Keys.SPACE);
        end();
    });
    it('type', () => {
        start();
        cy.get('[data-test="peel-prev"]').type('{enter}');
        end();
    });
});
