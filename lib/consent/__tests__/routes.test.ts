/** @jest-environment node */
import { NextRequest, NextResponse } from "next/server";

import { conductDirectionConversation, generateDirectionProfile } from "@/app/actions/advisor-actions";
import { saveDirectionFinderResult } from "@/app/actions/save-direction";
import { createBuildTodo, updateBuildTodo } from "@/actions/build-todos";
import { joinCohort, saveProjectBrief, saveProjectPick } from "@/actions/projectseed";
import { createRequest, rejectRequest } from "@/actions/ps-requests";
import { PATCH as editTodo } from "@/app/api/build-todos/[id]/route";
import { POST as buildTodo } from "@/app/api/build-todos/route";
import { POST as enqueueDirection } from "@/app/api/direction/enqueue/route";
import { POST as transcribe } from "@/app/api/expert-interview/transcribe/route";
import { POST as microPathlab } from "@/app/api/maps/create-micro-pathlab/route";
import { POST as bookMentor } from "@/app/api/mentor-sessions/schedule/route";
import { POST as myPath } from "@/app/api/my-path/route";
import { POST as regeneratePath } from "@/app/api/pathlab/generate/regenerate/route";
import { POST as questionnaire } from "@/app/api/pre-questionnaire/route";
import { POST as cloneSeedMap } from "@/app/api/seeds/clone-map/route";
import { POST as createSeed } from "@/app/api/seeds/create/route";
import { POST as seedCover } from "@/app/api/seeds/upload-cover-image/route";
import { POST as roadmap } from "@/app/api/education/roadmap/generate/route";
import { POST as mapChat } from "@/app/api/map/assessments/[assessmentId]/ai-chat/route";
import { POST as onboardingChat } from "@/app/api/onboarding/chat/route";
import { POST as pathChat } from "@/app/api/pathlab/ai-chat/[activityId]/route";
import { POST as pathAnswer } from "@/app/api/pathlab/assessments/submit/route";
import { POST as pathEnroll } from "@/app/api/pathlab/enroll/route";
import { POST as pathReflect } from "@/app/api/pathlab/reflect/route";
import { POST as slip } from "@/app/api/trials/[token]/slip/route";
import { POST as avatar } from "@/app/api/upload/avatar/route";
import { POST as chunk } from "@/app/api/upload/chunk/route";
import { POST as documents } from "@/app/api/upload/documents/route";
import { POST as images } from "@/app/api/upload/images/route";
import { POST as presigned } from "@/app/api/upload/presigned/route";
import { POST as upload } from "@/app/api/upload/route";
import { POST as stream } from "@/app/api/upload/stream/route";
import { enhanceVision, generateMilestones } from "@/lib/ai/north-star-enhancer";

/**
 * Every place that must ask first answers 403 consent_required, and has read
 * or written nothing by then: any use of the database throws here.
 */
const mockRequire = jest.fn();
jest.mock("@/lib/consent/requireFeatureConsent", () => ({
  requireFeatureConsent: (feature: string) => mockRequire(feature),
}));
const mockOwner = jest.fn();
jest.mock("@/utils/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "user-1" } }, error: null }) },
    from: () => {
      throw new Error("read or wrote the database before asking");
    },
  }),
  createServiceRoleClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: mockOwner() }) }) }) }),
  }),
}));
jest.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { getUser: async () => ({ data: { user: { id: "user-1" } } }) } }),
}));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("@/lib/ai/pathlab-generator", () => ({}));
jest.mock("@/lib/trials/trial-token-server", () => ({
  resolveTrialAccessByToken: async () => ({ id: "trial-1", status: "trialing" }),
}));
jest.mock("@/lib/ai/usage-limit", () => ({
  AI_LIMIT_MESSAGE: "limit",
  allowAiCall: () => {
    throw new Error("spent an AI call before asking");
  },
}));
jest.mock("@/lib/ai/modelRegistry", () => ({ getModel: jest.fn() }));
jest.mock("ai", () => ({ generateText: jest.fn(), streamText: jest.fn(), generateObject: jest.fn() }));
jest.mock("@/lib/ai/conversationEngine", () => ({ conductDirectionConversation: jest.fn(), summarizeConversation: jest.fn() }));
jest.mock("@/lib/ai/directionProfileEngine", () => ({}));
jest.mock("@/lib/backblaze", () => ({ b2: {}, B2Service: class {} }), { virtual: true });

