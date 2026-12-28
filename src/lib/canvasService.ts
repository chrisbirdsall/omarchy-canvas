import type {
  Assignment,
  AssignmentOverride,
  BulkOperationResult,
  CalendarEvent,
  CanvasRateLimit,
  ContentMigration,
  Conversation,
  Course,
  CourseFile,
  CourseModule,
  CourseWorkspaceData,
  DiscussionTopic,
  ModuleItem,
  Quiz,
  RawApiResponse,
  Rubric,
  RubricCriterionScore,
  Submission,
  WikiPage,
} from "../types/canvas";
import { createInitialDemoState } from "./demoData";
import {
  canvasBulkPublishNative,
  canvasBulkShiftDatesNative,
  canvasGraphqlNative,
  canvasRequestNative,
  canvasUploadFileNative,
} from "./tauri";

export type RateLimitObserver = (limit: CanvasRateLimit) => void;

function shiftDate(iso: string | null | undefined, days: number): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

export class CanvasService {
  private demoState = createInitialDemoState();
  private onRateLimit?: RateLimitObserver;

  constructor(onRateLimit?: RateLimitObserver) {
    this.onRateLimit = onRateLimit;
  }

  private reportLimit(limit: CanvasRateLimit) {
    this.onRateLimit?.(limit);
  }

  resetDemo() {
    this.demoState = createInitialDemoState();
  }

  async listCourses(profileId: string | null): Promise<Course[]> {
    if (!profileId) {
      this.reportLimit({ remaining: 700, request_cost: 0.1, elapsed_ms: 14, pages_fetched: 1 });
      return this.demoState.courses.map((c) => ({ ...c }));
    }
    const resp = await canvasRequestNative({
      profileId,
      method: "GET",
      path: "/courses",
      query: [
        ["enrollment_type", "teacher"],
        ["include[]", "term"],
        ["include[]", "total_students"],
        ["include[]", "needs_grading_count"],
        ["include[]", "syllabus_body"],
      ],
      paginate: true,
    });
    this.reportLimit(resp.rate_limit);
    if (!resp.ok) throw new Error(`Failed loading courses (HTTP ${resp.status})`);
    return (Array.isArray(resp.data) ? resp.data : []) as Course[];
  }

