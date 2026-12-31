/**
 * Makes one API address answer with a server failure.
 * @param method - HTTP method.
 * @param pathname - Path, such as "/api/todos". A "*" stands for one part of it.
 * @param message - Reason the pages are expected to show.
 * @returns The chain.
 */
export function failRequest(method: string, pathname: string, message: string) {
    return cy.intercept({ method, pathname }, { statusCode: 500, body: { error: message } });
}

/**
 * Makes one API address answer with a server failure the first time only.
 * @param method - HTTP method.
 * @param pathname - Path, such as "/api/todos".
 * @param message - Reason the pages are expected to show.
 * @returns The chain.
 */
export function failOnce(method: string, pathname: string, message: string) {
    return cy.intercept({ method, pathname, times: 1 }, { statusCode: 500, body: { error: message } });
}

/**
 * Holds requests to an address until the returned step runs.
 * @param method - HTTP method.
 * @param pathname - Path, such as "/api/todos". A "*" stands for one part of it.
 * @returns A step that lets the held requests through.
 */
export function holdRequest(method: string, pathname: string) {
    /**
     * Lets the held requests go on; replaced as soon as there is something to let go.
     */
    let release = () => {};
    const released = new Cypress.Promise<void>((resolve) => {
        /**
         * Resolves the promise that the held requests wait for.
         */
        release = () => {
            resolve();
        };
    });

    cy.intercept({ method, pathname }, (request) => released.then(() => request.continue())).as('held');
    return () => cy.then(release);
}

/**
 * Checks that exactly one request is being held.
 */
export function verifyOneRequestHeld() {
    cy.get('@held.all').should('have.length', 1); // call once the page has shown the result
}

// What the pages do when the person comes back to the window from another one.
/**
 * Tells the page that its window has the focus again, which makes it load anew.
 */
export function returnToWindow() {
    cy.window().trigger('focus');
}

/**
 * Holds only the first request to an address, so that its answer arrives after a later one.
 * @param method - HTTP method.
 * @param pathname - Path of the address.
 * @param reply - Answer to give in place of the server's.
 * @param reply.statusCode - Its status.
 * @param reply.body - Its JSON body.
 * @returns A step that lets it through and waits until the page has had it.
 */
export function holdFirst(method: string, pathname: string, reply?: { statusCode: number; body: object }) {
    /**
     * Lets the held request go on; replaced as soon as there is something to let go.
     */
    let release = () => {};
    const released = new Cypress.Promise<void>((resolve) => {
        /**
         * Resolves the promise that the held request waits for.
         */
        release = () => {
            resolve();
        };
    });

    cy.intercept({ method, pathname, times: 1 }, (request) =>
        released.then(() => (reply ? request.reply(reply) : request.continue())),
    ).as('late');

    return () => {
        cy.then(release);
        // The browser records a request only once the whole answer is in the page.
        cy.wait('@late').then(({ request }) => {
            cy.window().should((page) => expect(page.performance.getEntriesByName(request.url)).to.not.be.empty);
        });
        // Then two frames give the page time to act on it.
        cy.window().then(
            (page) =>
                new Cypress.Promise((resolve) => {
                    page.requestAnimationFrame(() => page.requestAnimationFrame(resolve));
                }),
        );
    };
}

/**
 * Watches a request and returns a step that waits until its response has arrived and the page has drawn.
 * @param method - HTTP method.
 * @param pathname - Path of the address.
 * @param alias - Name for the watched request.
 * @returns A step that waits for the watched response and two animation frames.
 */
export function watchRequest(method: string, pathname: string, alias: string) {
    cy.intercept({ method, pathname }).as(alias);

    return () => {
        cy.wait(`@${alias}`).then(({ request }) => {
            cy.window().should((page) => expect(page.performance.getEntriesByName(request.url)).to.not.be.empty);
        });
        cy.window().then(
            (page) =>
                new Cypress.Promise((resolve) => {
                    page.requestAnimationFrame(() => page.requestAnimationFrame(resolve));
                }),
        );
    };
}
