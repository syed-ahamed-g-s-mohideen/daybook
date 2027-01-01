/**
 * Takes WebGL away from the open page, as a browser without it would. Other drawing is left alone.
 * @returns The chain.
 */
export function refuseWebGl() {
    return cy.window().then((win) => {
        const prototype = win.HTMLCanvasElement.prototype;
        const real = prototype.getContext;
        cy.stub(prototype, 'getContext')
            .callsFake(function (this: HTMLCanvasElement, type: string, options?: object) {
                return type.startsWith('webgl') ? null : real.call(this, type, options);
            })
            .as('getContext');
    });
}