  async loadCourseWorkspace(profileId: string | null, courseId: number): Promise<CourseWorkspaceData> {
    if (!profileId) {
      this.reportLimit({ remaining: 698.4, request_cost: 0.6, elapsed_ms: 28, pages_fetched: 1 });
      const ws = this.demoState.workspaces[courseId];
      if (!ws) throw new Error(`Demo course ${courseId} not found`);
      return structuredClone(ws);
    }

    const req = (path: string, query?: [string, string][]) =>
      canvasRequestNative({ profileId, method: "GET", path, query, paginate: true, maxPages: 12 })
        .then((r) => {
          this.reportLimit(r.rate_limit);
          return r.ok ? r.data : [];
        })
        .catch(() => []);

    const [
      courseResp,
      sections,
      modules,
      assignmentGroups,
      assignments,
      submissions,
      enrollments,
      groups,
      rubrics,
      discussions,
      announcements,
      pages,
      files,
      quizzes,
      externalTools,
      migrations,
      analytics,
      calendarEvents,
    ] = await Promise.all([
      canvasRequestNative({
        profileId,
        method: "GET",
        path: `/courses/${courseId}`,
        query: [["include[]", "syllabus_body"], ["include[]", "term"], ["include[]", "total_students"]],
      }),
      req(`/courses/${courseId}/sections`, [["include[]", "total_students"]]),
      req(`/courses/${courseId}/modules`, [["include[]", "items"]]),
      req(`/courses/${courseId}/assignment_groups`),
      req(`/courses/${courseId}/assignments`, [["include[]", "overrides"], ["include[]", "needs_grading_count"]]),
      req(`/courses/${courseId}/students/submissions`, [
        ["student_ids[]", "all"],
        ["include[]", "submission_comments"],
        ["include[]", "rubric_assessment"],
      ]),
      req(`/courses/${courseId}/enrollments`, [["type[]", "StudentEnrollment"], ["include[]", "grades"]]),
      req(`/courses/${courseId}/groups`),
      req(`/courses/${courseId}/rubrics`),
      req(`/courses/${courseId}/discussion_topics`),
      req(`/courses/${courseId}/discussion_topics`, [["only_announcements", "true"]]),
      req(`/courses/${courseId}/pages`),
      req(`/courses/${courseId}/files`),
      req(`/courses/${courseId}/quizzes`),
      req(`/courses/${courseId}/external_tools`),
      req(`/courses/${courseId}/content_migrations`),
      req(`/courses/${courseId}/analytics/student_summaries`),
      req(`/calendar_events`, [["context_codes[]", `course_${courseId}`]]),
    ]);

    const course = (courseResp.ok ? courseResp.data : { id: courseId, name: `Course ${courseId}`, course_code: String(courseId), workflow_state: "available" }) as Course;
    const mergedDiscussions: DiscussionTopic[] = [
      ...(Array.isArray(announcements) ? (announcements as DiscussionTopic[]).map((a) => ({ ...a, is_announcement: true })) : []),
      ...(Array.isArray(discussions) ? (discussions as DiscussionTopic[]) : []),
    ];

    return {
      course,
      sections: Array.isArray(sections) ? (sections as CourseWorkspaceData["sections"]) : [],
      modules: Array.isArray(modules) ? (modules as CourseModule[]).map((m) => ({ ...m, items: m.items ?? [] })) : [],
      assignmentGroups: Array.isArray(assignmentGroups) ? (assignmentGroups as CourseWorkspaceData["assignmentGroups"]) : [],
      assignments: Array.isArray(assignments) ? (assignments as Assignment[]) : [],
      submissions: Array.isArray(submissions) ? (submissions as Submission[]) : [],
      enrollments: Array.isArray(enrollments) ? (enrollments as CourseWorkspaceData["enrollments"]) : [],
      groups: Array.isArray(groups) ? (groups as CourseWorkspaceData["groups"]) : [],
      rubrics: Array.isArray(rubrics) ? (rubrics as Rubric[]) : [],
      discussions: mergedDiscussions,
      pages: Array.isArray(pages) ? (pages as WikiPage[]) : [],
      files: Array.isArray(files) ? (files as CourseFile[]) : [],
      quizzes: Array.isArray(quizzes) ? (quizzes as Quiz[]) : [],
      outcomes: [],
      calendarEvents: Array.isArray(calendarEvents) ? (calendarEvents as CalendarEvent[]) : [],
      analytics: Array.isArray(analytics) ? (analytics as CourseWorkspaceData["analytics"]) : [],
      externalTools: Array.isArray(externalTools) ? (externalTools as CourseWorkspaceData["externalTools"]) : [],
      migrations: Array.isArray(migrations) ? (migrations as ContentMigration[]) : [],
    };
  }

  async listConversations(profileId: string | null): Promise<Conversation[]> {
    if (!profileId) {
      return structuredClone(this.demoState.conversations);
    }
    const resp = await canvasRequestNative({
      profileId,
      method: "GET",
      path: "/conversations",
      query: [["scope", "inbox"]],
      paginate: true,
      maxPages: 5,
    });
    this.reportLimit(resp.rate_limit);
    return Array.isArray(resp.data) ? (resp.data as Conversation[]) : [];
  }

