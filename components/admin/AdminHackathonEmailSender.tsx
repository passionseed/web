"use client";

import { useEffect, useState, useRef } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Search, Mail, X, Send, Eye, Users, FileText, LayoutTemplate, Code, LayoutList, UsersRound, Award, Upload, CheckCircle2, AlertCircle, FolderOpen } from "lucide-react";
import { AdminErrorState } from "@/components/admin/shared/AdminStates";
import { TEMPLATE_VARIABLES, type EmailTemplateVars } from "@/lib/hackathon/email";
import { renderCustomEmail, type EmailTemplate } from "@/lib/hackathon/email-templates";

interface Participant {
  id: string;
  name: string;
  email: string;
  track: string;
  university: string;
  grade_level: string;
  experience_level: number;
  role: string;
  team_name: string;
  team_status: "has_team" | "no_team" | "waitlist";
  submissions: Array<{ activity: string; status: string }>;
}

interface FilterOptions {
  tracks: string[];
  teamStatuses: string[];
  submissionStatuses: string[];
  activityTitles: string[];
}

// ─────────────────────────────────────────────
// Certificate sender helpers
// ─────────────────────────────────────────────

function teamFromFilename(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, "");
  const lastDash = base.lastIndexOf("-");
  if (lastDash !== -1) {
    return base.slice(lastDash + 1).replace(/_/g, " ").trim();
  }
  const parts = base.split("_");
  return parts[parts.length - 1].trim();
}

interface MatchedTeam {
  rawTeamName: string;
  dbTeamName: string;
  files: string[];
  members: Array<{ id: string; name: string; email: string }>;
}
interface UnmatchedTeam {
  rawTeamName: string;
  files: string[];
}

