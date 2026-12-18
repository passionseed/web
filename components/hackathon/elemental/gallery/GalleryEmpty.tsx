/** What the gallery shows before staff approve anything, or when the list can't load. */
export function GalleryEmpty({ failed = false }: { failed?: boolean }) {
  return (
    <div className="site-wrap">
      <p className="site-body max-w-xl border-t pt-8" style={{ borderColor: "var(--site-hair)" }}>
        {failed
          ? /* NEW COPY for Big */ "ตอนนี้โหลดผลงานไม่ขึ้น ลองรีเฟรชอีกครั้งในอีกสักครู่"
          : "ผลงานจะขึ้นที่นี่หลังทีมงานตรวจ กลับมาดูอีกครั้งเร็ว ๆ นี้"}
      </p>
    </div>
  );
}