  async gradeSubmission(
    profileId: string | null,
    courseId: number,
    assignmentId: number,
    userId: number,
    payload: {
      posted_grade?: string;
      excuse?: boolean;
      late_policy_status?: "late" | "missing" | "extended" | "none";
      comment?: string;
      rubric_assessment?: Record<string, RubricCriterionScore>;
    }
  ): Promise<Submission> {
    if (!profileId) {
      const ws = this.demoState.workspaces[courseId];
      let sub = ws.submissions.find((s) => s.assignment_id === assignmentId && s.user_id === userId);
      if (!sub) {
        sub = {
          id: Date.now(),
          assignment_id: assignmentId,
          user_id: userId,
          score: null,
          grade: null,
          workflow_state: "unsubmitted",
          late: false,
          missing: false,
          excused: false,
          attachments: [],
          submission_comments: [],
        };
        ws.submissions.push(sub);
      }
      if (payload.posted_grade !== undefined && payload.posted_grade !== "") {
        const numeric = Number(payload.posted_grade);
        sub.score = Number.isNaN(numeric) ? sub.score : numeric;
        sub.grade = payload.posted_grade;
        sub.workflow_state = "graded";
        sub.graded_at = new Date().toISOString();
      }
      if (payload.excuse !== undefined) {
        sub.excused = payload.excuse;
        if (payload.excuse) sub.grade = "EX";
      }
      if (payload.late_policy_status) {
        sub.late_policy_status = payload.late_policy_status;
        sub.late = payload.late_policy_status === "late";
        sub.missing = payload.late_policy_status === "missing";
      }
      if (payload.rubric_assessment) {
        sub.rubric_assessment = payload.rubric_assessment;
      }
      if (payload.comment && payload.comment.trim()) {
        sub.submission_comments = [
          ...(sub.submission_comments ?? []),
          {
            id: Date.now(),
            author_id: 99,
            author_name: "Prof. Chris Birdsall",
            comment: payload.comment.trim(),
            created_at: new Date().toISOString(),
          },
        ];
      }
      this.recomputeCourseMetrics(courseId);
      this.reportLimit({ remaining: 697.8, request_cost: 0.2, elapsed_ms: 19, pages_fetched: 1 });
      return structuredClone(sub);
    }

    const body: Record<string, unknown> = {
      submission: {
        ...(payload.posted_grade !== undefined ? { posted_grade: payload.posted_grade } : {}),
        ...(payload.excuse !== undefined ? { excuse: payload.excuse } : {}),
        ...(payload.late_policy_status ? { late_policy_status: payload.late_policy_status } : {}),
      },
    };
    if (payload.comment && payload.comment.trim()) {
      body.comment = { text_comment: payload.comment.trim() };
    }
    if (payload.rubric_assessment) {
      body.rubric_assessment = payload.rubric_assessment;
    }

    const resp = await canvasRequestNative({
      profileId,
      method: "PUT",
      path: `/courses/${courseId}/assignments/${assignmentId}/submissions/${userId}`,
      body,
    });
    this.reportLimit(resp.rate_limit);
    if (!resp.ok) throw new Error(`Failed saving grade (HTTP ${resp.status})`);
    return resp.data as Submission;
  }

  async createAssignment(
    profileId: string | null,
    courseId: number,
    assignment: Partial<Assignment>
  ): Promise<Assignment> {
    if (!profileId) {
      const ws = this.demoState.workspaces[courseId];
      const created: Assignment = {
        id: Math.floor(1000 + Math.random() * 9000),
        course_id: courseId,
        name: assignment.name || "Untitled Assignment",
        description: assignment.description || "",
        due_at: assignment.due_at || null,
        unlock_at: assignment.unlock_at || null,
        lock_at: assignment.lock_at || null,
        points_possible: assignment.points_possible ?? 100,
        grading_type: assignment.grading_type || "points",
        assignment_group_id: assignment.assignment_group_id || ws.assignmentGroups[0]?.id || 1,
        published: assignment.published ?? false,
        submission_types: assignment.submission_types || ["online_upload"],
        needs_grading_count: 0,
        post_manually: assignment.post_manually ?? false,
        overrides: [],
      };
      ws.assignments.push(created);
      return structuredClone(created);
    }
    const resp = await canvasRequestNative({
      profileId,
      method: "POST",
      path: `/courses/${courseId}/assignments`,
      body: { assignment },
    });
    this.reportLimit(resp.rate_limit);
    if (!resp.ok) throw new Error(`Failed creating assignment (HTTP ${resp.status})`);
    return resp.data as Assignment;
  }

  async updateAssignment(
    profileId: string | null,
    courseId: number,
    assignmentId: number,
    patch: Partial<Assignment>
  ): Promise<Assignment> {
    if (!profileId) {
      const ws = this.demoState.workspaces[courseId];
      const target = ws.assignments.find((a) => a.id === assignmentId);
      if (!target) throw new Error("Assignment not found");
      Object.assign(target, patch);
      return structuredClone(target);
    }
    const resp = await canvasRequestNative({
      profileId,
      method: "PUT",
      path: `/courses/${courseId}/assignments/${assignmentId}`,
      body: { assignment: patch },
    });
    this.reportLimit(resp.rate_limit);
    if (!resp.ok) throw new Error(`Failed updating assignment (HTTP ${resp.status})`);
    return resp.data as Assignment;
  }

