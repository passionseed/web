/**
 * Labels on /hackathon/island. Functional placeholders: every Thai line waits
 * for a native review before the event ([TH-REVIEW]). No marketing copy and no
 * em dashes. Element names come from lib/elemental/core ELEMENT_LABELS.
 */
export const ISLAND_COPY = {
  // [TH-REVIEW] page title (browser tab and heading).
  title: "เกาะ Elemental",
  // [TH-REVIEW] one line under the heading: what the picture is. The tree grows with the columns the
  // team has written on its board (founder decision 2026-12-06), full grown at all 7.
  lede: "ทุกแปลงคือโปรเจกต์ของแต่ละทีม ต้นไม้โตตามช่องบนบอร์ดที่ทีมเขียนแล้ว ครบ 7 ช่องคือโตเต็มต้น",
  // [TH-REVIEW] alt text for the island picture with teams on it.
  pictureAlt: (teams: number) => `ภาพเกาะ Elemental มี ${teams} ทีม`,
  // [TH-REVIEW] alt text for the island picture before any team has a plot.
  plazaAlt: "ภาพเกาะ Elemental ยังมีแค่ลานกลางเกาะ",
  // [TH-REVIEW] link that opens the full-size picture (for zooming on a phone).
  openPicture: "เปิดภาพเต็ม",
  // [TH-REVIEW] heading over the five element level bars.
  levelsHeading: "ระดับของแต่ละธาตุ",
  // [TH-REVIEW] under a bar: board columns written and teams for that element.
  levelLine: (level: number, teams: number) => `เขียนบอร์ดแล้ว ${level} ช่อง · ${teams} ทีม`,
  // [TH-REVIEW] heading over the plot legend.
  legendHeading: "แปลงบนเกาะ",
  // [TH-REVIEW] legend column headers.
  legendPlot: "แปลง",
  legendProject: "โปรเจกต์",
  legendElement: "ธาตุ",
  // [TH-REVIEW] the legend before any team has a plot.
  legendEmpty: "ยังไม่มีทีมบนเกาะ ตอนนี้มีแค่ลานกลางเกาะ",
  // [TH-REVIEW] the island cannot be read right now.
  unavailable: "ตอนนี้ยังแสดงเกาะไม่ได้ ลองใหม่อีกครั้งในอีกสักครู่",
  // [TH-REVIEW] screen mode: the page refreshes itself.
  screenNote: "อัปเดตทุก 60 วินาที",

  // ---- The live island: plot buttons and the plot sheet ----
  // [TH-REVIEW] screen-reader name of the group of plot buttons over the island.
  plotsGroup: "แปลงบนเกาะ แตะเพื่อดูบอร์ดของทีม",
  // [TH-REVIEW] a plot button's name: team (or plot number), element, tree stage out of 7.
  plotButton: (name: string, element: string, stage: number) => `${name} ธาตุ${element} ต้นไม้ระดับ ${stage} จาก 7`,
  // [TH-REVIEW] added to the plot button's name, and the small tag over the plot, for the student's own team.
  mine: "ทีมของคุณ",
  // [TH-REVIEW] phones: show the whole island at once / zoom back in so plots are easy to tap.
  zoomWhole: "ดูทั้งเกาะ",
  zoomClose: "ขยายให้แตะง่าย",
  // [TH-REVIEW] one line under the heading, only for a signed-in student with a plot.
  mineLine: "แปลงของทีมคุณมีกรอบสีขาว แตะเพื่อดูว่าช่องไหนยังว่าง",
  // [TH-REVIEW] button that opens the student's own plot sheet.
  openMine: "ดูแปลงของทีมคุณ",
  // [TH-REVIEW] plot sheet: the tree's stage, and how many board columns the team has written.
  sheetStage: (stage: number) => `ต้นไม้ระดับ ${stage}/7`,
  sheetFilled: (filled: number) => `เขียนบอร์ดแล้ว ${filled} จาก 7 ช่อง`,
  // [TH-REVIEW] plot sheet: heading over the 7 columns, and each column's state (words, not only colour).
  columnsHeading: "ช่องบนบอร์ดของทีม",
  columnFilled: "เขียนแล้ว",
  columnEmpty: "ยังว่าง",
  // [TH-REVIEW] own plot sheet: the empty columns, or all 7 written.
  mineEmpty: (columns: string) => `ช่องที่ยังว่าง: ${columns}`,
  mineAllFilled: "ครบทั้ง 7 ช่องแล้ว ต้นไม้โตเต็มต้น",
  // [TH-REVIEW] own plot sheet: opens the team's board.
  openBoard: "เปิดบอร์ดทีม",
  // [TH-REVIEW] own plot sheet when this account has no board link: where to find it.
  noBoard: "บัญชีนี้ยังไม่เห็นบอร์ดของทีม เปิดได้จากหน้าโฮม Elemental",
  // [TH-REVIEW] link to the Elemental home from that line.
  homeLink: "ไปหน้าโฮม",
  // [TH-REVIEW] closes the plot sheet.
  close: "ปิด",

  // ---- The full-screen island: the title card and the floating controls ----
  // [TH-REVIEW] screen-reader name of the title card's button that shows / hides the explanation line.
  showLede: "อ่านคำอธิบายเกาะ",
  hideLede: "ซ่อนคำอธิบายเกาะ",
  // [TH-REVIEW] floating button that opens one sheet with the five element level bars and the list of plots (short, it sits on the map).
  legendButton: "รายชื่อแปลง",
  // [TH-REVIEW] control-bar button that opens the ranking (HAC-118) in a sheet.
  rankingButton: "อันดับ",

  // ---- Learn and the event board, in sheets over the island ----
  // [TH-REVIEW] control-bar button that opens the lessons (short, it sits on the map).
  learnButton: "บทเรียน",
  // Control-bar button and heading of the event board: the guidebook's own section title (guidebook.ts SECTIONS "schedule").
  boardButton: "ตารางงาน",
  // [TH-REVIEW] on the event board, next to today's date.
  today: "วันนี้",
  // [TH-REVIEW] screen-reader name of the plaza in the middle of the island: tapping it opens the event board.
  plazaButton: "ลานกลางเกาะ เปิดตารางงาน",
} as const;
