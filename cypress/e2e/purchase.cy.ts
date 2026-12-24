describe('Money: a purchase', () => {
    /**
     * Test Description: Adds an account and a purchase, and verifies the balance.
     */
    it('Takes the price from the account', { tags: ['@smoke'] } as object, () => {
        cy.visit('/#/money/accounts');
        cy.get('[data-test=account-form] input[name=name]').type('Wallet');
        cy.get('[data-test=account-form] input[name=opening]').type('{selectall}1000');
        cy.get('[data-test=account-form] [data-test=save]').click();
        cy.get('[data-test=account]').should('have.length', 1);
        cy.visit('/#/money/transactions');
        cy.get('[data-test=transaction-form] input[name=amount]').type('250.50');
        cy.get('[data-test=transaction-form] [data-test=save]').click();
        cy.get('[data-test=amount]').should('contain', '250.50');
        cy.visit('/#/money/accounts');
        cy.get('[data-test=balance]').should('contain', '749.50');
    });
});
