/**
 * Photos from Demo Day (12 Dec 2026), shown at the top of the public gallery.
 *
 * Students are minors. A photo belongs here only when every student whose face is
 * recognisable is on a team where every parent ticked the photo box on the Demo Day
 * form (`elemental_demo_day_rsvps.parent_photo_ok`). Names and student numbers on
 * shirts are blurred. The files live on the CDN, never in this public repo, so a
 * photo can be taken down: remove its line here, delete both of its files from the B2
 * bucket, then purge both URLs on the CDN, which otherwise keeps serving them for a year.
 */
export const DEMO_DAY_PHOTO_CDN = "https://cdn.passionseed.org/hackathon/elemental/demo-day/v1";

export interface DemoDayPhoto {
  /** File name on the CDN: `<id>.webp` is 1200 px high, `<id>-s.webp` is 600. */
  id: string;
  /** Size of the 1200 px file, so the strip keeps its layout while it loads. */
  width: number;
  height: number;
  alt: string;
}

export const DEMO_DAY_PHOTOS: readonly DemoDayPhoto[] = [
  { id: "01", width: 1800, height: 1200, alt: "ทีม Soilma Din นำเสนอผลงานบนเวที" },
  { id: "02", width: 1800, height: 1200, alt: "มือหลายมือช่วยกันวาดโปสเตอร์บูธด้วยดินสอสี" },
  { id: "03", width: 1800, height: 1200, alt: "ทีม ZigmaBoy ถือโปสเตอร์ที่วาดเอง" },
  { id: "04", width: 800, height: 1200, alt: "ทีม Compul ถือแท็บเล็ตและเครื่องวัดคุณภาพอากาศ" },
  { id: "05", width: 1800, height: 1200, alt: "ทีมลือวิแสดนำเสนอ ลุงชัวร์ เช็กข่าว หน้าจอ LED" },
  { id: "06", width: 1592, height: 1200, alt: "ทีม Secret Project ที่บูธ ช่วยน้ำสารหนู" },
  { id: "07", width: 1800, height: 1200, alt: "ทีมวัตถุดิปทำลาบโชว์ผลงานบนแล็ปท็อปและโทรศัพท์" },
  { id: "08", width: 1800, height: 1200, alt: "วงจรและหน้าจอเล็กของผลงานที่ตรวจเสียง" },
  { id: "09", width: 1800, height: 1200, alt: "ทีม Tomato's เล่าผลงานที่บูธ PenRueang" },
  { id: "10", width: 1592, height: 1200, alt: "ทีม Soilma Din ที่บูธของทีม" },
  { id: "11", width: 1800, height: 1200, alt: "ทีมลือวิแสดรับรางวัลธาตุอีเธอร์" },
  { id: "12", width: 1800, height: 1200, alt: "ทีมงาน Elemental Hackathon ถ่ายรูปรวมบนเวที" },
];

/**
 * What an `<img>` needs to pick the right file. `sizes` is how wide the photo shows. Phones get the
 * small file of a landscape photo (about 900 px wide): a 3x screen would otherwise ask for the big
 * one, four times the bytes, to gain a few pixels nobody sees. A portrait's small file is only
 * 400 px wide, so those follow `sizes`.
 */
export function demoDayPhotoSources({ id, width }: DemoDayPhoto, sizes: string) {
  const small = Math.round(width / 2);
  const phone = small >= 700 ? `(max-width: 639px) ${Math.floor(small / 3)}px, ` : "";
  return {
    src: demoDayPhotoUrl(id),
    srcSet: `${demoDayPhotoUrl(id, "small")} ${small}w, ${demoDayPhotoUrl(id)} ${width}w`,
    sizes: phone + sizes,
  };
}

export function demoDayPhotoUrl(id: string, size: "full" | "small" = "full"): string {
  return `${DEMO_DAY_PHOTO_CDN}/${id}${size === "small" ? "-s" : ""}.webp`;
}
