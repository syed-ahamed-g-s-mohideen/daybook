import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

const TEST_ROOTS = ['cypress/e2e', 'tests/playwright', 'tests/unit', 'tests'];

type UseCaseRow = {
    line: number;
    fileRef: string;
    title: string;
};

type Scope = {
    arrays: Map<string, ts.ArrayLiteralExpression>;
    strings: Map<string, string>;
    vars: Map<string, string>;
};

/**
 * Unwraps TypeScript type assertions and parentheses around an expression.
 * @param node - Expression to unwrap.
 * @returns The underlying expression.
 */
function unwrap(node: ts.Expression): ts.Expression {
    let current = node;

    while (
        ts.isParenthesizedExpression(current) ||
        ts.isAsExpression(current) ||
        ts.isSatisfiesExpression(current) ||
        ts.isTypeAssertionExpression(current)
    ) {
        current = current.expression;
    }

    return current;
}

/**
 * Reads a static string value from a literal or identifier in scope.
 * @param node - Expression to evaluate.
 * @param scope - Active variable and string bindings.
 * @returns The resolved string, or undefined when dynamic.
 */
function readString(node: ts.Expression, scope: Scope): string | undefined {
    const expr = unwrap(node);

    if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) return expr.text;
    if (ts.isIdentifier(expr)) return scope.vars.get(expr.text) ?? scope.strings.get(expr.text);

    return undefined;
}

/**
 * Evaluates a test title expression (string literal or template literal) within the active scope.
 * @param node - Title argument AST node.
 * @param sf - Source file containing the node.
 * @param scope - Active loop and constant bindings.
 * @returns The evaluated title, or undefined if it cannot be resolved statically.
 */
function evaluateTitle(node: ts.Expression, sf: ts.SourceFile, scope: Scope): string | undefined {
    const expr = unwrap(node);

    if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) return expr.text;
    if (!ts.isTemplateExpression(expr)) return readString(expr, scope);

    let result = expr.head.text;

    for (const span of expr.templateSpans) {
        const part = span.expression;
        let value: string | undefined;

        if (ts.isIdentifier(part)) {
            value = scope.vars.get(part.text) ?? scope.strings.get(part.text);
        } else if (ts.isPropertyAccessExpression(part)) {
            const fullKey = part.getText(sf);
            value = scope.vars.get(fullKey);
            if (value === undefined && part.name.text === 'name') value = '<page>';
        }

        if (value === undefined) return undefined;
        result += value + span.literal.text;
    }

    return result;
}

/**
 * Expands printf-style placeholders (%s, %j, %d) in an it.each / test.each title template.
 * @param template - Title template string.
 * @param row - Values for a single table row.
 * @returns Expanded test title.
 */
function formatEachTitle(template: string, row: string[]): string {
    let index = 0;

    return template.replace(/%[sjd]/g, (token) => {
        const value = row[index++];
        if (value === undefined) return token;
        return token === '%j' ? JSON.stringify(value) : value;
    });
}

/**
 * Extracts string values for every row of an array used by it.each / test.each.
 * @param arrayNode - Array literal passed to .each(...).
 * @param scope - Active bindings for resolving identifier entries.
 * @returns List of value tuples, one per row.
 */
function extractEachRows(arrayNode: ts.ArrayLiteralExpression, scope: Scope): string[][] {
    const rows: string[][] = [];

    for (const element of arrayNode.elements) {
        const item = unwrap(element);

        if (ts.isArrayLiteralExpression(item)) {
            rows.push(item.elements.map((entry) => readString(entry, scope) ?? ''));
        } else {
            const value = readString(item, scope);
            if (value !== undefined) rows.push([value]);
        }
    }

    return rows;
}

/**
 * Builds child variable bindings for one iteration of a destructuring or identifier loop parameter.
 * @param binding - Parameter name or binding pattern.
 * @param element - Array element AST node for this iteration.
 * @param scope - Parent scope.
 * @returns Map of bound names to string values for this iteration.
 */
function bindIteration(binding: ts.BindingName, element: ts.Expression, scope: Scope): Map<string, string> {
    const nextVars = new Map(scope.vars);
    const item = unwrap(element);

    if (ts.isIdentifier(binding)) {
        const value = readString(item, scope);
        if (value !== undefined) nextVars.set(binding.text, value);
    } else if (ts.isObjectBindingPattern(binding) && ts.isObjectLiteralExpression(item)) {
        const props = new Map<string, string>();

        for (const prop of item.properties) {
            if (!ts.isPropertyAssignment(prop)) continue;
            const key = ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : undefined;
            const value = readString(prop.initializer, scope);
            if (key && value !== undefined) props.set(key, value);
        }

        for (const el of binding.elements) {
            if (!ts.isIdentifier(el.name)) continue;
            const propName =
                el.propertyName && (ts.isIdentifier(el.propertyName) || ts.isStringLiteral(el.propertyName))
                    ? el.propertyName.text
                    : el.name.text;
            const value = props.get(propName);
            if (value !== undefined) nextVars.set(el.name.text, value);
        }
    } else if (ts.isArrayBindingPattern(binding) && ts.isArrayLiteralExpression(item)) {
        binding.elements.forEach((el, index) => {
            if (!ts.isBindingElement(el) || !ts.isIdentifier(el.name)) return;
            const entry = item.elements[index];
            if (!entry) return;
            const value = readString(entry, scope);
            if (value !== undefined) nextVars.set(el.name.text, value);
        });
    }

    return nextVars;
}

