import { readFileSync } from 'node:fs';

/**
 * Prints the result of `npm run test:mutation` as a Markdown table, with every planted fault that no test noticed.
 */
type Mutant = { status: string; mutatorName: string; replacement?: string; location: { start: { line: number } } };
type Report = { files: Record<string, { source: string; mutants: Mutant[] }> };

const report = JSON.parse(readFileSync('coverage/mutation/mutation.json', 'utf8')) as Report;
const caught = (mutant: Mutant) => mutant.status === 'Killed' || mutant.status === 'Timeout';
const counted = (mutant: Mutant) => caught(mutant) || mutant.status === 'Survived' || mutant.status === 'NoCoverage';
const code = (text: string) => `\`${text.replace(/\s+/g, ' ').replaceAll('|', '\\|').slice(0, 80)}\``;

const rows = Object.entries(report.files).map(([file, { source, mutants }]) => ({
    file,
    lines: source.split('\n'),
    faults: mutants.filter(counted),
}));
const share = (faults: Mutant[]) => `${((faults.filter(caught).length / faults.length) * 100).toFixed(1)}%`;
const all = rows.flatMap((row) => row.faults);

console.log(`## The unit tests catch ${share(all)} of ${all.length} planted faults\n`);
console.log('| File | Planted | Caught |\n| --- | --- | --- |');
for (const { file, faults } of rows) console.log(`| ${file} | ${faults.length} | ${share(faults)} |`);

console.log('\n### Not noticed by any test\n\n| Line | Code | Fault |\n| --- | --- | --- |');
for (const { file, lines, faults } of rows) {
    for (const { location, mutatorName, replacement = '' } of faults.filter((fault) => !caught(fault))) {
        const { line } = location.start;
        console.log(`| ${file}:${line} | ${code(lines[line - 1].trim())} | ${mutatorName}: ${code(replacement)} |`);
    }
}
