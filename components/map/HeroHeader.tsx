/** The Pathlabs list heading: a title and one line, on the site's plain night. */
export function HeroHeader() {
  return (
    <div className="container mx-auto px-6 pb-2 pt-12">
      <h1 className="font-bai-jamjuree text-4xl font-semibold text-[#f5f5f7]">Pathlabs</h1>
      <p className="mt-3 max-w-2xl font-bai-jamjuree text-base leading-relaxed text-[#c8c9d2]">
        ทดสอบว่าทางนี้ใช่ทางของคุณไหม ผ่านการทำ Project ที่ออกแบบร่วมกับผู้เชี่ยวชาญของสายนั้นๆ ภายในเวลา 4-5 วัน
      </p>
    </div>
  );
}