/**
 * Checks whether a call expression registers a test (it, test, or their modifiers).
 * @param callee - Callee expression of a CallExpression.
 * @returns True when the callee is a test registration function.
 */
function isTestCall(callee: ts.Expression): boolean {
    if (ts.isIdentifier(callee)) return callee.text === 'it' || callee.text === 'test';
    if (ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression)) {
        const root = callee.expression.text;
        const prop = callee.name.text;
        return (root === 'it' || root === 'test') && (prop === 'only' || prop === 'skip' || prop === 'fail');
    }
    return false;
}

/**
 * Checks whether a test is marked so that it proves nothing.
 * @param callee - Callee expression of a test.
 * @returns True for `.skip` and `.fail`.
 */
function isOff(callee: ts.Expression): boolean {
    return ts.isPropertyAccessExpression(callee) && callee.name.text !== 'only';
}

/**
 * Resolves an expression to an ArrayLiteralExpression when it is an inline array or known local variable.
 * @param expr - Array expression or identifier.
 * @param scope - Active scope holding array variable declarations.
 * @returns The array literal AST node, or undefined if unresolved.
 */
function resolveArray(expr: ts.Expression, scope: Scope): ts.ArrayLiteralExpression | undefined {
    const clean = unwrap(expr);

    if (ts.isArrayLiteralExpression(clean)) return clean;
    if (ts.isIdentifier(clean)) return scope.arrays.get(clean.text);
    return undefined;
}

/**
 * Extracts all static and loop-expanded test titles declared in a TypeScript test file.
 * @param filePath - Path to the test file.
 * @returns Every title in the file, and those of tests that are skipped or expected to fail.
 */
function extractTestTitles(filePath: string): { titles: Set<string>; notRun: Set<string> } {
    const source = readFileSync(filePath, 'utf8');
    const sf = ts.createSourceFile(filePath, source, ts.ScriptTarget.Latest, true);
    const titles = new Set<string>();
    const notRun = new Set<string>();

    /**
     * Walks a statement list or AST subtree, tracking local array/string bindings and expanding loops.
     * @param node - Current AST node.
     * @param scope - Active lexical bindings.
     */
    const visit = (node: ts.Node, scope: Scope): void => {
        if (ts.isBlock(node) || ts.isSourceFile(node)) {
            const blockScope: Scope = {
                arrays: new Map(scope.arrays),
                strings: new Map(scope.strings),
                vars: new Map(scope.vars),
            };

            for (const stmt of node.statements) {
                if (ts.isVariableStatement(stmt)) {
                    for (const decl of stmt.declarationList.declarations) {
                        if (!ts.isIdentifier(decl.name) || !decl.initializer) continue;
                        const init = unwrap(decl.initializer);

                        if (ts.isArrayLiteralExpression(init)) {
                            blockScope.arrays.set(decl.name.text, init);
                        } else {
                            const str = readString(init, blockScope);
                            if (str !== undefined) blockScope.strings.set(decl.name.text, str);
                        }
                    }
                }
                visit(stmt, blockScope);
            }
            return;
        }

        if (ts.isForOfStatement(node)) {
            const decl = ts.isVariableDeclarationList(node.initializer)
                ? node.initializer.declarations[0]?.name
                : undefined;
            const arrayNode = resolveArray(node.expression, scope);

            if (decl && arrayNode) {
                for (const element of arrayNode.elements) {
                    const nextScope: Scope = {
                        arrays: scope.arrays,
                        strings: scope.strings,
                        vars: bindIteration(decl, element, scope),
                    };
                    visit(node.statement, nextScope);
                }
                return;
            }

            const isRoutes = ts.isIdentifier(node.expression) && node.expression.text === 'ROUTES';
            if (decl && ts.isIdentifier(decl) && isRoutes) {
                const nextVars = new Map(scope.vars);
                nextVars.set(`${decl.text}.name`, '<page>');
                visit(node.statement, { arrays: scope.arrays, strings: scope.strings, vars: nextVars });
                return;
            }
        }

        if (ts.isCallExpression(node)) {
            // Handle it.each([...])('template %s', ...) and test.each([...])(...)
            if (ts.isCallExpression(node.expression) && ts.isPropertyAccessExpression(node.expression.expression)) {
                const eachTarget = node.expression.expression;
                const isEach =
                    eachTarget.name.text === 'each' &&
                    ts.isIdentifier(eachTarget.expression) &&
                    (eachTarget.expression.text === 'it' || eachTarget.expression.text === 'test');

                if (isEach) {
                    const tableArg = node.expression.arguments[0];
                    const titleArg = node.arguments[0];
                    const arrayNode = tableArg ? resolveArray(tableArg, scope) : undefined;
                    const template = titleArg ? evaluateTitle(titleArg, sf, scope) : undefined;

                    if (arrayNode && template !== undefined) {
                        for (const row of extractEachRows(arrayNode, scope)) {
                            titles.add(formatEachTitle(template, row));
                        }
                        return;
                    }
                }
            }

            // Handle array.forEach((item) => { ... })
            if (ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'forEach') {
                const arrayNode = resolveArray(node.expression.expression, scope);
                const callback = node.arguments[0];

                if (
                    arrayNode &&
                    callback &&
                    (ts.isArrowFunction(callback) || ts.isFunctionExpression(callback)) &&
                    callback.parameters[0]
                ) {
                    const paramName = callback.parameters[0].name;

                    for (const element of arrayNode.elements) {
                        const nextScope: Scope = {
                            arrays: scope.arrays,
                            strings: scope.strings,
                            vars: bindIteration(paramName, element, scope),
                        };
                        visit(callback.body, nextScope);
                    }
                    return;
                }
            }

            // Handle direct it(...) / test(...) calls
            if (isTestCall(node.expression) && node.arguments[0]) {
                const title = evaluateTitle(node.arguments[0], sf, scope);
                if (title !== undefined) titles.add(title);
                if (title !== undefined && isOff(node.expression)) notRun.add(title);
            }
        }

        ts.forEachChild(node, (child) => visit(child, scope));
    };

    visit(sf, { arrays: new Map(), strings: new Map(), vars: new Map() });
    return { titles, notRun };
}

