/** What the gallery shows before staff approve anything, or when the list can't load. */
export function GalleryEmpty({ failed = false }: { failed?: boolean }) {
  return (
    <p className="site-wrap site-first-line pb-20">
      {failed
        ? /* NEW COPY for Big */ "ตอนนี้โหลดผลงานไม่ขึ้น ลองรีเฟรชอีกครั้งในอีกสักครู่"
        : "ผลงานจะขึ้นที่นี่หลังทีมงานตรวจ กลับมาดูอีกครั้งเร็ว ๆ นี้"}
    </p>
  );
}
