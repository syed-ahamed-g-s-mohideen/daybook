import { localDate } from '../../../shared/dates';
import { signedInAs } from '../scope';

/**
 * What is printed on the covers, for the pages drawn by React and for the copies that swing.
 * @returns The lines.
 */
export function coverText() {
    const year = localDate(new Date()).slice(0, 4);

    return {
        edition: `${year} · Personal edition`,
        spiralEdition: `${year} · Spiral edition`,
        line: 'Your days, money and notes',
        owner: `This book belongs to ${signedInAs().username}`,
        end: `End of chapters · ${year}`,
        hint: 'Pull the edge or click to open',
    };
}