/**
 * Parses USE_CASES.md and extracts every documented test reference outside "## Not tested".
 * @param markdownPath - Path to USE_CASES.md.
 * @returns List of parsed rows and any malformed table rows.
 */
function parseUseCases(markdownPath: string): { rows: UseCaseRow[]; errors: string[] } {
    const lines = readFileSync(markdownPath, 'utf8').split(/\r?\n/);
    const rows: UseCaseRow[] = [];
    const errors: string[] = [];
    let section = '';

    lines.forEach((raw, index) => {
        const line = index + 1;
        const trimmed = raw.trim();

        if (trimmed.startsWith('## ')) {
            section = trimmed.slice(3).trim();
            return;
        }
        if (section === 'Not tested' || !trimmed.startsWith('|')) return;

        const cells = trimmed
            .split('|')
            .slice(1, -1)
            .map((cell) => cell.trim());

        if (cells.length < 2) return;
        const [first, second] = cells;
        if (first === 'Case' || /^-+$/.test(first)) return;

        const match = /^`([^`]+)`:\s*(.+)$/.exec(second);
        if (!match) {
            errors.push(`USE_CASES.md:${line} — expected "\`<file>\`: <test title>", found: ${second}`);
            return;
        }

        rows.push({ line, fileRef: match[1], title: match[2] });
    });

    return { rows, errors };
}

/**
 * Finds the matching test file for a relative reference listed in USE_CASES.md.
 * @param fileRef - Path fragment such as "today.cy.ts" or "ui/money.spec.ts".
 * @returns Relative path from repository root, or undefined when missing.
 */
function resolveTestFile(fileRef: string): string | undefined {
    for (const root of TEST_ROOTS) {
        const candidate = join(root, fileRef);
        if (existsSync(candidate)) return candidate;
    }
    return undefined;
}

/**
 * Verifies every test reference in USE_CASES.md against the actual test files and exits non-zero on drift.
 */
function main(): void {
    const { rows, errors } = parseUseCases('USE_CASES.md');
    const cache = new Map<string, ReturnType<typeof extractTestTitles>>();

    for (const row of rows) {
        const resolved = resolveTestFile(row.fileRef);

        if (!resolved) {
            errors.push(`USE_CASES.md:${row.line} — test file not found: ${row.fileRef}`);
            continue;
        }

        let found = cache.get(resolved);
        if (!found) {
            found = extractTestTitles(resolved);
            cache.set(resolved, found);
        }

        if (found.notRun.has(row.title)) {
            errors.push(`USE_CASES.md:${row.line} — test is skipped or expected to fail: "${row.title}"`);
        } else if (!found.titles.has(row.title)) {
            errors.push(`USE_CASES.md:${row.line} — test title not found in ${row.fileRef}: "${row.title}"`);
        }
    }

    if (errors.length > 0) {
        for (const error of errors) console.error(error);
        process.exit(1);
    }

    console.log(`Checked ${rows.length} use-case rows across ${cache.size} test files: all matched.`);
}

main();
