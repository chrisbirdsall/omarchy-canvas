export interface OmarchyTheme {
  name: string;
  source: "omarchy" | "builtin" | string;
  is_light: boolean;
  background: string;
  foreground: string;
  accent: string;
  cursor: string;
  selection_background: string;
  selection_foreground: string;
  color0: string;
  color1: string;
  color2: string;
  color3: string;
  color4: string;
  color5: string;
  color6: string;
  color7: string;
  color8: string;
  color9: string;
  color10: string;
  color11: string;
  color12: string;
  color13: string;
  color14: string;
  color15: string;
}

export interface CanvasProfileView {
  id: string;
  name: string;
  base_url: string;
  token_preview: string;
  instructor_name?: string | null;
  instructor_email?: string | null;
  created_at: string;
  last_verified_at?: string | null;
}

export interface CanvasRateLimit {
  remaining: number | null;
  request_cost: number | null;
  elapsed_ms: number;
  pages_fetched: number;
}

export interface RawApiResponse {
  status: number;
  ok: boolean;
  headers: Record<string, string>;
  data: unknown;
  rate_limit: CanvasRateLimit;
  next_url: string | null;
}

export interface Course {
  id: number;
  name: string;
  course_code: string;
  workflow_state: "unpublished" | "available" | "completed" | "deleted";
  start_at?: string | null;
  end_at?: string | null;
  total_students?: number;
  term?: { id: number; name: string };
  syllabus_body?: string;
  default_view?: "feed" | "wiki" | "modules" | "syllabus" | "assignments";
  grading_standard_id?: number | null;
  blueprint?: boolean;
  needs_grading_count?: number;
  sections?: Section[];
  is_public?: boolean;
  time_zone?: string;
  license?: string;
}

export interface Section {
  id: number;
  course_id: number;
  name: string;
  sis_section_id?: string | null;
  start_at?: string | null;
  end_at?: string | null;
  total_students?: number;
}

export interface ModuleItem {
  id: number;
  module_id: number;
  position: number;
  title: string;
  type: "Assignment" | "Page" | "Discussion" | "Quiz" | "File" | "ExternalUrl" | "SubHeader";
  content_id?: number;
  page_url?: string;
  external_url?: string;
  published: boolean;
  indent?: number;
  completion_requirement?: {
    type: "must_view" | "must_submit" | "must_contribute" | "min_score";
    min_score?: number;
  };
}

export interface CourseModule {
  id: number;
  name: string;
  position: number;
  unlock_at?: string | null;
  require_sequential_progress: boolean;
  published: boolean;
  items_count: number;
  items: ModuleItem[];
  prerequisite_module_ids?: number[];
}

export interface AssignmentGroup {
  id: number;
  name: string;
  position: number;
  group_weight: number;
  rules?: {
    drop_lowest?: number;
    drop_highest?: number;
  };
}

export interface RubricRating {
  id: string;
  description: string;
  long_description?: string;
  points: number;
}

export interface RubricCriterion {
  id: string;
  description: string;
  long_description?: string;
  points: number;
  ratings: RubricRating[];
}

export interface Rubric {
  id: number;
  title: string;
  points_possible: number;
  free_form_criterion_comments?: boolean;
  criteria: RubricCriterion[];
}

export interface AssignmentOverride {
  id: number;
  assignment_id: number;
  title: string;
  course_section_id?: number;
  student_ids?: number[];
  due_at?: string | null;
  unlock_at?: string | null;
  lock_at?: string | null;
}

export interface Assignment {
  id: number;
  course_id: number;
  name: string;
  description: string;
  due_at?: string | null;
  unlock_at?: string | null;
  lock_at?: string | null;
  points_possible: number;
  grading_type: "points" | "percent" | "letter_grade" | "pass_fail" | "gpa_scale" | "not_graded";
  assignment_group_id: number;
  published: boolean;
  submission_types: string[];
  needs_grading_count?: number;
  post_manually?: boolean;
  muted?: boolean;
  rubric_id?: number;
  rubric?: RubricCriterion[];
  overrides?: AssignmentOverride[];
  html_url?: string;
}

export interface SubmissionComment {
  id: number;
  author_id: number;
  author_name: string;
  comment: string;
  created_at: string;
}

export interface SubmissionAttachment {
  id: number;
  display_name: string;
  filename: string;
  content_type: string;
  size: number;
  url: string;
  preview_text?: string;
}

export interface RubricCriterionScore {
  points: number;
  rating_id?: string;
  comments?: string;
}

export interface Submission {
  id: number;
  assignment_id: number;
  user_id: number;
  score: number | null;
  grade: string | null;
  submitted_at?: string | null;
  graded_at?: string | null;
  workflow_state: "submitted" | "unsubmitted" | "graded" | "pending_review";
  late: boolean;
  missing: boolean;
  excused: boolean;
  late_policy_status?: "late" | "missing" | "extended" | "none" | null;
  seconds_late?: number;
  attempt?: number;
  submission_type?: string | null;
  body?: string | null;
  url?: string | null;
  attachments?: SubmissionAttachment[];
  submission_comments?: SubmissionComment[];
  rubric_assessment?: Record<string, RubricCriterionScore>;
  posted_at?: string | null;
}

export interface StudentUser {
  id: number;
  name: string;
  sortable_name: string;
  short_name: string;
  email: string;
  sis_user_id?: string;
  login_id?: string;
  avatar_color?: string;
}