  async createAssignmentOverride(
    profileId: string | null,
    courseId: number,
    assignmentId: number,
    override: Omit<AssignmentOverride, "id" | "assignment_id">
  ): Promise<AssignmentOverride> {
    if (!profileId) {
      const ws = this.demoState.workspaces[courseId];
      const target = ws.assignments.find((a) => a.id === assignmentId);
      if (!target) throw new Error("Assignment not found");
      const created: AssignmentOverride = {
        id: Math.floor(4000 + Math.random() * 5000),
        assignment_id: assignmentId,
        ...override,
      };
      target.overrides = [...(target.overrides ?? []), created];
      return structuredClone(created);
    }
    const resp = await canvasRequestNative({
      profileId,
      method: "POST",
      path: `/courses/${courseId}/assignments/${assignmentId}/overrides`,
      body: { assignment_override: override },
    });
    this.reportLimit(resp.rate_limit);
    if (!resp.ok) throw new Error(`Failed creating override (HTTP ${resp.status})`);
    return resp.data as AssignmentOverride;
  }

  async createModule(profileId: string | null, courseId: number, name: string, unlockAt?: string | null): Promise<CourseModule> {
    if (!profileId) {
      const ws = this.demoState.workspaces[courseId];
      const created: CourseModule = {
        id: Math.floor(250 + Math.random() * 700),
        name,
        position: ws.modules.length + 1,
        unlock_at: unlockAt ?? null,
        require_sequential_progress: false,
        published: false,
        items_count: 0,
        items: [],
      };
      ws.modules.push(created);
      return structuredClone(created);
    }
    const resp = await canvasRequestNative({
      profileId,
      method: "POST",
      path: `/courses/${courseId}/modules`,
      body: { module: { name, unlock_at: unlockAt ?? undefined } },
    });
    this.reportLimit(resp.rate_limit);
    if (!resp.ok) throw new Error(`Failed creating module (HTTP ${resp.status})`);
    return { ...(resp.data as CourseModule), items: [] };
  }

  async addModuleItem(
    profileId: string | null,
    courseId: number,
    moduleId: number,
    item: { title: string; type: ModuleItem["type"]; content_id?: number; page_url?: string; external_url?: string }
  ): Promise<ModuleItem> {
    if (!profileId) {
      const ws = this.demoState.workspaces[courseId];
      const mod = ws.modules.find((m) => m.id === moduleId);
      if (!mod) throw new Error("Module not found");
      const created: ModuleItem = {
        id: Date.now(),
        module_id: moduleId,
        position: mod.items.length + 1,
        title: item.title,
        type: item.type,
        content_id: item.content_id,
        page_url: item.page_url,
        external_url: item.external_url,
        published: true,
      };
      mod.items.push(created);
      mod.items_count = mod.items.length;
      return structuredClone(created);
    }
    const resp = await canvasRequestNative({
      profileId,
      method: "POST",
      path: `/courses/${courseId}/modules/${moduleId}/items`,
      body: { module_item: item },
    });
    this.reportLimit(resp.rate_limit);
    if (!resp.ok) throw new Error(`Failed adding module item (HTTP ${resp.status})`);
    return resp.data as ModuleItem;
  }

  async reorderModuleItem(
    profileId: string | null,
    courseId: number,
    moduleId: number,
    itemId: number,
    direction: "up" | "down"
  ): Promise<void> {
    if (!profileId) {
      const ws = this.demoState.workspaces[courseId];
      const mod = ws.modules.find((m) => m.id === moduleId);
      if (!mod) return;
      const idx = mod.items.findIndex((it) => it.id === itemId);
      const nextIdx = direction === "up" ? idx - 1 : idx + 1;
      if (idx < 0 || nextIdx < 0 || nextIdx >= mod.items.length) return;
      const [moved] = mod.items.splice(idx, 1);
      mod.items.splice(nextIdx, 0, moved);
      mod.items.forEach((it, i) => (it.position = i + 1));
      return;
    }
    await canvasRequestNative({
      profileId,
      method: "PUT",
      path: `/courses/${courseId}/modules/${moduleId}/items/${itemId}`,
      body: { module_item: { position: direction === "up" ? 1 : 99 } },
    });
  }

