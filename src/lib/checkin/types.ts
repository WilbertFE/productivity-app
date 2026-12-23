export interface CheckIn {
  day: string;
  /** 1 to 5, or null when skipped */
  mood: number | null;
  /** 1 to 5, or null when skipped */
  energy: number | null;
  note: string | null;
}
