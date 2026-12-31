import { describe, expect, it } from 'vitest';
import { compareVersions, measure, readReason, type Version } from '../../scripts/check-tests-kept';

const SPEC = 'cypress/e2e/bills.cy.ts';
const CHECKED = "it('pays once', () => { cy.get('li').should('have.length', 1); });";

/**
 * Builds a version of the code from one spec, next to a coverage config.
 * @param spec - Code of the spec.
 * @param config - The coverage config.
 * @returns The files.
 */
const version = (spec: string, config = '{ "lines": 100, "include": ["web/**"], "exclude": [] }'): Version =>
    new Map([
        [SPEC, spec],
        ['.nycrc.json', config],
    ]);

describe('the comparison of tests with the branch before', () => {
    it('finds nothing when a test is added', () => {
        expect(compareVersions(version(CHECKED), version(`${CHECKED}\n${CHECKED}`))).toEqual([]);
    });

    it.each([
        ['a test that is gone', '', 'cypress: 1 tests became 0'],
        ['a skipped test', CHECKED.replace('it(', 'it.skip('), `${SPEC}: 1 new ".skip"`],
        ['a test that runs alone', CHECKED.replace('it(', 'it.only('), `${SPEC}: 1 new ".only"`],
        [
            'an exact check that became a loose one',
            CHECKED.replace("'have.length'", "'have.length.gte'"),
            `${SPEC}: 1 exact checks fewer, 1 loose ones more`,
        ],
        [
            'a click on a covered button',
            CHECKED.replace('.should(', '.click({ force: true }).should('),
            `${SPEC}: 1 new "force: true"`,
        ],
        ['a fixed wait', CHECKED.replace('cy.get', 'cy.wait(500); cy.get'), `${SPEC}: 1 new "fixed wait"`],
        ['a comment that hides code', `/* istanbul ignore next */ ${CHECKED}`, `${SPEC}: 1 new "istanbul ignore"`],
    ])('finds %s', (_, spec, finding) => {
        expect(compareVersions(version(CHECKED), version(spec))).toEqual([finding]);
    });

    it.each([
        ['a lower limit', '{ "lines": 90, "include": ["web/**"], "exclude": [] }', 'lines went from 100% to 90%'],
        ['fewer files', '{ "lines": 100, "include": [], "exclude": [] }', 'web/** is left out'],
        ['a hidden file', '{ "lines": 100, "include": ["web/**"], "exclude": ["a.ts"] }', 'a.ts is hidden'],
    ])('finds coverage with %s', (_, config, what) => {
        expect(compareVersions(version(CHECKED), version(CHECKED, config))).toEqual([
            `.nycrc.json: coverage checks less, ${what}`,
        ]);
    });

    it('counts each row of a table as a test, and no word in a text', () => {
        const table = "it.each([['a', 1], ['b', 2]])('adds %s', () => {});";

        expect(measure('a.test.ts', `${table} const text = \`${'${name}'} /* istanbul ignore */\`;`)).toEqual({
            tests: 2,
            shortcuts: new Map(),
            exact: 0,
            loose: 0,
        });
    });
});

describe('the way a person allows weaker tests', () => {
    const label = 'tests-changed-on-purpose';

    it.each([
        ['needs the label', [], 'Tests changed: the page was removed', undefined],
        ['needs a reason', [label], 'Tests changed:', undefined],
        ['takes both', [label], 'Why\r\nTests changed: the page was removed\r\n', 'the page was removed'],
    ])('%s', (_, labels, body, reason) => {
        expect(readReason(labels, body)).toBe(reason);
    });
});