  async savePage(
    profileId: string | null,
    courseId: number,
    page: { url?: string; title: string; body: string; published: boolean }
  ): Promise<WikiPage> {
    if (!profileId) {
      const ws = this.demoState.workspaces[courseId];
      if (page.url) {
        const existing = ws.pages.find((p) => p.url === page.url);
        if (existing) {
          existing.title = page.title;
          existing.body = page.body;
          existing.published = page.published;
          existing.updated_at = new Date().toISOString();
          return structuredClone(existing);
        }
      }
      const slug = page.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      const created: WikiPage = {
        page_id: Date.now(),
        url: slug || `page-${Date.now()}`,
        title: page.title,
        body: page.body,
        published: page.published,
        front_page: false,
        editing_roles: "teachers",
        updated_at: new Date().toISOString(),
      };
      ws.pages.push(created);
      return structuredClone(created);
    }
    const method = page.url ? "PUT" : "POST";
    const path = page.url ? `/courses/${courseId}/pages/${page.url}` : `/courses/${courseId}/pages`;
    const resp = await canvasRequestNative({
      profileId,
      method,
      path,
      body: { wiki_page: { title: page.title, body: page.body, published: page.published } },
    });
    this.reportLimit(resp.rate_limit);
    if (!resp.ok) throw new Error(`Failed saving page (HTTP ${resp.status})`);
    return resp.data as WikiPage;
  }

  async updateCourseSettings(
    profileId: string | null,
    courseId: number,
    patch: Partial<Course>
  ): Promise<Course> {
    if (!profileId) {
      const ws = this.demoState.workspaces[courseId];
      Object.assign(ws.course, patch);
      const listCourse = this.demoState.courses.find((c) => c.id === courseId);
      if (listCourse) Object.assign(listCourse, patch);
      return structuredClone(ws.course);
    }
    const resp = await canvasRequestNative({
      profileId,
      method: "PUT",
      path: `/courses/${courseId}`,
      body: { course: patch },
    });
    this.reportLimit(resp.rate_limit);
    if (!resp.ok) throw new Error(`Failed updating course (HTTP ${resp.status})`);
    return resp.data as Course;
  }

  async uploadFile(
    profileId: string | null,
    courseId: number,
    file: File,
    folderPath: string
  ): Promise<CourseFile> {
    if (!profileId) {
      const ws = this.demoState.workspaces[courseId];
      const created: CourseFile = {
        id: Date.now(),
        display_name: file.name,
        filename: file.name,
        folder_path: folderPath || "/",
        content_type: file.type || "application/octet-stream",
        size: file.size,
        locked: false,
        hidden: false,
        updated_at: new Date().toISOString(),
      };
      ws.files.unshift(created);
      return structuredClone(created);
    }
    const buffer = await file.arrayBuffer();
    const res = await canvasUploadFileNative({
      profileId,
      courseId,
      fileName: file.name,
      contentType: file.type || "application/octet-stream",
      bytes: Array.from(new Uint8Array(buffer)),
      parentFolderPath: folderPath || undefined,
    });
    return res as unknown as CourseFile;
  }

  async createDiscussionOrAnnouncement(
    profileId: string | null,
    courseId: number,
    payload: { title: string; message: string; is_announcement: boolean; pinned?: boolean; delayed_post_at?: string | null }
  ): Promise<DiscussionTopic> {
    if (!profileId) {
      const ws = this.demoState.workspaces[courseId];
      const created: DiscussionTopic = {
        id: Date.now(),
        title: payload.title,
        message: payload.message,
        posted_at: new Date().toISOString(),
        delayed_post_at: payload.delayed_post_at ?? null,
        published: true,
        pinned: payload.pinned ?? false,
        locked: false,
        is_announcement: payload.is_announcement,
        author_name: "Prof. Chris Birdsall",
        discussion_subentry_count: 0,
        unread_count: 0,
        entries: [],
      };
      ws.discussions.unshift(created);
      return structuredClone(created);
    }
    const resp = await canvasRequestNative({
      profileId,
      method: "POST",
      path: `/courses/${courseId}/discussion_topics`,
      body: { ...payload, published: true },
    });
    this.reportLimit(resp.rate_limit);
    if (!resp.ok) throw new Error(`Failed posting topic (HTTP ${resp.status})`);
    return resp.data as DiscussionTopic;
  }

