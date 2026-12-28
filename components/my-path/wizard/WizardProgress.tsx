import styles from "./wizard.module.css";

const STEP_LABELS = ["เริ่ม", "จุดไฟ", "เป้าหมาย", "แผน"];

export function WizardProgress({
  step,
  totalSteps,
}: {
  step: number;
  totalSteps: number;
}) {
  return (
    <div className={`${styles.column} ${styles.progress}`} role="list" aria-label="ขั้นตอน">
      {STEP_LABELS.slice(0, totalSteps).map((label, index) => (
        <div
          key={label}
          role="listitem"
          data-state={index < step ? "done" : index === step ? "active" : "next"}
          aria-current={index === step ? "step" : undefined}
        >
          {label}
        </div>
      ))}
    </div>
  );
}
