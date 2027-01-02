/**
 * Takes WebGL away from every page that loads from now on, as a browser without it would. Other drawing is left alone.
 */
export function refuseWebGl() {
    cy.on('window:before:load', (win) => {
        const prototype = win.HTMLCanvasElement.prototype;
        const real = prototype.getContext;
        cy.stub(prototype, 'getContext')
            .callsFake(function (this: HTMLCanvasElement, type: string, options?: object) {
                return type.startsWith('webgl') ? null : real.call(this, type, options);
            })
            .as('getContext');
    });
}
