const selectors = {
    stage: '#book-stage',
    deviceFrame: '#device-frame',
    pcLeft: '#pc-left',
    pcRight: '#pc-right',
    padLive: '#pad-live',
    pcTab: (name: string) => `[data-test="pc-tab-${name}"]`,
    padTab: (name: string) => `[data-test="pad-tab-${name}"]`,
    currentPcTab: 'nav.diary-tabs-col [aria-current="page"]',
    currentPadTab: 'nav.pad-bottom-tabs [aria-current="page"]',
    resetData: '[data-test="reset-data"]',
    error: '[data-test="error"]',
    retryLoad: '[data-test="retry-load"]',
    cover: (which: 'front' | 'back') => `[data-test="closed-cover-${which}"]`,
    coverBoard: '.closed-cover-board',
    coverAction: (which: 'front' | 'back') =>
        which === 'front' ? '[data-test="open-journal-btn"]' : '[data-test="reopen-journal-btn"]',
    padCoverAction: '[data-test="pad-cover-action"]',
    closedRibbon: '[data-test="closed-ribbon"]',
    spineRibbon: '[data-test="spine-ribbon"]',
    closeStrip: (which: 'front' | 'back') => `[data-test="close-${which}-strip"]`,
    peel: (dir: 'prev' | 'next') => `[data-test="peel-${dir}"]`,
    padFlip: (side: 'left' | 'right') => `[data-test="pad-flip-${side}"]`,
    padBackBanner: '[data-test="pad-back-banner"]',
    padBringFront: '[data-test="pad-bring-front"]',
};

export default selectors;
