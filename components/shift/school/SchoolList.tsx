import { Check } from "lucide-react";

interface SchoolListProps {
  title: string;
  items: readonly string[];
}

/** A titled checklist column. Lives inside `versus` (shiftSub.module.css). */
export function SchoolList({ title, items }: SchoolListProps) {
  return (
    <div>
      <h3>{title}</h3>
      <ul>
        {items.map((item) => (
          <li key={item}>
            <Check aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
