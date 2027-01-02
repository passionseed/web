import { FlyOn } from "@/components/shift/high/voyage/FlyOn";
import { aboutSkills } from "@/lib/content/shift-high/voyage-about";

export default function Page() {
  return <FlyOn about={aboutSkills()} />;
}
