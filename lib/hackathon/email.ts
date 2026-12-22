/** Variables available in email templates */
export interface EmailTemplateVars {
  name: string;
  email: string;
  track: string;
  university: string;
  grade_level: string;
  experience_level: number;
  team_name: string;
  role: string;
}

/** Substitute {{variable}} placeholders in a template string */
export function renderTemplate(
  template: string,
  vars: EmailTemplateVars
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    const value = vars[key as keyof EmailTemplateVars];
    if (value === undefined || value === null) return match;
    return String(value);
  });
}

/** Available variable names for UI hints */
export const TEMPLATE_VARIABLES: { key: keyof EmailTemplateVars; label: string }[] = [
  { key: "name", label: "Participant Name" },
  { key: "email", label: "Email" },
  { key: "track", label: "Track" },
  { key: "university", label: "University" },
  { key: "grade_level", label: "Grade Level" },
  { key: "experience_level", label: "Experience Level" },
  { key: "team_name", label: "Team Name" },
  { key: "role", label: "Role" },
];
