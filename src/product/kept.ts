import type { Scoped } from "../server/scoped.ts";
import type { LetterRow, LineRow } from "./records.ts";

/** Why only an owner can delete each of these. */
export const WHY = { statement: "This statement was checked.", letter: "This letter was marked as sent." };

export type KeptLine = Omit<LineRow, "id" | "statement_id" | "position">;
/** The lines of a statement without our own numbers for them. */
export const plainLines = (lines: LineRow[]): KeptLine[] => lines.map(({ order_no, invoice, customer, invoice_date, sales, pct, commission }) => ({ order_no, invoice, customer, invoice_date, sales, pct, commission }));
export type CheckedRow = { id: string; statement_id: string; through: string | null; total: number | null; lines: string; checked_by: string; checked_at: string; changed_by: string; created_at: string };
/** Earlier versions of a statement that somebody checked, newest first. */
export const checkedBefore = (data: Scoped, statement: string) => data.list<CheckedRow>("checked_statement", { where: { statement_id: statement }, desc: true });

export type SentRow = Pick<LetterRow, "id" | "body" | "tracking" | "answered_on" | "answer_note" | "created_at"> & { letter_id: string; sent_on: string; back_by: string };
/** The letter as it was sent, for each time the day was cleared, newest first. */
export const sentBefore = (data: Scoped, letter: string) => data.list<SentRow>("sent_letter", { where: { letter_id: letter }, desc: true });
