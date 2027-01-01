const selectors = {
    grid: '[data-test="money-accounts-grid"]',
    tile: '[data-test="money-account-tile"]',
    tileTitle: '[data-test="money-account-tile"] p:first-child', // Emoji and name of each tile
    tileBalance: '[data-test="money-account-tile"] p:last-child', // Balance of each tile
};

export default selectors;
