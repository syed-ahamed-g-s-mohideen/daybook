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
        // Keeps the pages of the app, and the unit tests of its code, small enough to read in one go.
        files: [
            'web/src/**/*.{ts,tsx}',
            'tests/unit/web/**/*.ts',
            'tests/unit/{foldGeometry,testNames,useBook}.test.ts',
        ],
        rules: { 'max-lines': ['error', 400] },
    },
    {
        // Every function says what it is for, what it takes and what it gives back.
        files: ['**/*.{ts,tsx,js,mjs}'],
        rules: {
            'jsdoc/multiline-blocks': ['error', { noSingleLineBlocks: true, singleLineTags: [] }],
            'jsdoc/require-jsdoc': [
                'error',
                {
                    checkConstructors: true,
                    exemptEmptyConstructors: false,
                    minLineCount: 0,
                    require: {
                        ArrowFunctionExpression: true,
                        ClassDeclaration: true,
                        ClassExpression: true,
                        FunctionDeclaration: true,
                        FunctionExpression: true,
                        MethodDefinition: true,
                    },
                },
            ],
            'jsdoc/require-description': 'error',
            // The options are spelled out, because a severity alone would keep the looser ones from above.
            'jsdoc/require-param': ['error', { checkDestructured: true }],
            'jsdoc/require-param-description': 'error',
            'jsdoc/require-returns': 'error',
            'jsdoc/require-returns-description': 'error',
            'jsdoc/check-param-names': ['error', { checkDestructured: true }],
        },
    },
    { files: ['cypress/**/*.ts'], extends: [cypress.configs.recommended] },
    {
        files: ['tests/playwright/**/*.ts'],
        extends: [playwright.configs['flat/recommended']],
        rules: { 'playwright/expect-expect': ['error', { assertFunctionPatterns: ['^check[A-Z]', '^verify'] }] },
    },
);