  async sendConversation(
    profileId: string | null,
    payload: { recipientIds: number[]; recipientNames: string[]; subject: string; body: string; courseId?: number; contextName?: string }
  ): Promise<Conversation> {
    if (!profileId) {
      const created: Conversation = {
        id: Date.now(),
        subject: payload.subject,
        workflow_state: "read",
        last_message: payload.body,
        last_message_at: new Date().toISOString(),
        message_count: 1,
        context_name: payload.contextName || "Course Message",
        course_id: payload.courseId,
        participants: [
          ...payload.recipientIds.map((id, i) => ({ id, name: payload.recipientNames[i] || `User #${id}` })),
          { id: 99, name: "Prof. Chris Birdsall" },
        ],
        messages: [
          {
            id: Date.now() + 1,
            author_id: 99,
            author_name: "Prof. Chris Birdsall",
            body: payload.body,
            created_at: new Date().toISOString(),
          },
        ],
      };
      this.demoState.conversations.unshift(created);
      return structuredClone(created);
    }
    const resp = await canvasRequestNative({
      profileId,
      method: "POST",
      path: "/conversations",
      body: {
        recipients: payload.recipientIds.map(String),
        subject: payload.subject,
        body: payload.body,
        context_code: payload.courseId ? `course_${payload.courseId}` : undefined,
      },
    });
    this.reportLimit(resp.rate_limit);
    if (!resp.ok) throw new Error(`Failed sending message (HTTP ${resp.status})`);
    return resp.data as Conversation;
  }

  async replyConversation(profileId: string | null, conversationId: number, body: string): Promise<void> {
    if (!profileId) {
      const conv = this.demoState.conversations.find((c) => c.id === conversationId);
      if (!conv) return;
      conv.messages.push({
        id: Date.now(),
        author_id: 99,
        author_name: "Prof. Chris Birdsall",
        body,
        created_at: new Date().toISOString(),
      });
      conv.last_message = body;
      conv.last_message_at = new Date().toISOString();
      conv.message_count = conv.messages.length;
      conv.workflow_state = "read";
      return;
    }
    const resp = await canvasRequestNative({
      profileId,
      method: "POST",
      path: `/conversations/${conversationId}/add_message`,
      body: { body },
    });
    this.reportLimit(resp.rate_limit);
    if (!resp.ok) throw new Error(`Failed sending reply (HTTP ${resp.status})`);
  }

  async bulkShiftDates(
    profileId: string | null,
    courseId: number,
    items: { kind: string; id: number; due_at?: string | null; unlock_at?: string | null; lock_at?: string | null }[],
    shiftDays: number
  ): Promise<BulkOperationResult> {
    if (!profileId) {
      const ws = this.demoState.workspaces[courseId];
      for (const item of items) {
        if (item.kind === "assignment") {
          const a = ws.assignments.find((x) => x.id === item.id);
          if (a) {
            a.due_at = shiftDate(a.due_at, shiftDays);
            a.unlock_at = shiftDate(a.unlock_at, shiftDays);
            a.lock_at = shiftDate(a.lock_at, shiftDays);
          }
        } else if (item.kind === "quiz") {
          const q = ws.quizzes.find((x) => x.id === item.id);
          if (q) {
            q.due_at = shiftDate(q.due_at, shiftDays);
            q.unlock_at = shiftDate(q.unlock_at, shiftDays);
            q.lock_at = shiftDate(q.lock_at, shiftDays);
          }
        }
      }
      return { succeeded: items.length, failed: 0, errors: [] };
    }
    return canvasBulkShiftDatesNative({ profileId, courseId, items, shiftDays });
  }

