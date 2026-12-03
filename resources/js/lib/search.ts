/** Lower case without spaces, so "nasiuduk" finds "Nasi Uduk" and "nasi uduk" finds "NasiUduk". */
const normalize = (text: string): string => text.toLowerCase().replace(/\s+/g, '');

/** Whether any of the fields contains the search text, ignoring case and spaces. An empty search matches everything. */
export function matchesSearch(query: string, ...fields: (string | null | undefined)[]): boolean {
    const needle = normalize(query);

    return needle === '' || fields.some((field) => field != null && normalize(field).includes(needle));
}
