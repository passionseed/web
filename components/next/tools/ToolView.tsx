"use client";

import type { Moment, Tool, ToolState } from "@/lib/next/types";
import type { ToolTap } from "@/lib/next/world/actions/partner";
import { AnswersTool } from "./AnswersTool";
import { BoardTool } from "./BoardTool";
import { CounterTool } from "./CounterTool";
import { PaperTool } from "./PaperTool";
import { RoundsTool } from "./RoundsTool";
import styles from "./tools.module.css";

export interface ToolViewProps {
  tool: Tool;
  state: ToolState;
  now: Moment;
  onTap: (tap: ToolTap) => void;
  /** Shown inside another page (the maker's builder), not as the whole screen. */
  preview?: boolean;
}

/** The thing itself, as its owner holds it. Knows nothing about the town or who is tapping. */
export function ToolView({ tool, state, now, onTap, preview }: ToolViewProps) {
  const Title = preview ? "h2" : "h1";
  const size = `${styles.tool} ${tool.big ? styles.big : ""}`;
  // On paper the sheet carries the title itself.
  if (tool.paper) {
    return (
      <div className={size}>
        <PaperTool tool={tool} state={state} now={now} onTap={onTap} preview={preview} />
      </div>
    );
  }
  return (
    <div className={size}>
      <Title className={styles.title}>{tool.title}</Title>
      {tool.kind === "board" && <BoardTool tool={tool} state={state} now={now} onTap={onTap} />}
      {tool.kind === "answers" && <AnswersTool tool={tool} onTap={onTap} preview={preview} />}
      {tool.kind === "counter" && <CounterTool tool={tool} state={state} now={now} onTap={onTap} />}
      {tool.kind === "rounds" && <RoundsTool tool={tool} state={state} now={now} onTap={onTap} />}
    </div>
  );
}