  async bulkPublish(
    profileId: string | null,
    courseId: number,
    items: { kind: string; id: string; published: boolean }[]
  ): Promise<BulkOperationResult> {
    if (!profileId) {
      const ws = this.demoState.workspaces[courseId];
      for (const item of items) {
        if (item.kind === "module") {
          const m = ws.modules.find((x) => String(x.id) === item.id);
          if (m) m.published = item.published;
        } else if (item.kind === "assignment") {
          const a = ws.assignments.find((x) => String(x.id) === item.id);
          if (a) a.published = item.published;
        } else if (item.kind === "page") {
          const p = ws.pages.find((x) => x.url === item.id);
          if (p) p.published = item.published;
        } else if (item.kind === "quiz") {
          const q = ws.quizzes.find((x) => String(x.id) === item.id);
          if (q) q.published = item.published;
        }
      }
      return { succeeded: items.length, failed: 0, errors: [] };
    }
    return canvasBulkPublishNative({ profileId, courseId, items });
  }

  async startCourseMigration(
    profileId: string | null,
    targetCourseId: number,
    sourceCourseId: number,
    sourceCourseName: string,
    shiftDates: boolean,
    oldStart?: string,
    newStart?: string
  ): Promise<ContentMigration> {
    if (!profileId) {
      const ws = this.demoState.workspaces[targetCourseId];
      const created: ContentMigration = {
        id: Date.now(),
        migration_type: "course_copy_importer",
        workflow_state: "completed",
        source_course_name: sourceCourseName,
        created_at: new Date().toISOString(),
        progress_pct: 100,
        date_shift_applied: shiftDates,
      };
      ws.migrations.unshift(created);
      return structuredClone(created);
    }
    const resp = await canvasRequestNative({
      profileId,
      method: "POST",
      path: `/courses/${targetCourseId}/content_migrations`,
      body: {
        migration_type: "course_copy_importer",
        settings: { source_course_id: sourceCourseId },
        ...(shiftDates && oldStart && newStart
          ? { date_shift_options: { shift_dates: true, old_start_date: oldStart, new_start_date: newStart } }
          : {}),
      },
    });
    this.reportLimit(resp.rate_limit);
    if (!resp.ok) throw new Error(`Migration failed (HTTP ${resp.status})`);
    return resp.data as ContentMigration;
  }

  async saveRubric(profileId: string | null, courseId: number, rubric: Omit<Rubric, "id">): Promise<Rubric> {
    if (!profileId) {
      const ws = this.demoState.workspaces[courseId];
      const created: Rubric = { id: Date.now(), ...rubric };
      ws.rubrics.push(created);
      return structuredClone(created);
    }
    const criteriaMap: Record<string, unknown> = {};
    rubric.criteria.forEach((c, idx) => {
      const ratingsMap: Record<string, unknown> = {};
      c.ratings.forEach((r, rIdx) => {
        ratingsMap[String(rIdx)] = { description: r.description, points: r.points, long_description: r.long_description ?? "" };
      });
      criteriaMap[String(idx)] = { description: c.description, points: c.points, long_description: c.long_description ?? "", ratings: ratingsMap };
    });
    const resp = await canvasRequestNative({
      profileId,
      method: "POST",
      path: `/courses/${courseId}/rubrics`,
      body: { rubric: { title: rubric.title, criteria: criteriaMap } },
    });
    this.reportLimit(resp.rate_limit);
    if (!resp.ok) throw new Error(`Failed saving rubric (HTTP ${resp.status})`);
    return (resp.data as { rubric?: Rubric }).rubric ?? ({ id: Date.now(), ...rubric });
  }

  async createCalendarEvent(
    profileId: string | null,
    courseId: number,
    event: { title: string; description: string; start_at: string; end_at: string; location_name?: string }
  ): Promise<CalendarEvent> {
    if (!profileId) {
      const ws = this.demoState.workspaces[courseId];
      const created: CalendarEvent = {
        id: Date.now(),
        context_code: `course_${courseId}`,
        course_id: courseId,
        type: "event",
        ...event,
      };
      ws.calendarEvents.push(created);
      return structuredClone(created);
    }
    const resp = await canvasRequestNative({
      profileId,
      method: "POST",
      path: "/calendar_events",
      body: { calendar_event: { context_code: `course_${courseId}`, ...event } },
    });
    this.reportLimit(resp.rate_limit);
    if (!resp.ok) throw new Error(`Failed creating calendar event (HTTP ${resp.status})`);
    return resp.data as CalendarEvent;
  }

