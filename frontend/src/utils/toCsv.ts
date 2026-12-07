export function rowsToCsv(columns: string[], rows: Record<string, string | number>[]): string {
  const escape = (value: string | number): string => {
    const str = String(value);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const header = columns.map(escape).join(",");
  const body = rows.map((row) => columns.map((col) => escape(row[col] ?? "")).join(","));
  return [header, ...body].join("\n");
}
