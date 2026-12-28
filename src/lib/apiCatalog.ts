export interface ApiEndpointDoc {
  id: string;
  group: string;
  method: "GET" | "POST" | "PUT" | "DELETE";
  path: string;
  summary: string;
  defaultQuery?: string;
  defaultBody?: string;
}

export const CANVAS_API_CATALOG: ApiEndpointDoc[] = [
  // Courses
  { id: "courses.list", group: "Courses", method: "GET", path: "/courses", summary: "List active instructor courses", defaultQuery: "enrollment_type=teacher&include[]=term&include[]=total_students&include[]=needs_grading_count" },
  { id: "courses.get", group: "Courses", method: "GET", path: "/courses/:course_id", summary: "Get single course with syllabus & settings", defaultQuery: "include[]=syllabus_body&include[]=term&include[]=sections" },
  { id: "courses.update", group: "Courses", method: "PUT", path: "/courses/:course_id", summary: "Update course settings, syllabus, or publish state", defaultBody: '{\n  "course": {\n    "default_view": "modules",\n    "syllabus_body": "<p>Updated syllabus</p>"\n  }\n}' },
  { id: "courses.settings", group: "Courses", method: "GET", path: "/courses/:course_id/settings", summary: "Get course-level feature & grading settings" },
  { id: "courses.tabs", group: "Courses", method: "GET", path: "/courses/:course_id/tabs", summary: "List course navigation tabs" },
  { id: "courses.reset", group: "Courses", method: "POST", path: "/courses/:course_id/reset_content", summary: "Reset course content (caution)" },

  // Modules
  { id: "modules.list", group: "Modules", method: "GET", path: "/courses/:course_id/modules", summary: "List modules with items", defaultQuery: "include[]=items&include[]=content_details" },
  { id: "modules.create", group: "Modules", method: "POST", path: "/courses/:course_id/modules", summary: "Create a new course module", defaultBody: '{\n  "module": {\n    "name": "Week 9: Distributed Consensus",\n    "position": 4,\n    "published": false\n  }\n}' },
  { id: "modules.update", group: "Modules", method: "PUT", path: "/courses/:course_id/modules/:module_id", summary: "Update module name, unlock date, or publish state", defaultBody: '{\n  "module": {\n    "published": true\n  }\n}' },
  { id: "modules.delete", group: "Modules", method: "DELETE", path: "/courses/:course_id/modules/:module_id", summary: "Delete a module" },
  { id: "modules.items.create", group: "Modules", method: "POST", path: "/courses/:course_id/modules/:module_id/items", summary: "Add item to module", defaultBody: '{\n  "module_item": {\n    "title": "Reading: Raft Paper",\n    "type": "ExternalUrl",\n    "external_url": "https://raft.github.io/raft.pdf"\n  }\n}' },

  // Assignments & Overrides
  { id: "assignments.list", group: "Assignments", method: "GET", path: "/courses/:course_id/assignments", summary: "List all course assignments", defaultQuery: "include[]=overrides&include[]=submission&include[]=rubric_assessment" },
  { id: "assignments.create", group: "Assignments", method: "POST", path: "/courses/:course_id/assignments", summary: "Create an assignment", defaultBody: '{\n  "assignment": {\n    "name": "Lab 4: Raft Log Replication",\n    "points_possible": 100,\n    "submission_types": ["online_upload"],\n    "published": false\n  }\n}' },
  { id: "assignments.update", group: "Assignments", method: "PUT", path: "/courses/:course_id/assignments/:assignment_id", summary: "Update assignment dates, points, or description", defaultBody: '{\n  "assignment": {\n    "due_at": "2026-11-20T23:59:00Z",\n    "published": true\n  }\n}' },
  { id: "assignments.bulk_dates", group: "Assignments", method: "PUT", path: "/courses/:course_id/assignments/bulk_update", summary: "Bulk update assignment dates" },
  { id: "assignments.overrides.list", group: "Assignments", method: "GET", path: "/courses/:course_id/assignments/:assignment_id/overrides", summary: "List section/student due-date overrides" },
  { id: "assignments.overrides.create", group: "Assignments", method: "POST", path: "/courses/:course_id/assignments/:assignment_id/overrides", summary: "Create section or student extension override", defaultBody: '{\n  "assignment_override": {\n    "student_ids": [1010],\n    "title": "48h Extension",\n    "due_at": "2026-10-18T23:59:00Z"\n  }\n}' },
  { id: "groups.list", group: "Assignments", method: "GET", path: "/courses/:course_id/assignment_groups", summary: "List assignment groups & weights", defaultQuery: "include[]=assignments" },

  // Submissions & Gradebook
  { id: "submissions.course", group: "Grading & Submissions", method: "GET", path: "/courses/:course_id/students/submissions", summary: "Fetch course-wide gradebook submissions", defaultQuery: "student_ids[]=all&include[]=submission_comments&include[]=rubric_assessment&include[]=user" },
  { id: "submissions.assignment", group: "Grading & Submissions", method: "GET", path: "/courses/:course_id/assignments/:assignment_id/submissions", summary: "List submissions for one assignment", defaultQuery: "include[]=submission_comments&include[]=rubric_assessment&include[]=user" },
  { id: "submissions.grade", group: "Grading & Submissions", method: "PUT", path: "/courses/:course_id/assignments/:assignment_id/submissions/:user_id", summary: "Grade submission, score rubric, and post comment", defaultBody: '{\n  "submission": {\n    "posted_grade": "96"\n  },\n  "comment": {\n    "text_comment": "Excellent cache-line alignment and clean TSAN run."\n  }\n}' },
  { id: "submissions.bulk_grade", group: "Grading & Submissions", method: "POST", path: "/courses/:course_id/assignments/:assignment_id/submissions/update_grades", summary: "Bulk update grades for an assignment", defaultBody: '{\n  "grade_data": {\n    "1001": { "posted_grade": "98" },\n    "1002": { "posted_grade": "91" }\n  }\n}' },
  { id: "gradebook.history", group: "Grading & Submissions", method: "GET", path: "/courses/:course_id/gradebook_history/feed", summary: "Inspect gradebook audit history" },
  { id: "late_policy.get", group: "Grading & Submissions", method: "GET", path: "/courses/:course_id/late_policy", summary: "Get course late & missing submission policy" },
  { id: "late_policy.patch", group: "Grading & Submissions", method: "PUT", path: "/courses/:course_id/late_policy", summary: "Configure automatic late/missing deductions", defaultBody: '{\n  "late_policy": {\n    "late_submission_deduction_enabled": true,\n    "late_submission_deduction": 10,\n    "late_submission_interval": "day"\n  }\n}' },

  // Enrollments, Roster, Sections & Groups
  { id: "enrollments.list", group: "Roster & Sections", method: "GET", path: "/courses/:course_id/enrollments", summary: "List enrollments with grades & activity", defaultQuery: "type[]=StudentEnrollment&include[]=grades" },
  { id: "enrollments.create", group: "Roster & Sections", method: "POST", path: "/courses/:course_id/enrollments", summary: "Enroll a student, TA, or observer", defaultBody: '{\n  "enrollment": {\n    "user_id": "1015",\n    "type": "TaEnrollment",\n    "enrollment_state": "active"\n  }\n}' },
  { id: "sections.list", group: "Roster & Sections", method: "GET", path: "/courses/:course_id/sections", summary: "List course sections", defaultQuery: "include[]=total_students" },
  { id: "groups.categories", group: "Roster & Sections", method: "GET", path: "/courses/:course_id/group_categories", summary: "List student group sets" },
  { id: "groups.course", group: "Roster & Sections", method: "GET", path: "/courses/:course_id/groups", summary: "List student groups" },

  // Discussions, Announcements & Inbox
  { id: "announcements.list", group: "Communication", method: "GET", path: "/courses/:course_id/discussion_topics", summary: "List course announcements", defaultQuery: "only_announcements=true" },
  { id: "discussions.list", group: "Communication", method: "GET", path: "/courses/:course_id/discussion_topics", summary: "List discussion topics" },
  { id: "discussions.create", group: "Communication", method: "POST", path: "/courses/:course_id/discussion_topics", summary: "Create announcement or discussion", defaultBody: '{\n  "title": "Lab 2 Grading Posted",\n  "message": "<p>Grades and rubric feedback for Lab 2 are now live.</p>",\n  "is_announcement": true,\n  "published": true\n}' },
  { id: "conversations.list", group: "Communication", method: "GET", path: "/conversations", summary: "List Canvas Inbox threads", defaultQuery: "scope=inbox" },
  { id: "conversations.create", group: "Communication", method: "POST", path: "/conversations", summary: "Send Canvas Inbox message", defaultBody: '{\n  "recipients": ["1010"],\n  "subject": "Checking in on CS 340",\n  "body": "Let us meet during Thursday office hours to review Lab 2.",\n  "context_code": "course_101"\n}' },

  // Pages & Files
  { id: "pages.list", group: "Pages & Files", method: "GET", path: "/courses/:course_id/pages", summary: "List course wiki pages" },
  { id: "pages.create", group: "Pages & Files", method: "POST", path: "/courses/:course_id/pages", summary: "Create a course page", defaultBody: '{\n  "wiki_page": {\n    "title": "Debugging with GDB & rr",\n    "body": "<h2>Time-Travel Debugging</h2><p>Use rr record &amp; rr replay.</p>",\n    "published": true\n  }\n}' },
  { id: "files.list", group: "Pages & Files", method: "GET", path: "/courses/:course_id/files", summary: "List course files" },
  { id: "folders.list", group: "Pages & Files", method: "GET", path: "/courses/:course_id/folders", summary: "List course file folders" },

  // Quizzes, Rubrics & Outcomes
  { id: "quizzes.list", group: "Quizzes & Rubrics", method: "GET", path: "/courses/:course_id/quizzes", summary: "List Classic Quizzes" },
  { id: "quizzes.extensions", group: "Quizzes & Rubrics", method: "POST", path: "/courses/:course_id/quizzes/:quiz_id/extensions", summary: "Grant extra time or attempts to a student", defaultBody: '{\n  "quiz_extensions": [\n    { "user_id": 1004, "extra_time": 15, "extra_attempts": 1 }\n  ]\n}' },
  { id: "rubrics.list", group: "Quizzes & Rubrics", method: "GET", path: "/courses/:course_id/rubrics", summary: "List course rubrics" },
  { id: "outcomes.list", group: "Quizzes & Rubrics", method: "GET", path: "/courses/:course_id/outcome_group_links", summary: "List aligned learning outcomes" },

  // Analytics, Calendar, Migrations & LTI
  { id: "analytics.students", group: "Analytics & Migrations", method: "GET", path: "/courses/:course_id/analytics/student_summaries", summary: "Student engagement & tardiness summaries" },
  { id: "analytics.assignments", group: "Analytics & Migrations", method: "GET", path: "/courses/:course_id/analytics/assignments", summary: "Assignment score distributions (min/median/max)" },
  { id: "calendar.list", group: "Analytics & Migrations", method: "GET", path: "/calendar_events", summary: "List course calendar events", defaultQuery: "context_codes[]=course_:course_id" },
  { id: "migrations.list", group: "Analytics & Migrations", method: "GET", path: "/courses/:course_id/content_migrations", summary: "List course copy & cartridge migrations" },
  { id: "migrations.create", group: "Analytics & Migrations", method: "POST", path: "/courses/:course_id/content_migrations", summary: "Start course copy with date shifting", defaultBody: '{\n  "migration_type": "course_copy_importer",\n  "settings": { "source_course_id": 101 },\n  "date_shift_options": {\n    "shift_dates": true,\n    "old_start_date": "2026-09-01",\n    "new_start_date": "2027-01-19"\n  }\n}' },
  { id: "lti.list", group: "Analytics & Migrations", method: "GET", path: "/courses/:course_id/external_tools", summary: "List installed LTI 1.3 / External Tools" },
  { id: "blueprints.get", group: "Analytics & Migrations", method: "GET", path: "/courses/:course_id/blueprint_templates/default", summary: "Inspect Blueprint Course template" },
  { id: "users.self", group: "Account & Profile", method: "GET", path: "/users/self/profile", summary: "Get authenticated instructor profile" },
  { id: "users.todo", group: "Account & Profile", method: "GET", path: "/users/self/todo", summary: "Get instructor grading to-do queue" },
];