export interface Enrollment {
  id: number;
  course_id: number;
  course_section_id: number;
  user_id: number;
  type: "StudentEnrollment" | "TeacherEnrollment" | "TaEnrollment" | "ObserverEnrollment" | "DesignerEnrollment";
  enrollment_state: "active" | "invited" | "completed" | "inactive";
  last_activity_at?: string | null;
  total_activity_time?: number;
  grades?: {
    current_score?: number | null;
    final_score?: number | null;
    current_grade?: string | null;
    final_grade?: string | null;
  };
  user: StudentUser;
}

export interface CourseGroup {
  id: number;
  name: string;
  group_category_id: number;
  category_name: string;
  members_count: number;
  max_membership?: number | null;
  member_ids: number[];
}

export interface DiscussionEntry {
  id: number;
  user_id: number;
  user_name: string;
  message: string;
  created_at: string;
}

export interface DiscussionTopic {
  id: number;
  title: string;
  message: string;
  posted_at: string;
  delayed_post_at?: string | null;
  lock_at?: string | null;
  published: boolean;
  pinned: boolean;
  locked: boolean;
  is_announcement: boolean;
  author_name: string;
  discussion_subentry_count: number;
  unread_count: number;
  assignment_id?: number | null;
  entries?: DiscussionEntry[];
}

export interface WikiPage {
  page_id: number;
  url: string;
  title: string;
  body: string;
  published: boolean;
  front_page: boolean;
  editing_roles: "teachers" | "students" | "members" | "public";
  updated_at: string;
}

export interface CourseFile {
  id: number;
  display_name: string;
  filename: string;
  folder_path: string;
  content_type: string;
  size: number;
  locked: boolean;
  hidden: boolean;
  updated_at: string;
  url?: string;
}

export interface QuizQuestion {
  id: number;
  question_name: string;
  question_type: "multiple_choice_question" | "true_false_question" | "short_answer_question" | "essay_question" | "numerical_question";
  points_possible: number;
  question_text: string;
  answers?: { id: number; text: string; weight: number }[];
}

export interface Quiz {
  id: number;
  title: string;
  description: string;
  quiz_type: "practice_quiz" | "assignment" | "graded_survey" | "survey";
  time_limit?: number | null;
  allowed_attempts: number;
  points_possible: number;
  question_count: number;
  due_at?: string | null;
  unlock_at?: string | null;
  lock_at?: string | null;
  published: boolean;
  shuffle_answers: boolean;
  show_correct_answers: boolean;
  access_code?: string | null;
  questions?: QuizQuestion[];
}

export interface Outcome {
  id: number;
  title: string;
  description: string;
  mastery_points: number;
  points_possible: number;
  calculation_method: "decaying_average" | "n_mastery" | "latest" | "highest";
  aligned_assignments: number;
  mastery_rate_pct: number;
}

export interface ConversationMessage {
  id: number;
  author_id: number;
  author_name: string;
  body: string;
  created_at: string;
}

export interface Conversation {
  id: number;
  subject: string;
  workflow_state: "read" | "unread" | "archived";
  last_message: string;
  last_message_at: string;
  message_count: number;
  context_name: string;
  course_id?: number;
  participants: { id: number; name: string }[];
  messages: ConversationMessage[];
  starred?: boolean;
}

export interface CalendarEvent {
  id: number;
  title: string;
  description: string;
  start_at: string;
  end_at: string;
  location_name?: string;
  context_code: string;
  course_id: number;
  all_day?: boolean;
  type: "event" | "assignment" | "office_hours";
}

export interface StudentAnalyticsSummary {
  user_id: number;
  student_name: string;
  page_views: number;
  participations: number;
  tardiness_breakdown: {
    on_time: number;
    late: number;
    missing: number;
    floating: number;
  };
  current_score: number | null;
  risk_level: "on_track" | "watch" | "at_risk";
}

export interface ExternalTool {
  id: number;
  name: string;
  description: string;
  url: string;
  privacy_level: "anonymous" | "name_only" | "email_only" | "public";
  course_navigation_enabled: boolean;
  version: "LTI 1.3" | "LTI 1.1";
}

export interface ContentMigration {
  id: number;
  migration_type: "course_copy_importer" | "common_cartridge_importer" | "qti_converter";
  workflow_state: "queued" | "running" | "completed" | "failed";
  source_course_name: string;
  created_at: string;
  progress_pct: number;
  date_shift_applied?: boolean;
}

export interface BulkOperationResult {
  succeeded: number;
  failed: number;
  errors: string[];
}

export type AppView =
  | "dashboard"
  | "speedgrader"
  | "gradebook"
  | "architecture"
  | "bulk"
  | "students"
  | "assessments"
  | "explorer";

export interface CourseWorkspaceData {
  course: Course;
  sections: Section[];
  modules: CourseModule[];
  assignmentGroups: AssignmentGroup[];
  assignments: Assignment[];
  submissions: Submission[];
  enrollments: Enrollment[];
  groups: CourseGroup[];
  rubrics: Rubric[];
  discussions: DiscussionTopic[];
  pages: WikiPage[];
  files: CourseFile[];
  quizzes: Quiz[];
  outcomes: Outcome[];
  calendarEvents: CalendarEvent[];
  analytics: StudentAnalyticsSummary[];
  externalTools: ExternalTool[];
  migrations: ContentMigration[];
}
