import type { Tool } from "@/lib/next/types";
import { splitLabel } from "./logic";
import { sharedWord, slipLayout } from "./paper-logic";
import styles from "./tools.module.css";

type Of<Kind extends Tool["kind"]> = Extract<Tool, { kind: Kind }>;
type Heading = "h1" | "h2";

const DAYS = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];

/** The paper itself. The same markup is shown on the phone and sent to the printer. */
export function PrintedSheet({ tool, heading }: { tool: Tool; heading: Heading }) {
  return (
    <div className={styles.sheet}>
      {tool.kind === "board" && <Slips tool={tool} heading={heading} />}
      {tool.kind === "answers" && <Poster tool={tool} heading={heading} />}
      {(tool.kind === "counter" || tool.kind === "rounds") && <Week tool={tool} heading={heading} />}
    </div>
  );
}

/** Order slips to cut apart, all the same. */
function Slips({ tool, heading: Title }: { tool: Of<"board">; heading: Heading }) {
  const { count, type } = slipLayout(tool);
  return (
    <div className={styles.page} style={{ "--per": count, "--s-type": `${type}cqw` } as React.CSSProperties}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={styles.slip}>
          {/* One heading is enough for a screen reader; the other slips are copies. */}
          {index === 0 ? <Title className={styles.slipTitle}>{tool.title}</Title> : <p className={styles.slipTitle}>{tool.title}</p>}
          <Who labels={tool.who} />
          <ul className={styles.ticks}>
            {tool.what.map((item, at) => (
              <li key={at}>
                <span className={styles.box} />
                {item}
              </li>
            ))}
          </ul>
          <p className={styles.more}>เพิ่มเติม</p>
        </div>
      ))}
    </div>
  );
}

/** Boxes to circle, or one big space to write the number in. */
function Who({ labels }: { labels: string[] }) {
  if (!labels.length) {
    return (
      <p className={styles.blank}>
        โต๊ะ <span />
      </p>
    );
  }
  const word = sharedWord(labels);
  return (
    <div className={styles.circles}>
      {word && <span className={styles.circleWord}>{word}</span>}
      <ul className={word === undefined ? styles.names : styles.numbers}>
        {labels.map((label, index) => (
          <li key={index}>{word === undefined ? label : splitLabel(label).number}</li>
        ))}
      </ul>
    </div>
  );
}

/** For the counter: read from a step away, without asking. */
function Poster({ tool, heading: Title }: { tool: Of<"answers">; heading: Heading }) {
  return (
    <div className={styles.page}>
      <Title className={styles.sheetTitle}>{tool.title}</Title>
      {tool.pairs.map((pair, index) => (
        <div key={index} className={styles.posterPair}>
          <p className={styles.posterQ}>{pair.q}</p>
          <p className={`${styles.posterA} ${Array.from(pair.a).length > 90 ? styles.posterLong : ""}`}>{pair.a}</p>
        </div>
      ))}
    </div>
  );
}

/** Items down the side, a week across: tally marks or ticks. */
function Week({ tool, heading: Title }: { tool: Of<"counter" | "rounds">; heading: Heading }) {
  return (
    <div className={styles.page}>
      <Title className={styles.sheetTitle}>{tool.title}</Title>
      <p className={styles.weekOf}>สัปดาห์ของวันที่</p>
      <table className={styles.week}>
        <thead>
          <tr>
            <th scope="col">{tool.kind === "counter" ? "นับ" : "ทำแล้วติ๊ก"}</th>
            {DAYS.map((day) => (
              <th key={day} scope="col">{day}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tool.items.map((item, index) => (
            <tr key={index}>
              <th scope="row">{item}</th>
              {DAYS.map((day) => (
                <td key={day} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