  async executeRawRest(
    profileId: string | null,
    params: { method: string; path: string; query?: [string, string][]; body?: unknown; paginate?: boolean }
  ): Promise<RawApiResponse> {
    if (!profileId) {
      const data = this.simulateDemoApi(params.path);
      const limit: CanvasRateLimit = { remaining: 699.2, request_cost: 0.12, elapsed_ms: 11, pages_fetched: 1 };
      this.reportLimit(limit);
      return {
        status: 200,
        ok: true,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "x-rate-limit-remaining": "699.2",
          "x-request-cost": "0.12",
          "x-omarchy-canvas-mode": "demo-sandbox",
        },
        data,
        rate_limit: limit,
        next_url: null,
      };
    }
    const resp = await canvasRequestNative({
      profileId,
      method: params.method,
      path: params.path,
      query: params.query,
      body: params.body,
      paginate: params.paginate,
    });
    this.reportLimit(resp.rate_limit);
    return resp;
  }

  async executeGraphql(profileId: string | null, query: string, variables?: unknown): Promise<RawApiResponse> {
    if (!profileId) {
      const limit: CanvasRateLimit = { remaining: 698.9, request_cost: 0.3, elapsed_ms: 16, pages_fetched: 1 };
      this.reportLimit(limit);
      return {
        status: 200,
        ok: true,
        headers: { "content-type": "application/json", "x-omarchy-canvas-mode": "demo-sandbox" },
        data: {
          data: {
            course: {
              name: this.demoState.courses[0].name,
              courseCode: this.demoState.courses[0].course_code,
              modulesCount: this.demoState.workspaces[101].modules.length,
              assignments: this.demoState.workspaces[101].assignments.map((a) => ({
                _id: String(a.id),
                name: a.name,
                dueAt: a.due_at,
                pointsPossible: a.points_possible,
                needsGradingCount: a.needs_grading_count,
              })),
            },
          },
          _note: "Simulated GraphQL response in Demo Mode. Connect a Canvas PAT profile to query live /api/graphql.",
        },
        rate_limit: limit,
        next_url: null,
      };
    }
    const resp = await canvasGraphqlNative({ profileId, query, variables });
    this.reportLimit(resp.rate_limit);
    return resp;
  }

  private simulateDemoApi(path: string): unknown {
    const ws = this.demoState.workspaces[101];
    if (path.includes("/modules")) return ws.modules;
    if (path.includes("/assignments")) return ws.assignments;
    if (path.includes("/submissions")) return ws.submissions.slice(0, 12);
    if (path.includes("/enrollments")) return ws.enrollments;
    if (path.includes("/sections")) return ws.sections;
    if (path.includes("/rubrics")) return ws.rubrics;
    if (path.includes("/quizzes")) return ws.quizzes;
    if (path.includes("/pages")) return ws.pages;
    if (path.includes("/files")) return ws.files;
    if (path.includes("/discussion_topics")) return ws.discussions;
    if (path.includes("/conversations")) return this.demoState.conversations;
    if (path.includes("/analytics")) return ws.analytics;
    if (path.includes("/external_tools")) return ws.externalTools;
    if (path.includes("/users/self")) {
      return { id: 99, name: "Prof. Chris Birdsall", primary_email: "cbirdsall@university.edu", title: "Demo Instructor Profile" };
    }
    if (path.includes("/courses/101")) return ws.course;
    return this.demoState.courses;
  }

  private recomputeCourseMetrics(courseId: number) {
    const ws = this.demoState.workspaces[courseId];
    if (!ws) return;
    let totalUngraded = 0;
    for (const a of ws.assignments) {
      const count = ws.submissions.filter(
        (s) => s.assignment_id === a.id && s.workflow_state === "submitted" && s.score === null && !s.excused
      ).length;
      a.needs_grading_count = count;
      totalUngraded += count;
    }
    ws.course.needs_grading_count = totalUngraded;
    const summary = this.demoState.courses.find((c) => c.id === courseId);
    if (summary) summary.needs_grading_count = totalUngraded;
  }
}
