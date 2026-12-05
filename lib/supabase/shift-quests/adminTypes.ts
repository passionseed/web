/** Admin-only oversight. Display names only, never Discord IDs or contact details. */
export interface AdminIslandProject {
  slot: number;
  name: string;
  route: string;
  ambition: string | null;
  milestones: number[];
  members: string[];
  waitingReview: number;
  openHelp: number;
  checkinsWeek: number;
  lastActivity: string;
}

export interface AdminIslandOverview {
  projects: AdminIslandProject[];
  /** Opens and daily lines, the last 7 days, counts only (20261130100000). Null or absent: not read. */
  opens?: import("@/lib/shift-island/daily").AdminIslandOpens | null;
}
