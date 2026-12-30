import { opensFor } from "@/lib/next/proof";
import { needWords, RECORD } from "@/lib/next/proof/copy";
import type { Problem, World } from "@/lib/next/types";

import { becauseWords } from "./because";

/** For the problem page: what opened it for this team, or what is still missing. Plain text, takes the page's colours. */
export function OpenedBecause({ world, teamId, problem }: { world: World; teamId: string; problem: Problem }) {
  if (!problem.needs.length) return null;
  const { open, because, missing } = opensFor(world, teamId, problem);
  if (open)
    return (
      <p>
        {RECORD.openedWhy(
          because
            .flatMap((id) => becauseWords(world, id) ?? [])
            .slice(0, 3)
            .join(" และ "),
        )}
      </p>
    );
  return (
    <ul>
      {missing.map((need) => (
        <li key={need.kind}>{needWords(need)}</li>
      ))}
    </ul>
  );
}