export const GRAPHQL_TEMPLATES: { name: string; query: string; variables: string }[] = [
  {
    name: "Course Modules + Assignments Tree",
    query: `query CourseOutline($courseId: ID!) {
  course(id: $courseId) {
    name
    courseCode
    term { name }
    modulesConnection {
      nodes {
        _id
        name
        state
        moduleItems {
          _id
          content {
            ... on Assignment {
              _id
              name
              dueAt
              pointsPossible
            }
            ... on Page {
              title
              url
            }
          }
        }
      }
    }
  }
}`,
    variables: '{\n  "courseId": "101"\n}',
  },
  {
    name: "Ungraded Submissions Queue",
    query: `query UngradedQueue($courseId: ID!) {
  course(id: $courseId) {
    name
    assignmentsConnection {
      nodes {
        _id
        name
        needsGradingCount
        dueAt
        pointsPossible
        postManually
      }
    }
  }
}`,
    variables: '{\n  "courseId": "101"\n}',
  },
  {
    name: "Student Enrollments & Current Scores",
    query: `query RosterGrades($courseId: ID!) {
  course(id: $courseId) {
    enrollmentsConnection(filter: { types: [StudentEnrollment] }) {
      nodes {
        user { _id name email }
        grades { currentScore currentGrade finalScore }
        lastActivityAt
      }
    }
  }
}`,
    variables: '{\n  "courseId": "101"\n}',
  },
];
