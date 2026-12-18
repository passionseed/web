/** What the gallery shows before staff approve anything. */
export function GalleryEmpty() {
  return (
    <div className="site-wrap">
      <p className="site-body max-w-xl border-t pt-8" style={{ borderColor: "var(--site-hair)" }}>
        ผลงานจะขึ้นที่นี่หลังทีมงานตรวจ กลับมาดูอีกครั้งเร็ว ๆ นี้
      </p>
    </div>
  );
}
