/**
 * The entries of the journal, one for each day.
 */
import type { JournalEntry } from '../../../shared/schemas';

/**
 * Puts the entry of a day in place of the old one, as the server does.
 * @param entries - All entries.
 * @param entry - The new entry of its day.
 * @returns The entries, without the day when the entry is empty.
 */
export function withEntry(entries: JournalEntry[], entry: JournalEntry): JournalEntry[] {
    const others = entries.filter((other) => other.date !== entry.date);
    return entry.text || entry.mood ? [...others, entry] : others;
}

/**
 * The entries of the days before today.
 * @param entries - All entries.
 * @param today - Date of today.
 * @returns The earlier ones, newest first.
 */
export function earlierEntries(entries: JournalEntry[], today: string): JournalEntry[] {
    return entries.filter((entry) => entry.date < today).sort((a, b) => b.date.localeCompare(a.date));
}