const refusal = (feature: string) => ({ code: "consent_required", feature, error: "ask first" });

beforeEach(() => {
  mockOwner.mockReturnValue({ user_id: "user-1" });
  mockRequire.mockImplementation((feature: string) => ({
    ok: false,
    refusal: refusal(feature),
    response: NextResponse.json(refusal(feature), { status: 403 }),
  }));
});

type Handler = (request: NextRequest, context: never) => Promise<Response>;

const json = (body: unknown, headers: Record<string, string> = {}) =>
  new NextRequest("https://passionseed.org/api/x", { method: "POST", body: JSON.stringify(body), headers });
const params = (value: Record<string, string>) => ({ params: Promise.resolve(value) }) as never;
const reflection = { enrollmentId: "e", dayNumber: 1, energyLevel: 5, confusionLevel: 5, interestLevel: 5, decision: "pause" };
const firstChunk = {
  "x-upload-session-id": "session_0123456789abcdef",
  "x-chunk-index": "0",
  "x-total-chunks": "1",
  "x-file-name": "work.png",
  "x-file-type": "image/png",
  "x-file-size": "1000",
  "x-node-id": "00000000-0000-4000-8000-000000000000",
};

it.each<[string, Handler, NextRequest, never, string]>([
  ["AI chat on a map", mapChat as Handler, json({ message: "hi" }), params({ assessmentId: "a" }), "ai"],
  ["AI chat in a PathLab", pathChat as Handler, json({ message: "hi" }), params({ activityId: "a" }), "ai"],
  ["AI roadmap", roadmap as Handler, json({}), undefined as never, "ai"],
  ["AI onboarding chat", onboardingChat as Handler, json({}), undefined as never, "ai"],
  ["Direction Finder analysis", enqueueDirection as unknown as Handler, json({ answers: {} }), undefined as never, "direction_finder"],
  ["PathLab reflection", pathReflect as Handler, json({ ...reflection, openResponse: "I learned" }), undefined as never, "reflection"],
  ["PathLab written answer", pathAnswer as Handler, json({ progress_id: "p", assessment_id: "a", text_answer: "mine" }), undefined as never, "reflection"],
  ["PathLab why I joined", pathEnroll as Handler, json({ seedId: "s", whyJoined: "curious" }), undefined as never, "reflection"],
  ["upload", upload as Handler, json({}), undefined as never, "upload"],
  ["image upload", images as Handler, json({}), undefined as never, "upload"],
  ["document upload", documents as Handler, json({}), undefined as never, "upload"],
  ["presigned upload", presigned as Handler, json({}), undefined as never, "upload"],
  ["stream upload", stream as Handler, json({}), undefined as never, "upload"],
  ["large upload", chunk as Handler, json({}, firstChunk), undefined as never, "upload"],
  ["avatar upload", avatar as Handler, json({}), undefined as never, "upload"],
  ["creating a seed", createSeed as Handler, json({ title: "x" }), undefined as never, "project"],
  ["copying a map into a seed", cloneSeedMap as Handler, json({}), undefined as never, "project"],
  ["importing a micro PathLab", microPathlab as Handler, json({}), undefined as never, "project"],
  ["seed cover upload", seedCover as Handler, json({}), undefined as never, "upload"],
  ["voice to text", transcribe as Handler, json({}), undefined as never, "ai"],
  ["AI rewrite of a PathLab", regeneratePath as Handler, json({}), undefined as never, "ai"],
  ["booking a mentor", bookMentor as unknown as Handler, json({}), undefined as never, "message"],
  ["questionnaire", questionnaire as Handler, json({}), undefined as never, "reflection"],
  ["saving a plan", myPath as unknown as Handler, json({}), undefined as never, "north_star"],
  ["build todo by token", buildTodo as Handler, json({ title: "x" }, { authorization: "Bearer t" }), undefined as never, "project"],
  ["renaming a build todo by token", editTodo as unknown as Handler, json({ title: "y" }, { authorization: "Bearer t" }), params({ id: "1" }), "project"],
  ["PathLab answer hidden in an object", pathReflect as Handler, json({ ...reflection, extraPromptResponses: { q: { text: "my essay" } } }), undefined as never, "reflection"],
  ["PathLab file hidden in an object", pathAnswer as Handler, json({ progress_id: "p", assessment_id: "a", file_urls: [{ url: "https://x" }] }), undefined as never, "reflection"],
  ["payment slip", slip as Handler, json({}), params({ token: "0".repeat(32) }), "payment"],
])("%s answers 403 until the person was asked", async (_name, handler, request, context, feature) => {
  const response = await handler(request, context);
  expect(response.status).toBe(403);
  expect(await response.json()).toEqual(refusal(feature));
});

