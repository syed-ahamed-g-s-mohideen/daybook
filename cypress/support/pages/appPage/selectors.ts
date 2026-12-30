const selectors = {
    title: '[data-test=title]', // Heading of the page shown
    error: '[data-test=error]', // What went wrong
    empty: '[data-test=empty]', // Message of an empty list
    main: 'main', // The page under the menu
    nav: 'nav[aria-label=Main]', // Main menu
    currencyWarning: '[data-test=currency-error]', // Shown when the saved currency cannot be read
    menuLink: (name: string) => `[data-test=nav-${name}]`, // Main menu link, by name
    moneyTab: (name: string) => `[data-test=tab-${name}]`, // Tab of the money section, by name
    currentMenuLink: 'nav[aria-label=Main] [aria-current=page]', // Marked link of the main menu
    currentMoneyTab: 'nav[aria-label=Money] [aria-current=page]', // Marked tab of the money section
};

export default selectors;
