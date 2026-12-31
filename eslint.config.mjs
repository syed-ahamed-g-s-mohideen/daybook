import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import cypress from 'eslint-plugin-cypress';
import jsdoc from 'eslint-plugin-jsdoc';
import playwright from 'eslint-plugin-playwright';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
    {
        ignores: [
            'dist*',
            'coverage',
            '.stryker-tmp',
            '.nyc_output',
            'data',
            'playwright-report',
            'test-results',
            'tests/load',
        ],
    },
    js.configs.recommended,
    tseslint.configs.recommended,
    jsdoc.configs['flat/recommended-typescript-error'],
    {
        languageOptions: { globals: { ...globals.node, ...globals.browser } },
        rules: {
            'jsdoc/require-jsdoc': [
                'error',
                {
                    require: { MethodDefinition: true, ClassDeclaration: true },
                    checkConstructors: false,
                    // Functions and methods of one or two statements explain themselves.
                    minLineCount: 5,
                },
            ],
            'jsdoc/require-param': ['error', { checkDestructured: false }],
            'jsdoc/check-param-names': ['error', { checkDestructured: false }],
            'jsdoc/require-returns-type': 'off',
        },
    },
    { files: ['web/**/*.{ts,tsx}'], extends: [reactHooks.configs.flat.recommended] },
    {
        files: ['web/src/**/*.{ts,tsx}'],
        rules: {
            // Keeps the pages of the app small enough to read in one go.
            'max-lines': ['error', 400],
            'jsdoc/multiline-blocks': ['error', { noSingleLineBlocks: true, singleLineTags: [] }],
        },
    },
    { files: ['cypress/**/*.ts'], extends: [cypress.configs.recommended] },
    {
        files: ['tests/playwright/**/*.ts'],
        extends: [playwright.configs['flat/recommended']],
        rules: { 'playwright/expect-expect': ['error', { assertFunctionPatterns: ['^verify'] }] },
    },
);