it.each([
  ["enhancing a vision", () => enhanceVision("my goal"), "north_star"],
  ["drafting milestones", () => generateMilestones("my goal"), "north_star"],
  ["picking a ProjectSeed project", () => saveProjectPick({ customTitle: "mine" }), "project"],
  ["joining ProjectSeed under a name", () => joinCohort("code", "My name"), "project"],
  ["explaining a ProjectSeed project", () => saveProjectBrief({ whatBuild: "a", whyThis: "b", whoFor: "c" }), "project"],
])("%s returns the refusal, so the page can ask", async (_name, run, feature) => {
  expect(await run()).toMatchObject({ code: "consent_required", feature });
});

it.each([
  ["adding a build todo", () => createBuildTodo("x"), "project"],
  ["renaming a build todo", () => updateBuildTodo("1", { title: "y" }), "project"],
  ["asking another team for help", () => createRequest(new FormData()), "message"],
  ["saying no to another team", () => rejectRequest("1", "because"), "message"],
])("%s is refused", async (_name, run, feature) => {
  await expect(run()).rejects.toThrow("ask first");
  expect(mockRequire).toHaveBeenCalledWith(feature);
});

it.each([
  ["talking to the advisor", () => conductDirectionConversation([], {} as never)],
  ["building a profile", () => generateDirectionProfile([], {} as never)],
  ["saving Direction Finder answers", () => saveDirectionFinderResult({} as never, null)],
])("%s is refused", async (_name, run) => {
  await expect(run()).rejects.toThrow("ask first");
  expect(mockRequire).toHaveBeenCalledWith("direction_finder");
});

describe("moving through a PathLab never asks", () => {
  const error = jest.spyOn(console, "error").mockImplementation(() => {});
  const log = jest.spyOn(console, "log").mockImplementation(() => {});
  afterAll(() => {
    error.mockRestore();
    log.mockRestore();
  });

  it.each<[string, Handler, NextRequest]>([
    ["sliders and a next step", pathReflect as Handler, json({ ...reflection, openResponse: " ", extraPromptResponses: {} })],
    ["quitting with a picked reason", pathReflect as Handler, json({ ...reflection, decision: "quit", exitReflection: { reasonCategory: "boring" } })],
    ["quiz answers", pathAnswer as Handler, json({ progress_id: "p", assessment_id: "a", quiz_answers: { q: "A" } })],
    ["a checklist", pathAnswer as Handler, json({ progress_id: "p", assessment_id: "a", metadata: { checked: [true] } })],
    ["joining without a note", pathEnroll as Handler, json({ seedId: "s", whyJoined: "" })],
    ["starting over", pathEnroll as Handler, json({ seedId: "s", whyJoined: "Restarting path exploration", restart: true })],
  ])("%s", async (_name, handler, request) => {
    await handler(request, undefined as never);
    expect(mockRequire).not.toHaveBeenCalled();
  });
});

it("never asks a parent paying from the link on their own account", async () => {
  mockOwner.mockReturnValue({ user_id: "the-student" });
  const response = await slip(json({}), params({ token: "0".repeat(32) }));
  expect(response.status).toBe(400);
  expect(mockRequire).not.toHaveBeenCalled();
});
