export interface Row { id: number; label?: string }
export type Id = Row["id"];
export function pick<T extends Row>(rows: T[], id: Id): T | undefined {
  return rows.find(row => row.id === id);
}
