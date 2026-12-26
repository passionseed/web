/** Fills a step with made-up input, so the whole loop can be played in minutes. */
export function SampleButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="nx-btn nx-btn--plain nx-small nx-soft" onClick={onClick} style={{ alignSelf: "center", minHeight: 44 }}>
      เติมตัวอย่างให้
    </button>
  );
}