function CertificateSender() {
  const [files, setFiles] = useState<File[]>([]);
  const [matched, setMatched] = useState<MatchedTeam[]>([]);
  const [unmatched, setUnmatched] = useState<UnmatchedTeam[]>([]);
  const [resolving, setResolving] = useState(false);
  const [resolved, setResolved] = useState(false);

  const [certSubject, setCertSubject] = useState("Your Certificate: The Next Decade Hackathon 2026");
  const [certBody, setCertBody] = useState(
    `<p>Hi {{name}},</p>\n<p>Congratulations on being part of <strong>The Next Decade Hackathon 2026</strong>! Please find your participation certificate(s) attached.</p>\n<p>Thank you for being part of this journey.</p>\n<p>Best regards,<br/>PassionSeed Team</p>`
  );

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendProgress, setSendProgress] = useState<{ current: number; total: number } | null>(null);
  const [sendResult, setSendResult] = useState<{ sent: number; failed: number; errors: string[] } | null>(null);

  function handleFolderChange(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList) return;
    const pngs = Array.from(fileList).filter((f) => f.name.toLowerCase().endsWith(".png"));
    setFiles(pngs);
    setResolved(false);
    setMatched([]);
    setUnmatched([]);
    setSendResult(null);
  }

  async function handleResolve() {
    if (!files.length) return;
    setResolving(true);
    try {
      const res = await fetch("/api/admin/hackathon/certificate-sender", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filenames: files.map((f) => f.name) }),
      });
      const data = await res.json();
      if (!res.ok) { alert(data.error || "Failed to resolve"); return; }
      setMatched(data.matched ?? []);
      setUnmatched(data.unmatched ?? []);
      setResolved(true);
    } catch (err) {
      alert("Error resolving files");
    } finally {
      setResolving(false);
    }
  }

  const totalRecipients = matched.reduce((sum, t) => sum + t.members.length, 0);

  async function handleSend() {
    setSending(true);
    setSendResult(null);

    const fileMap = new Map<string, File>();
    for (const f of files) fileMap.set(f.name, f);

    // Build flat list of recipients with their team files
    const recipients = matched.flatMap((team) =>
      team.members.map((member) => ({
        to: member.email,
        name: member.name,
        teamName: team.dbTeamName,
        fileNames: team.files,
      }))
    );

    const total = recipients.length;
    setSendProgress({ current: 0, total });

    let sent = 0;
    let failed = 0;
    const errors: string[] = [];

    // Send one recipient at a time to keep FormData simple and reliable
    for (let i = 0; i < recipients.length; i++) {
      const r = recipients[i];
      setSendProgress({ current: i + 1, total });

      try {
        const form = new FormData();
        form.append("meta", JSON.stringify({
          subject: certSubject,
          body: certBody,
          recipients: [r],
        }));
        // Append files with simple numeric keys to avoid special-char issues
        r.fileNames.forEach((fname, idx) => {
          const file = fileMap.get(fname);
          console.log(`[cert] recipient ${r.name} file[${idx}]: "${fname}" → found=${!!file} size=${file?.size}`);
          if (file) form.append(`f${idx}`, file, fname);
        });
        // Log all form entries
        console.log(`[cert] FormData entries for ${r.name}:`);
        for (const [k, v] of form.entries()) {
          if (v instanceof File) console.log(`  ${k}: File name="${v.name}" size=${v.size}`);
          else console.log(`  ${k}: string length=${v.length}`);
        }

        const res = await fetch("/api/admin/hackathon/certificate-sender", {
          method: "POST",
          body: form,
        });

        if (!res.ok) {
          const text = await res.text();
          failed++;
          errors.push(`${r.name} (${r.to}): ${text}`);
        } else {
          const data = await res.json();
          console.log(`[cert] server response for ${r.name}:`, JSON.stringify(data.debug, null, 2));
          sent += data.sent ?? 0;
          failed += data.failed ?? 0;
          if (data.errors?.length) errors.push(...data.errors);
        }
      } catch (err) {
        failed++;
        errors.push(`${r.name}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    setSendResult({ sent, failed, errors });
    setSending(false);
    setSendProgress(null);
    setConfirmOpen(false);
  }

  return (
    <div className="space-y-4">
      {sendResult && (
        <Card className={sendResult.failed > 0 ? "border-orange-500" : "border-green-500"}>
          <CardContent className="pt-4">
            <p className="text-sm">
              <span className="font-bold text-green-500">{sendResult.sent} sent successfully</span>.{" "}
              {sendResult.failed > 0 && <span className="font-bold text-red-500">{sendResult.failed} failed</span>}
            </p>
            {sendResult.errors.length > 0 && (
              <div className="mt-2 text-xs text-red-500 bg-red-500/10 p-2 rounded">
                {sendResult.errors.map((e, i) => <div key={i}>{e}</div>)}
              </div>
            )}
            <Button variant="outline" size="sm" className="mt-3" onClick={() => setSendResult(null)}>Dismiss</Button>
          </CardContent>
        </Card>
      )}

      {/* Step 1 — Upload */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <FolderOpen className="h-5 w-5" />
            Step 1: Upload Certificate Folder
          </CardTitle>
          <CardDescription>
            Select the folder containing certificate PNGs. Filenames must follow the pattern:<br />
            <code className="text-xs bg-muted px-1 rounded">TNDH_Participan-PersonName-TeamName.png</code>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <label className="flex items-center gap-3 cursor-pointer border-2 border-dashed rounded-lg p-4 hover:bg-muted/50 transition-colors">
            <Upload className="h-5 w-5 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">
              {files.length > 0 ? `${files.length} PNG files selected` : "Click to select folder…"}
            </span>
            <input
              type="file"
              // @ts-expect-error — webkitdirectory is a valid HTML attribute
              webkitdirectory=""
              multiple
              accept=".png"
              className="hidden"
              onChange={handleFolderChange}
            />
          </label>
          {files.length > 0 && (
            <Button onClick={handleResolve} disabled={resolving} size="sm">
              {resolving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Resolving…</> : "Match Files to Teams"}
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Step 2 — Preview */}
      {resolved && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5" />
              Step 2: Preview Matches
            </CardTitle>
            <CardDescription>
              {matched.length} teams matched · {totalRecipients} recipients · {unmatched.length} unmatched file group{unmatched.length !== 1 ? "s" : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {unmatched.length > 0 && (
              <div className="rounded-lg border border-orange-500/30 bg-orange-500/5 p-3 space-y-2">
                <p className="text-sm font-semibold text-orange-500 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4" />
                  {unmatched.length} unmatched team name{unmatched.length !== 1 ? "s" : ""}: these will NOT be sent
                </p>
                <div className="space-y-1">
                  {unmatched.map((u) => (
                    <div key={u.rawTeamName} className="text-xs text-muted-foreground">
                      <span className="font-medium text-orange-400">{u.rawTeamName}</span>
                      {" "}({u.files.length} file{u.files.length !== 1 ? "s" : ""}): {u.files.slice(0, 3).join(", ")}{u.files.length > 3 ? ` +${u.files.length - 3} more` : ""}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-md border max-h-[320px] overflow-auto">
              <Table>
                <TableHeader className="sticky top-0 bg-background z-10">
                  <TableRow>
                    <TableHead>DB Team Name</TableHead>
                    <TableHead>Files</TableHead>
                    <TableHead>Members (recipients)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {matched.map((t) => (
                    <TableRow key={t.dbTeamName}>
                      <TableCell className="font-medium">{t.dbTeamName}</TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-0.5">
                          {t.files.map((f) => (
                            <span key={f} className="text-xs text-muted-foreground truncate max-w-[200px]">{f}</span>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-0.5">
                          {t.members.map((m) => (
                            <span key={m.id} className="text-xs">{m.name} <span className="text-muted-foreground">({m.email})</span></span>
                          ))}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 3 — Compose & Send */}
      {resolved && matched.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Step 3: Email Message
            </CardTitle>
            <CardDescription>
              Supports <code className="text-xs bg-muted px-1 rounded">{"{{name}}"}</code> and <code className="text-xs bg-muted px-1 rounded">{"{{team_name}}"}</code>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1">
              <Label>Subject</Label>
              <Input value={certSubject} onChange={(e) => setCertSubject(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Body (HTML)</Label>
              <Textarea
                value={certBody}
                onChange={(e) => setCertBody(e.target.value)}
                className="min-h-[160px] font-mono text-sm"
              />
            </div>
            <Button
              size="lg"
              className="w-full"
              disabled={!certSubject.trim() || !certBody.trim()}
              onClick={() => setConfirmOpen(true)}
            >
              <Send className="mr-2 h-4 w-4" />
              Send Certificates to {totalRecipients} Participants
            </Button>
          </CardContent>
        </Card>
      )}

      <Dialog open={confirmOpen} onOpenChange={(o) => { if (!sending) setConfirmOpen(o); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Certificate Send</DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-2">
            {sending && sendProgress ? (
              <div className="space-y-3">
                <p className="text-sm font-medium">Sending certificates…</p>
                <div className="flex items-center gap-3">
                  <div className="flex-1 bg-muted rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-primary h-2 rounded-full transition-all duration-300"
                      style={{ width: `${(sendProgress.current / sendProgress.total) * 100}%` }}
                    />
                  </div>
                  <span className="text-sm font-mono tabular-nums text-muted-foreground whitespace-nowrap">
                    {sendProgress.current} / {sendProgress.total}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">Do not close this window.</p>
              </div>
            ) : (
              <>
                <p>You are about to send certificates to <strong>{totalRecipients} participants</strong> across <strong>{matched.length} teams</strong>.</p>
                <p className="text-sm text-muted-foreground">Each participant will receive all certificate files for their team as attachments. This cannot be undone.</p>
              </>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={sending}>Cancel</Button>
            <Button onClick={handleSend} disabled={sending}>
              {sending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Sending…</> : <><Send className="mr-2 h-4 w-4" />Confirm & Send</>}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─────────────────────────────────────────────

/** Group label for participants without a team. Parentheses keep it apart from real team names. */
const NO_TEAM_GROUP = "(No team)";

export function AdminHackathonEmailSender() {
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [filterOptions, setFilterOptions] = useState<FilterOptions>({
    tracks: [],
    teamStatuses: [],
    submissionStatuses: [],
    activityTitles: [],
  });
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [counts, setCounts] = useState({ total: 0, filtered: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [selectedTracks, setSelectedTracks] = useState<string[]>([]);
  const [selectedTeamStatuses, setSelectedTeamStatuses] = useState<string[]>([]);
  const [selectedActivitySubmissions, setSelectedActivitySubmissions] = useState<string[]>([]);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [subjectTemplate, setSubjectTemplate] = useState("");
  const [bodyTemplate, setBodyTemplate] = useState("");
  const [lastFocused, setLastFocused] = useState<"subject" | "body">("body");
  const [previewTab, setPreviewTab] = useState<"rendered" | "html">("rendered");
  
  const subjectRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const [groupByTeam, setGroupByTeam] = useState(false);

  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<{ sent: number; failed: number; errors: string[] } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery), 500);
    return () => clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    fetchData();
  }, [selectedTracks, selectedTeamStatuses, selectedActivitySubmissions, debouncedSearch]);

  async function fetchData() {
    setLoading(true);
    setLoadError(false);
    try {
      const params = new URLSearchParams();
      if (selectedTracks.length) params.set("track", selectedTracks.join(","));
      if (selectedTeamStatuses.length) params.set("teamStatus", selectedTeamStatuses.join(","));
      if (selectedActivitySubmissions.length) params.set("activitySubmission", selectedActivitySubmissions.join(","));
      if (debouncedSearch) params.set("search", debouncedSearch);

      const response = await fetch(`/api/admin/hackathon/email-sender?${params.toString()}`);
      const data = await response.json();

      if (!response.ok) throw new Error(data?.error ?? `HTTP ${response.status}`);
      setParticipants(data.participants || []);
      if (data.filterOptions) setFilterOptions(data.filterOptions);
      if (data.counts) setCounts(data.counts);
      if (data.templates) setTemplates(data.templates);
    } catch (error) {
      console.error("Error fetching data:", error);
      // Do not keep a recipient list that no longer matches the filters on screen.
      setParticipants([]);
      setSelectedIds(new Set());
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }

  function loadTemplate(template: EmailTemplate) {
    setSubjectTemplate(template.subject);
    setBodyTemplate(template.body);
  }

  function toggleSelection(id: string) {
    setSelectedIds((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(id)) newSet.delete(id);
      else newSet.add(id);
      return newSet;
    });
  }

  function toggleSelectAll() {
    if (selectedIds.size === participants.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(participants.map((p) => p.id)));
    }
  }

  function handleFilterChange(
    value: string,
    state: string[],
    setState: React.Dispatch<React.SetStateAction<string[]>>
  ) {
    if (!state.includes(value)) {
      setState([...state, value]);
    }
  }

  function removeFilter(
    value: string,
    state: string[],
    setState: React.Dispatch<React.SetStateAction<string[]>>
  ) {
    setState(state.filter((item) => item !== value));
  }

  function insertVariable(variableKey: string) {
    const textToInsert = `{{${variableKey}}}`;
    const targetRef = lastFocused === "subject" ? subjectRef : bodyRef;
    const targetState = lastFocused === "subject" ? subjectTemplate : bodyTemplate;
    const targetSetState = lastFocused === "subject" ? setSubjectTemplate : setBodyTemplate;

    if (targetRef.current) {
      const start = targetRef.current.selectionStart || 0;
      const end = targetRef.current.selectionEnd || 0;
      const newValue = targetState.substring(0, start) + textToInsert + targetState.substring(end);
      targetSetState(newValue);
      
      setTimeout(() => {
        if (targetRef.current) {
          targetRef.current.focus();
          targetRef.current.setSelectionRange(start + textToInsert.length, start + textToInsert.length);
        }
      }, 0);
    } else {
      targetSetState(targetState + textToInsert);
    }
  }

  async function handleSend() {
    if (selectedIds.size === 0 || !subjectTemplate.trim() || !bodyTemplate.trim()) return;

    setSending(true);
    setSendResult(null);

    try {
      const response = await fetch("/api/admin/hackathon/email-sender", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientIds: Array.from(selectedIds),
          subjectTemplate,
          bodyTemplate,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setSendResult({
          sent: data.sent || 0,
          failed: data.failed || 0,
          errors: data.errors || [],
        });
      } else {
        alert(data.error || "Failed to send emails");
      }
    } catch (error) {
      console.error("Error sending emails:", error);
      alert("An error occurred while sending emails");
    } finally {
      setSending(false);
      setConfirmDialogOpen(false);
    }
  }

  // Group participants by team for the grouped view
  const teamGroups: Array<{ teamName: string; members: typeof participants }> = [];
  if (groupByTeam) {
    const map = new Map<string, typeof participants>();
    for (const p of participants) {
      const key = p.team_status === "has_team" ? p.team_name || "Unknown Team" : NO_TEAM_GROUP;
      const group = map.get(key) ?? [];
      group.push(p);
      map.set(key, group);
    }
    // Teams first, then no-team group last
    for (const [name, members] of map.entries()) {
      if (name !== NO_TEAM_GROUP) teamGroups.push({ teamName: name, members });
    }
    teamGroups.sort((a, b) => a.teamName.localeCompare(b.teamName));
    if (map.has(NO_TEAM_GROUP)) {
      teamGroups.push({ teamName: NO_TEAM_GROUP, members: map.get(NO_TEAM_GROUP)! });
    }
  }

  function isTeamSelected(members: typeof participants) {
    return members.length > 0 && members.every((m) => selectedIds.has(m.id));
  }

  function isTeamIndeterminate(members: typeof participants) {
    const count = members.filter((m) => selectedIds.has(m.id)).length;
    return count > 0 && count < members.length;
  }

  function toggleTeam(members: typeof participants) {
    const allIn = isTeamSelected(members);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const m of members) {
        if (allIn) next.delete(m.id);
        else next.add(m.id);
      }
      return next;
    });
  }

  const allSelected = selectedIds.size === participants.length && participants.length > 0;
  const someSelected = selectedIds.size > 0 && selectedIds.size < participants.length;
  const selectAllChecked = allSelected ? true : someSelected ? "indeterminate" : false;

  const previewParticipant = participants.find((p) => selectedIds.has(p.id)) || participants[0];
  const previewVars: EmailTemplateVars = previewParticipant
    ? {
        name: previewParticipant.name,
        email: previewParticipant.email,
        track: previewParticipant.track,
        university: previewParticipant.university,
        grade_level: previewParticipant.grade_level,
        experience_level: previewParticipant.experience_level,
        team_name: previewParticipant.team_name,
        role: previewParticipant.role,
      }
    : {
        name: "Jane Doe",
        email: "jane@example.com",
        track: "University Track",
        university: "Example University",
        grade_level: "Year 3",
        experience_level: 5,
        team_name: "Hackers",
        role: "Frontend",
      };

  const previewEmail = renderCustomEmail(
    subjectTemplate || "Subject Preview",
    bodyTemplate || "<p>Body Preview</p>",
    previewVars as EmailTemplateVars & Record<string, string>
  );

  return (
    <Tabs defaultValue="email" className="space-y-4">
      <TabsList>
        <TabsTrigger value="email" className="flex items-center gap-2">
          <Mail className="h-4 w-4" />
          Email Blast
        </TabsTrigger>
        <TabsTrigger value="certificates" className="flex items-center gap-2">
          <Award className="h-4 w-4" />
          Certificates
        </TabsTrigger>
      </TabsList>

      <TabsContent value="certificates">
        <CertificateSender />
      </TabsContent>

      <TabsContent value="email">
    <div className="space-y-4">
      {sendResult && (
        <Card className={sendResult.failed > 0 ? "border-orange-500" : "border-green-500"}>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Email Send Result
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">
              <span className="font-bold text-green-500">{sendResult.sent} sent successfully</span>.{" "}
              {sendResult.failed > 0 && (
                <span className="font-bold text-red-500">{sendResult.failed} failed</span>
              )}
            </p>
            {sendResult.errors.length > 0 && (
              <div className="mt-2 text-xs text-red-500 bg-red-500/10 p-2 rounded">
                {sendResult.errors.map((err, i) => (
                  <div key={i}>{err}</div>
                ))}
              </div>
            )}
            <Button variant="outline" size="sm" className="mt-4" onClick={() => setSendResult(null)}>
              Dismiss
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Search className="h-5 w-5" />
                Filter Participants
              </CardTitle>
              <CardDescription>
                Target specific groups of participants for your email blast. ({counts.filtered} of {counts.total} match)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label>Track</Label>
                  <Select onValueChange={(val) => handleFilterChange(val, selectedTracks, setSelectedTracks)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Add Track..." />
                    </SelectTrigger>
                    <SelectContent>
                      {filterOptions.tracks.map((t) => (
                        <SelectItem key={t} value={t}>{t}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {selectedTracks.map((t) => (
                      <Badge key={t} variant="secondary" className="flex items-center gap-1">
                        {t}
                        <X className="h-3 w-3 cursor-pointer" onClick={() => removeFilter(t, selectedTracks, setSelectedTracks)} />
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Team Status</Label>
                  <Select onValueChange={(val) => handleFilterChange(val, selectedTeamStatuses, setSelectedTeamStatuses)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Add Team Status..." />
                    </SelectTrigger>
                    <SelectContent>
                      {filterOptions.teamStatuses.map((t) => (
                        <SelectItem key={t} value={t}>{t.replace("_", " ")}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {selectedTeamStatuses.map((t) => (
                      <Badge key={t} variant="secondary" className="flex items-center gap-1">
                        {t.replace("_", " ")}
                        <X className="h-3 w-3 cursor-pointer" onClick={() => removeFilter(t, selectedTeamStatuses, setSelectedTeamStatuses)} />
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Activity / Submission</Label>
                  <Select onValueChange={(val) => handleFilterChange(val, selectedActivitySubmissions, setSelectedActivitySubmissions)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Add Activity filter..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="submitted" className="font-semibold text-blue-500">Status: Submitted</SelectItem>
                      <SelectItem value="pending_review" className="font-semibold text-yellow-500">Status: Pending Review</SelectItem>
                      <SelectItem value="passed" className="font-semibold text-green-500">Status: Passed</SelectItem>
                      <SelectItem value="failed" className="font-semibold text-red-500">Status: Failed</SelectItem>
                      <SelectItem value="not_started" className="font-semibold text-gray-500">Status: Not Started</SelectItem>
                      {filterOptions.activityTitles.map((t) => (
                        <SelectItem key={t} value={t}>{t}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {selectedActivitySubmissions.map((t) => (
                      <Badge key={t} variant="secondary" className="flex items-center gap-1">
                        {t.replace("_", " ")}
                        <X className="h-3 w-3 cursor-pointer" onClick={() => removeFilter(t, selectedActivitySubmissions, setSelectedActivitySubmissions)} />
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search participants by name, email, or team..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Select Recipients
                  </CardTitle>
                  <CardDescription>
                    {selectedIds.size} of {participants.length} participants selected
                  </CardDescription>
                </div>
                <div className="flex items-center gap-1 rounded-md border p-1">
                  <Button
                    variant={groupByTeam ? "ghost" : "secondary"}
                    size="sm"
                    className="h-7 px-2 gap-1.5"
                    onClick={() => setGroupByTeam(false)}
                  >
                    <LayoutList className="h-3.5 w-3.5" />
                    <span className="text-xs">Flat</span>
                  </Button>
                  <Button
                    variant={groupByTeam ? "secondary" : "ghost"}
                    size="sm"
                    className="h-7 px-2 gap-1.5"
                    onClick={() => setGroupByTeam(true)}
                  >
                    <UsersRound className="h-3.5 w-3.5" />
                    <span className="text-xs">By Team</span>
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : loadError ? (
                <AdminErrorState
                  title="Could not load recipients"
                  message="The participant list for these filters did not load, so the selection was cleared."
                  onRetry={() => void fetchData()}
                />
              ) : (
                <div className="rounded-md border max-h-[400px] overflow-auto">
                  <Table>
                    <TableHeader className="sticky top-0 bg-background z-10 shadow-sm">
                      <TableRow>
                        <TableHead className="w-[50px]">
                          {!groupByTeam && (
                            <Checkbox checked={selectAllChecked} onCheckedChange={toggleSelectAll} />
                          )}
                        </TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Track</TableHead>
                        <TableHead>Team Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {participants.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center text-muted-foreground h-24">
                            No participants match the current filters
                          </TableCell>
                        </TableRow>
                      ) : groupByTeam ? (
                        teamGroups.map(({ teamName, members }) => (
                          <>
                            <TableRow key={`team-${teamName}`} className="bg-muted/50 hover:bg-muted/70">
                              <TableCell>
                                <Checkbox
                                  checked={isTeamIndeterminate(members) ? "indeterminate" : isTeamSelected(members)}
                                  onCheckedChange={() => toggleTeam(members)}
                                />
                              </TableCell>
                              <TableCell colSpan={4}>
                                <div className="flex items-center gap-2">
                                  <UsersRound className="h-3.5 w-3.5 text-muted-foreground" />
                                  <span className="font-semibold text-sm">{teamName}</span>
                                  <Badge variant="outline" className="text-xs font-normal">
                                    {members.length} member{members.length !== 1 ? "s" : ""}
                                  </Badge>
                                </div>
                              </TableCell>
                            </TableRow>
                            {members.map((p) => (
                              <TableRow key={p.id}>
                                <TableCell className="pl-8">
                                  <Checkbox
                                    checked={selectedIds.has(p.id)}
                                    onCheckedChange={() => toggleSelection(p.id)}
                                  />
                                </TableCell>
                                <TableCell className="font-medium pl-2">{p.name}</TableCell>
                                <TableCell className="text-sm text-muted-foreground">{p.email}</TableCell>
                                <TableCell>
                                  <Badge variant="outline" className="text-xs">{p.track}</Badge>
                                </TableCell>
                                <TableCell>
                                  <Badge
                                    variant={p.team_status === "has_team" ? "default" : p.team_status === "waitlist" ? "secondary" : "outline"}
                                    className={p.team_status === "has_team" ? "bg-green-500 hover:bg-green-600" : ""}
                                  >
                                    {p.team_status.replace("_", " ")}
                                  </Badge>
                                </TableCell>
                              </TableRow>
                            ))}
                          </>
                        ))
                      ) : (
                        participants.map((p) => (
                          <TableRow key={p.id}>
                            <TableCell>
                              <Checkbox
                                checked={selectedIds.has(p.id)}
                                onCheckedChange={() => toggleSelection(p.id)}
                              />
                            </TableCell>
                            <TableCell className="font-medium">{p.name}</TableCell>
                            <TableCell className="text-sm text-muted-foreground">{p.email}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-xs">{p.track}</Badge>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={p.team_status === "has_team" ? "default" : p.team_status === "waitlist" ? "secondary" : "outline"}
                                className={p.team_status === "has_team" ? "bg-green-500 hover:bg-green-600" : ""}
                              >
                                {p.team_status.replace("_", " ")}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <LayoutTemplate className="h-5 w-5" />
                Email Template
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {templates.length > 0 && (
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <LayoutTemplate className="h-4 w-4" />
                    Quick Start: Choose a Template
                  </Label>
                  <Select onValueChange={(val) => {
                    const t = templates.find((t) => t.id === val);
                    if (t) loadTemplate(t);
                  }}>
                    <SelectTrigger className="h-auto py-2">
                      <SelectValue placeholder="Select a pre-made template..." />
                    </SelectTrigger>
                    <SelectContent className="max-h-[400px]">
                      {templates.map((t) => (
                        <SelectItem key={t.id} value={t.id} className="py-3">
                          <div className="flex flex-col items-start gap-1">
                            <span className="font-medium">{t.name}</span>
                            <span className="text-xs text-muted-foreground">{t.description}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  Variables
                  <span className="text-xs text-muted-foreground font-normal">Click to insert</span>
                </Label>
                <div className="flex flex-wrap gap-1">
                  {TEMPLATE_VARIABLES.map((v) => (
                    <Badge 
                      key={v.key} 
                      variant="outline" 
                      className="cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors"
                      onClick={() => insertVariable(v.key)}
                    >
                      {v.label}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Subject</Label>
                <Input 
                  ref={subjectRef}
                  value={subjectTemplate}
                  onChange={(e) => setSubjectTemplate(e.target.value)}
                  onFocus={() => setLastFocused("subject")}
                  placeholder="Welcome to PassionSeed Hackathon!"
                />
              </div>

              <div className="space-y-2">
                <Label className="flex items-center justify-between">
                  <span>Body</span>
                  <span className="text-xs text-muted-foreground font-normal">HTML supported. Use **bold** and *italic*</span>
                </Label>
                <Textarea 
                  ref={bodyRef}
                  value={bodyTemplate}
                  onChange={(e) => setBodyTemplate(e.target.value)}
                  onFocus={() => setLastFocused("body")}
                  placeholder="Hi {{name}},

Welcome to the hackathon! We're excited to have {{team_name}} participating.

**Important dates:**
* Submission deadline: March 15
* Demo day: March 20

Best regards,
PassionSeed Team"
                  className="min-h-[220px] font-mono text-sm"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <Tabs value={previewTab} onValueChange={(v) => setPreviewTab(v as "rendered" | "html")}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Eye className="h-5 w-5" />
                  Preview
                </CardTitle>
                <TabsList className="h-8 w-auto">
                  <TabsTrigger value="rendered" className="text-xs px-2">
                    <Eye className="h-3 w-3 mr-1" />
                    Rendered
                  </TabsTrigger>
                  <TabsTrigger value="html" className="text-xs px-2">
                    <Code className="h-3 w-3 mr-1" />
                    HTML
                  </TabsTrigger>
                </TabsList>
              </div>
              <CardDescription>
                {previewParticipant ? `Previewing for ${previewParticipant.name}` : "Preview with sample data"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <TabsContent value="rendered" className="mt-0">
                <div className="rounded-lg border bg-white overflow-hidden">
                  <div className="bg-gradient-to-r from-violet-600 to-purple-600 px-4 py-3">
                    <p className="text-white font-semibold text-sm">PassionSeed Hackathon</p>
                  </div>
                  <div className="p-4 space-y-3">
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-1">Subject</p>
                      <p className="font-medium text-sm">{previewEmail.subject}</p>
                    </div>
                    <div className="border-t pt-3">
                      <div 
                        className="prose prose-sm max-w-none text-sm"
                        dangerouslySetInnerHTML={{ __html: previewEmail.html.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] || previewEmail.html }}
                      />
                    </div>
                  </div>
                  <div className="bg-gray-50 px-4 py-3 border-t text-xs text-muted-foreground text-center">
                    PassionSeed, empowering the next generation of innovators
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="html" className="mt-0">
                <div className="rounded-lg border bg-muted p-3 overflow-auto max-h-[300px]">
                  <pre className="text-xs font-mono whitespace-pre-wrap break-all">{previewEmail.html}</pre>
                </div>
              </TabsContent>

              <Button 
                className="w-full mt-4" 
                size="lg"
                disabled={selectedIds.size === 0 || !subjectTemplate.trim() || !bodyTemplate.trim()}
                onClick={() => setConfirmDialogOpen(true)}
              >
                <Send className="mr-2 h-4 w-4" />
                Send to {selectedIds.size} Participants
              </Button>
            </CardContent>
            </Tabs>
          </Card>
        </div>
      </div>

      <Dialog open={confirmDialogOpen} onOpenChange={setConfirmDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Email Send</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p>You are about to send an email to <strong>{selectedIds.size} participants</strong>.</p>
            <p className="text-sm text-muted-foreground mt-2">This action cannot be undone. Please ensure your template is correct.</p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDialogOpen(false)} disabled={sending}>
              Cancel
            </Button>
            <Button onClick={handleSend} disabled={sending}>
              {sending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="mr-2 h-4 w-4" />
                  Confirm & Send
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
      </TabsContent>
    </Tabs>
  );
}
