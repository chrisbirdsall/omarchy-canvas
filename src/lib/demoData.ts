import type {
  Conversation,
  Course,
  CourseWorkspaceData,
  Rubric,
  StudentUser,
  Submission,
} from "../types/canvas";

const STUDENTS: StudentUser[] = [
  { id: 1001, name: "Maya Patel", sortable_name: "Patel, Maya", short_name: "Maya P.", email: "mpatel@university.edu", sis_user_id: "U2026001", login_id: "mpatel" },
  { id: 1002, name: "Liam O'Connor", sortable_name: "O'Connor, Liam", short_name: "Liam O.", email: "loconnor@university.edu", sis_user_id: "U2026002", login_id: "loconnor" },
  { id: 1003, name: "Sofia Morales", sortable_name: "Morales, Sofia", short_name: "Sofia M.", email: "smorales@university.edu", sis_user_id: "U2026003", login_id: "smorales" },
  { id: 1004, name: "Devon Brooks", sortable_name: "Brooks, Devon", short_name: "Devon B.", email: "dbrooks@university.edu", sis_user_id: "U2026004", login_id: "dbrooks" },
  { id: 1005, name: "Hana Takahashi", sortable_name: "Takahashi, Hana", short_name: "Hana T.", email: "htakahashi@university.edu", sis_user_id: "U2026005", login_id: "htakahashi" },
  { id: 1006, name: "Noah Lindqvist", sortable_name: "Lindqvist, Noah", short_name: "Noah L.", email: "nlindqvist@university.edu", sis_user_id: "U2026006", login_id: "nlindqvist" },
  { id: 1007, name: "Amara Okafor", sortable_name: "Okafor, Amara", short_name: "Amara O.", email: "aokafor@university.edu", sis_user_id: "U2026007", login_id: "aokafor" },
  { id: 1008, name: "Caleb Chen", sortable_name: "Chen, Caleb", short_name: "Caleb C.", email: "cchen@university.edu", sis_user_id: "U2026008", login_id: "cchen" },
  { id: 1009, name: "Elena Volkov", sortable_name: "Volkov, Elena", short_name: "Elena V.", email: "evolkov@university.edu", sis_user_id: "U2026009", login_id: "evolkov" },
  { id: 1010, name: "Marcus Grant", sortable_name: "Grant, Marcus", short_name: "Marcus G.", email: "mgrant@university.edu", sis_user_id: "U2026010", login_id: "mgrant" },
  { id: 1011, name: "Priya Nair", sortable_name: "Nair, Priya", short_name: "Priya N.", email: "pnair@university.edu", sis_user_id: "U2026011", login_id: "pnair" },
  { id: 1012, name: "Owen Alvarez", sortable_name: "Alvarez, Owen", short_name: "Owen A.", email: "oalvarez@university.edu", sis_user_id: "U2026012", login_id: "oalvarez" },
];

const LAB_RUBRIC: Rubric = {
  id: 501,
  title: "Systems Lab Implementation Rubric",
  points_possible: 100,
  free_form_criterion_comments: true,
  criteria: [
    {
      id: "crit_correctness",
      description: "Functional Correctness & Edge Cases",
      long_description: "Passes automated test suite including concurrency stress tests and signal handling.",
      points: 45,
      ratings: [
        { id: "r1", description: "Complete", long_description: "Passes all unit and stress tests with zero race conditions.", points: 45 },
        { id: "r2", description: "Minor Edge Failures", long_description: "Core behavior works; 1-2 boundary tests fail.", points: 36 },
        { id: "r3", description: "Partial", long_description: "Major functionality incomplete or deadlocks under load.", points: 24 },
        { id: "r4", description: "No Submission / Fails Build", points: 0 },
      ],
    },
    {
      id: "crit_memory",
      description: "Memory Safety & Resource Cleanup",
      long_description: "Zero leaks under Valgrind / ASan; all file descriptors and mutexes cleanly released.",
      points: 30,
      ratings: [
        { id: "r5", description: "Leak-Free", long_description: "Clean Valgrind/ASan report with disciplined RAII/free.", points: 30 },
        { id: "r6", description: "Minor Leaks", long_description: "Small cleanup omission on error path.", points: 22 },
        { id: "r7", description: "Unsafe / Major Leaks", long_description: "Use-after-free, buffer overflow, or unclosed FDs.", points: 10 },
        { id: "r8", description: "Not Evaluated", points: 0 },
      ],
    },
    {
      id: "crit_design",
      description: "Code Clarity, Decomposition & Write-up",
      long_description: "Readable architecture, clean error handling, concise benchmark analysis in README.",
      points: 25,
      ratings: [
        { id: "r9", description: "Exemplary", long_description: "Clear abstractions, thorough benchmark plots and analysis.", points: 25 },
        { id: "r10", description: "Solid", long_description: "Readable code with brief write-up.", points: 20 },
        { id: "r11", description: "Needs Work", long_description: "Monolithic functions or missing analysis.", points: 12 },
        { id: "r12", description: "Missing", points: 0 },
      ],
    },
  ],
};

const ESSAY_RUBRIC: Rubric = {
  id: 502,
  title: "Analytical Design Memo Rubric",
  points_possible: 50,
  criteria: [
    {
      id: "crit_thesis",
      description: "Technical Argument & Evidence",
      points: 30,
      ratings: [
        { id: "e1", description: "Compelling", points: 30 },
        { id: "e2", description: "Adequate", points: 23 },
        { id: "e3", description: "Developing", points: 15 },
      ],
    },
    {
      id: "crit_clarity",
      description: "Clarity, Citations & Structure",
      points: 20,
      ratings: [
        { id: "e4", description: "Clear & Concise", points: 20 },
        { id: "e5", description: "Minor Gaps", points: 15 },
        { id: "e6", description: "Disorganized", points: 8 },
      ],
    },
  ],
};

function buildCs340Submissions(): Submission[] {
  const subs: Submission[] = [];
  const sampleCodeSnippets = [
    `// Lock-free MPMC ring buffer with acquire/release ordering\nfn push(&self, value: T) -> Result<(), T> {\n    let mut pos = self.tail.load(Ordering::Relaxed);\n    loop {\n        let slot = &self.slots[pos & self.mask];\n        let seq = slot.seq.load(Ordering::Acquire);\n        let diff = seq as isize - pos as isize;\n        if diff == 0 {\n            if self.tail.compare_exchange_weak(pos, pos + 1, Ordering::Relaxed, Ordering::Relaxed).is_ok() {\n                unsafe { (*slot.data.get()).write(value); }\n                slot.seq.store(pos + 1, Ordering::Release);\n                return Ok(());\n            }\n        } else if diff < 0 {\n            return Err(value);\n        } else {\n            pos = self.tail.load(Ordering::Relaxed);\n        }\n    }\n}`,
    `/* Bounded thread pool work-stealing queue */\nint pool_submit(thread_pool_t *pool, task_fn fn, void *arg) {\n    pthread_mutex_lock(&pool->lock);\n    while (pool->count == pool->capacity && !pool->shutdown) {\n        pthread_cond_wait(&pool->not_full, &pool->lock);\n    }\n    if (pool->shutdown) {\n        pthread_mutex_unlock(&pool->lock);\n        return -1;\n    }\n    pool->queue[pool->tail] = (task_t){ .fn = fn, .arg = arg };\n    pool->tail = (pool->tail + 1) % pool->capacity;\n    pool->count++;\n    pthread_cond_signal(&pool->not_empty);\n    pthread_mutex_unlock(&pool->lock);\n    return 0;\n}`,
    `# Benchmark Summary (16 threads, 4M ops)\n- Coarse mutex queue:    1,840 ms (2.17M ops/s)\n- Sharded lock queue:      512 ms (7.81M ops/s)\n- Vyukov MPMC ringbuf:     238 ms (16.8M ops/s)\n\nValgrind memcheck: 0 bytes in 0 blocks definitely lost.\nHelgrind: 0 data races across 10x stress runs.`,
  ];

  // Assignment 301: Lab 1 (mostly graded)
  STUDENTS.forEach((s, i) => {
    const isMissing = i === 9;
    const isLate = i === 3 || i === 11;
    const score = isMissing ? null : [98, 91, 95, 84, 100, 88, 96, 79, 93, 0, 97, 82][i];
    subs.push({
      id: 9000 + i,
      assignment_id: 301,
      user_id: s.id,
      score,
      grade: score !== null ? String(score) : null,
      submitted_at: isMissing ? null : "2026-09-18T22:14:00Z",
      graded_at: isMissing ? null : "2026-09-21T16:30:00Z",
      workflow_state: isMissing ? "unsubmitted" : "graded",
      late: isLate,
      missing: isMissing,
      excused: false,
      late_policy_status: isMissing ? "missing" : isLate ? "late" : "none",
      attempt: isMissing ? 0 : 1,
      submission_type: isMissing ? null : "online_upload",
      body: isMissing ? null : `<pre><code>${sampleCodeSnippets[i % 3]}</code></pre><p>Submitted full CMake project + Valgrind log.</p>`,
      attachments: isMissing
        ? []
        : [
            {
              id: 7000 + i,
              display_name: `lab1_${s.login_id}.tar.gz`,
              filename: `lab1_${s.login_id}.tar.gz`,
              content_type: "application/gzip",
              size: 48200 + i * 1900,
              url: "#",
              preview_text: sampleCodeSnippets[i % 3],
            },
          ],
      submission_comments: isMissing
        ? []
        : [
            {
              id: 8100 + i,
              author_id: 99,
              author_name: "Prof. Chris Birdsall",
              comment: i % 2 === 0 ? "Clean memory discipline and crisp benchmark table." : "Nice work; watch out for spurious wakeups on the condition variable.",
              created_at: "2026-09-21T16:32:00Z",
            },
          ],
      posted_at: isMissing ? null : "2026-09-22T08:00:00Z",
    });
  });

  // Assignment 302: Lab 2 — Concurrent Ring Buffer (active grading queue! 7 ungraded!)
  STUDENTS.forEach((s, i) => {
    const graded = i < 4;
    const isMissing = i === 9 || i === 11;
    const isLate = i === 3 || i === 7;
    const score = graded ? [96, 89, 94, 78][i] : null;
    subs.push({
      id: 9100 + i,
      assignment_id: 302,
      user_id: s.id,
      score,
      grade: score !== null ? String(score) : null,
      submitted_at: isMissing ? null : `2026-10-0${(i % 8) + 1}T23:${10 + i}:00Z`,
      graded_at: graded ? "2026-10-05T14:20:00Z" : null,
      workflow_state: isMissing ? "unsubmitted" : graded ? "graded" : "submitted",
      late: isLate,
      missing: isMissing,
      excused: false,
      late_policy_status: isMissing ? "missing" : isLate ? "late" : "none",
      attempt: isMissing ? 0 : 1,
      submission_type: isMissing ? null : "online_text_entry",
      body: isMissing
        ? null
        : `<p><strong>Implementation Notes (${s.name}):</strong> Implemented bounded MPMC queue with cache-line padding (64B) to prevent false sharing between head and tail indices.</p><pre><code>${sampleCodeSnippets[i % 3]}</code></pre><p>All 24 unit tests and 8-thread stress harness pass under TSAN.</p>`,
      attachments: isMissing
        ? []
        : [
            {
              id: 7100 + i,
              display_name: `ringbuf_${s.login_id}.rs`,
              filename: `ringbuf_${s.login_id}.rs`,
              content_type: "text/plain",
              size: 14200 + i * 740,
              url: "#",
              preview_text: sampleCodeSnippets[i % 3],
            },
          ],
      submission_comments:
        i === 5
          ? [
              {
                id: 8205,
                author_id: s.id,
                author_name: s.name,
                comment: "I padded the atomics with #[repr(align(64))] and throughput jumped 2.4x!",
                created_at: "2026-10-04T23:12:00Z",
              },
            ]
          : [],
      rubric_assessment: graded
        ? {
            crit_correctness: { points: i === 3 ? 36 : 45, rating_id: i === 3 ? "r2" : "r1" },
            crit_memory: { points: i === 1 ? 22 : 30, rating_id: i === 1 ? "r6" : "r5" },
            crit_design: { points: i === 3 ? 20 : 25, rating_id: i === 3 ? "r10" : "r9" },
          }
        : undefined,
      posted_at: graded ? "2026-10-05T14:25:00Z" : null,
    });
  });

  // Assignment 303: Architecture Memo (4 ungraded)
  STUDENTS.forEach((s, i) => {
    const graded = i < 7;
    const excused = i === 10;
    const score = graded ? [48, 44, 49, 41, 50, 46, 47][i] : null;
    subs.push({
      id: 9200 + i,
      assignment_id: 303,
      user_id: s.id,
      score,
      grade: excused ? "EX" : score !== null ? String(score) : null,
      submitted_at: excused ? null : "2026-10-14T21:00:00Z",
      graded_at: graded ? "2026-10-16T11:15:00Z" : null,
      workflow_state: excused ? "unsubmitted" : graded ? "graded" : "submitted",
      late: i === 8,
      missing: false,
      excused,
      late_policy_status: i === 8 ? "late" : "none",
      attempt: excused ? 0 : 1,
      submission_type: excused ? null : "online_text_entry",
      body: excused
        ? null
        : `<h3>io_uring vs epoll in High-Fanout RPC Gateways</h3><p>Comparing syscall batching overhead under 50k concurrent connections shows io_uring reduces context switches by 61% when submission queue polling is enabled, though kernel memory pinning requires careful cgroup bounds.</p><p>Recommendation: adopt io_uring for storage-bound workers while retaining epoll fallback on older LTS kernels.</p>`,
      attachments: [],
      submission_comments: [],
      posted_at: graded ? "2026-10-16T12:00:00Z" : null,
    });
  });

  // Assignment 304: Midterm Practical (graded)
  STUDENTS.forEach((s, i) => {
    const score = [94, 83, 91, 74, 98, 86, 92, 68, 89, 61, 95, 77][i];
    subs.push({
      id: 9300 + i,
      assignment_id: 304,
      user_id: s.id,
      score,
      grade: String(score),
      submitted_at: "2026-10-25T17:00:00Z",
      graded_at: "2026-10-27T19:00:00Z",
      workflow_state: "graded",
      late: false,
      missing: false,
      excused: false,
      attempt: 1,
      submission_type: "online_quiz",
      body: `<p>Timed practical exam completed in 74 minutes.</p>`,
      attachments: [],
      submission_comments: [],
      posted_at: "2026-10-28T08:00:00Z",
    });
  });

  return subs;
}

export function createInitialDemoState(): {
  courses: Course[];
  workspaces: Record<number, CourseWorkspaceData>;
  conversations: Conversation[];
} {
  const courses: Course[] = [
    {
      id: 101,
      name: "CS 340: Systems Programming & Concurrency",
      course_code: "CS-340",
      workflow_state: "available",
      start_at: "2026-09-01T08:00:00Z",
      end_at: "2026-12-18T23:59:00Z",
      total_students: 12,
      term: { id: 1, name: "Fall 2026" },
      default_view: "modules",
      needs_grading_count: 10,
      time_zone: "America/Los_Angeles",
      license: "private",
      syllabus_body:
        "<h2>CS 340 — Systems Programming & Concurrency</h2><p>Hands-on exploration of POSIX processes, virtual memory, lock-free concurrency, and modern async Linux I/O (<code>epoll</code> &amp; <code>io_uring</code>).</p><h3>Grading Breakdown</h3><ul><li>Systems Labs (45%) — Drop lowest 0</li><li>Architecture Design Memos (15%)</li><li>Midterm &amp; Final Practicals (30%)</li><li>Participation &amp; Code Reviews (10%)</li></ul>",
    },
    {
      id: 102,
      name: "DATA 210: Applied Statistical Modeling",
      course_code: "DATA-210",
      workflow_state: "available",
      start_at: "2026-09-01T08:00:00Z",
      end_at: "2026-12-18T23:59:00Z",
      total_students: 12,
      term: { id: 1, name: "Fall 2026" },
      default_view: "modules",
      needs_grading_count: 4,
      time_zone: "America/Los_Angeles",
      syllabus_body:
        "<h2>DATA 210 — Applied Statistical Modeling</h2><p>Generalized linear models, hierarchical Bayesian inference, and causal identification using R and Python.</p>",
    },
    {
      id: 103,
      name: "HIST 115: History of Computing & Science",
      course_code: "HIST-115",
      workflow_state: "unpublished",
      start_at: "2027-01-19T08:00:00Z",
      end_at: "2027-05-14T23:59:00Z",
      total_students: 0,
      term: { id: 2, name: "Spring 2027" },
      default_view: "syllabus",
      needs_grading_count: 0,
      blueprint: true,
      time_zone: "America/Los_Angeles",
      syllabus_body:
        "<h2>HIST 115 — History of Computing & Science</h2><p>Draft syllabus preparing for Spring 2027 semester rollout. Use Bulk Power Tools to shift all due dates forward for Spring.</p>",
    },
  ];

  const cs340Subs = buildCs340Submissions();

  const cs340: CourseWorkspaceData = {
    course: courses[0],
    sections: [
      { id: 1011, course_id: 101, name: "Section 01 — MWF 10:00 AM", sis_section_id: "CS340-01-F26", total_students: 7 },
      { id: 1012, course_id: 101, name: "Section 02 — TTh 2:00 PM", sis_section_id: "CS340-02-F26", total_students: 5 },
    ],
    modules: [
      {
        id: 201,
        name: "Week 1–2: Linux Process Model & Memory Layout",
        position: 1,
        require_sequential_progress: false,
        published: true,
        items_count: 4,
        items: [
          { id: 2001, module_id: 201, position: 1, title: "Course Syllabus & Lab Environment Setup", type: "Page", page_url: "environment-setup", published: true },
          { id: 2002, module_id: 201, position: 2, title: "Lecture 01 Slides: ELF, Virtual Memory & fork/exec", type: "File", content_id: 601, published: true },
          { id: 2003, module_id: 201, position: 3, title: "Lab 1: Custom Shell & Job Control", type: "Assignment", content_id: 301, published: true, completion_requirement: { type: "must_submit" } },
          { id: 2004, module_id: 201, position: 4, title: "Week 1 Q&A: Signals & Zombie Processes", type: "Discussion", content_id: 702, published: true },
        ],
      },
      {
        id: 202,
        name: "Week 3–5: Threads, Atomics & Lock-Free Structures",
        position: 2,
        require_sequential_progress: true,
        published: true,
        prerequisite_module_ids: [201],
        items_count: 4,
        items: [
          { id: 2005, module_id: 202, position: 1, title: "Reading Guide: C++ / Rust Memory Ordering", type: "Page", page_url: "memory-ordering-guide", published: true },
          { id: 2006, module_id: 202, position: 2, title: "Lab 2: Lock-Free MPMC Ring Buffer", type: "Assignment", content_id: 302, published: true, completion_requirement: { type: "must_submit" } },
          { id: 2007, module_id: 202, position: 3, title: "Checkpoint Quiz: Memory Barriers & CAS", type: "Quiz", content_id: 801, published: true, completion_requirement: { type: "min_score", min_score: 16 } },
          { id: 2008, module_id: 202, position: 4, title: "Design Memo: io_uring vs epoll", type: "Assignment", content_id: 303, published: true },
        ],
      },
      {
        id: 203,
        name: "Week 6–8: Async I/O, Profiling & Midterm",
        position: 3,
        unlock_at: "2026-10-19T08:00:00Z",
        require_sequential_progress: false,
        published: true,
        items_count: 2,
        items: [
          { id: 2009, module_id: 203, position: 1, title: "Midterm Practical Exam", type: "Assignment", content_id: 304, published: true },
          { id: 2010, module_id: 203, position: 2, title: "Lab 3: Async HTTP/1.1 Server (Draft)", type: "Assignment", content_id: 305, published: false },
        ],
      },
    ],
    assignmentGroups: [
      { id: 401, name: "Systems Labs", position: 1, group_weight: 45, rules: { drop_lowest: 0 } },
      { id: 402, name: "Design Memos", position: 2, group_weight: 15, rules: { drop_lowest: 1 } },
      { id: 403, name: "Exams & Practicals", position: 3, group_weight: 30 },
      { id: 404, name: "Quizzes & Participation", position: 4, group_weight: 10 },
    ],
    assignments: [
      {
        id: 301,
        course_id: 101,
        name: "Lab 1: Custom Shell & Job Control",
        description: "<p>Build a POSIX-compliant interactive shell supporting pipes, redirection, and foreground/background job control.</p>",
        due_at: "2026-09-18T23:59:00Z",
        unlock_at: "2026-09-04T08:00:00Z",
        lock_at: "2026-09-25T23:59:00Z",
        points_possible: 100,
        grading_type: "points",
        assignment_group_id: 401,
        published: true,
        submission_types: ["online_upload"],
        needs_grading_count: 0,
        post_manually: false,
        rubric_id: 501,
        rubric: LAB_RUBRIC.criteria,
        overrides: [
          {
            id: 4101,
            assignment_id: 301,
            title: "Section 02 — TTh 2:00 PM",
            course_section_id: 1012,
            due_at: "2026-09-20T23:59:00Z",
          },
        ],
      },
      {
        id: 302,
        course_id: 101,
        name: "Lab 2: Lock-Free MPMC Ring Buffer",
        description: "<p>Implement a bounded multi-producer, multi-consumer lock-free ring buffer with acquire/release semantics and benchmark against a coarse mutex queue.</p>",
        due_at: "2026-10-09T23:59:00Z",
        unlock_at: "2026-09-21T08:00:00Z",
        lock_at: "2026-10-16T23:59:00Z",
        points_possible: 100,
        grading_type: "points",
        assignment_group_id: 401,
        published: true,
        submission_types: ["online_text_entry", "online_upload"],
        needs_grading_count: 6,
        post_manually: true,
        rubric_id: 501,
        rubric: LAB_RUBRIC.criteria,
        overrides: [],
      },
      {
        id: 303,
        course_id: 101,
        name: "Design Memo: io_uring vs epoll",
        description: "<p>Write a 2-page technical architecture memo evaluating <code>io_uring</code> vs <code>epoll</code> for a high-throughput RPC proxy.</p>",
        due_at: "2026-10-16T23:59:00Z",
        unlock_at: "2026-10-02T08:00:00Z",
        lock_at: "2026-10-23T23:59:00Z",
        points_possible: 50,
        grading_type: "points",
        assignment_group_id: 402,
        published: true,
        submission_types: ["online_text_entry"],
        needs_grading_count: 4,
        post_manually: false,
        rubric_id: 502,
        rubric: ESSAY_RUBRIC.criteria,
        overrides: [],
      },
      {
        id: 304,
        course_id: 101,
        name: "Midterm Practical Exam",
        description: "<p>90-minute live debugging and concurrency profiling exam.</p>",
        due_at: "2026-10-25T18:00:00Z",
        unlock_at: "2026-10-25T15:00:00Z",
        lock_at: "2026-10-25T18:30:00Z",
        points_possible: 100,
        grading_type: "points",
        assignment_group_id: 403,
        published: true,
        submission_types: ["online_quiz"],
        needs_grading_count: 0,
        post_manually: false,
        overrides: [],
      },
      {
        id: 305,
        course_id: 101,
        name: "Lab 3: Async HTTP/1.1 Server",
        description: "<p>Build a non-blocking HTTP/1.1 server capable of 10k concurrent keep-alive connections.</p>",
        due_at: "2026-11-13T23:59:00Z",
        unlock_at: "2026-10-30T08:00:00Z",
        lock_at: "2026-11-20T23:59:00Z",
        points_possible: 100,
        grading_type: "points",
        assignment_group_id: 401,
        published: false,
        submission_types: ["online_upload"],
        needs_grading_count: 0,
        post_manually: true,
        rubric_id: 501,
        rubric: LAB_RUBRIC.criteria,
        overrides: [],
      },
    ],
    submissions: cs340Subs,
    enrollments: STUDENTS.map((u, idx) => {
      const avg = [95.4, 86.2, 93.8, 77.5, 98.1, 87.0, 94.2, 73.5, 90.6, 54.2, 96.0, 79.1][idx];
      const letter = avg >= 93 ? "A" : avg >= 90 ? "A-" : avg >= 87 ? "B+" : avg >= 83 ? "B" : avg >= 77 ? "C+" : avg >= 70 ? "C" : "F";
      return {
        id: 5000 + idx,
        course_id: 101,
        course_section_id: idx < 7 ? 1011 : 1012,
        user_id: u.id,
        type: "StudentEnrollment",
        enrollment_state: "active",
        last_activity_at: idx === 9 ? "2026-10-02T14:11:00Z" : `2026-10-2${(idx % 7) + 1}T18:45:00Z`,
        total_activity_time: 18400 + (12 - idx) * 2900,
        grades: {
          current_score: avg,
          final_score: avg,
          current_grade: letter,
          final_grade: letter,
        },
        user: u,
      };
    }),
    groups: [
      { id: 6101, name: "Lab Pair Alpha", group_category_id: 601, category_name: "Lab Pairs", members_count: 2, max_membership: 2, member_ids: [1001, 1002] },
      { id: 6102, name: "Lab Pair Beta", group_category_id: 601, category_name: "Lab Pairs", members_count: 2, max_membership: 2, member_ids: [1003, 1004] },
      { id: 6103, name: "Lab Pair Gamma", group_category_id: 601, category_name: "Lab Pairs", members_count: 2, max_membership: 2, member_ids: [1005, 1006] },
      { id: 6104, name: "Lab Pair Delta", group_category_id: 601, category_name: "Lab Pairs", members_count: 2, max_membership: 2, member_ids: [1007, 1008] },
    ],
    rubrics: [LAB_RUBRIC, ESSAY_RUBRIC],
    discussions: [
      {
        id: 701,
        title: "Midterm Review Session & Extended Office Hours",
        message: "<p>We will hold an extra debugging &amp; Valgrind clinic this Thursday at 4:00 PM in Gates 204 and over Zoom. Bring your Lab 2 benchmarks!</p>",
        posted_at: "2026-10-20T15:00:00Z",
        published: true,
        pinned: true,
        locked: false,
        is_announcement: true,
        author_name: "Prof. Chris Birdsall",
        discussion_subentry_count: 3,
        unread_count: 1,
        entries: [
          { id: 7501, user_id: 1001, user_name: "Maya Patel", message: "Will the review session recording be posted in Files?", created_at: "2026-10-20T16:10:00Z" },
          { id: 7502, user_id: 99, user_name: "Prof. Chris Birdsall", message: "Yes! I'll upload both the recording and annotated flamegraphs right after.", created_at: "2026-10-20T16:22:00Z" },
        ],
      },
      {
        id: 702,
        title: "Week 1 Q&A: Signals, SA_RESTART & Zombie Processes",
        message: "<p>Post questions here about reaping background child processes with <code>waitpid(-1, &amp;status, WNOHANG)</code> inside <code>SIGCHLD</code> handlers.</p>",
        posted_at: "2026-09-09T11:30:00Z",
        published: true,
        pinned: false,
        locked: false,
        is_announcement: false,
        author_name: "Prof. Chris Birdsall",
        discussion_subentry_count: 5,
        unread_count: 2,
        entries: [
          { id: 7503, user_id: 1002, user_name: "Liam O'Connor", message: "Is printf() safe inside SIGCHLD? My shell intermittently hangs when printing job status.", created_at: "2026-09-10T09:15:00Z" },
          { id: 7504, user_id: 1005, user_name: "Hana Takahashi", message: "printf isn't async-signal-safe because it acquires stdio locks! Use write(2) or a self-pipe to notify the main loop.", created_at: "2026-09-10T09:42:00Z" },
        ],
      },
      {
        id: 703,
        title: "Lab 2 Stress-Test Benchmark Leaderboard",
        message: "<p>Share your single-machine throughput numbers and memory ordering findings (no solution code!).</p>",
        posted_at: "2026-10-03T14:00:00Z",
        published: true,
        pinned: true,
        locked: false,
        is_announcement: false,
        author_name: "Prof. Chris Birdsall",
        discussion_subentry_count: 4,
        unread_count: 0,
        entries: [],
      },
    ],
    pages: [
      {
        page_id: 8101,
        url: "environment-setup",
        title: "Course Syllabus & Lab Environment Setup",
        body: "<h2>Linux Toolchain Setup</h2><p>Install <code>clang</code>, <code>cmake</code>, <code>valgrind</code>, and <code>perf</code>. On Arch/Omarchy:</p><pre>sudo pacman -S clang cmake valgrind perf</pre><p>Verify your environment with <code>make check-env</code>.</p>",
        published: true,
        front_page: true,
        editing_roles: "teachers",
        updated_at: "2026-09-02T17:10:00Z",
      },
      {
        page_id: 8102,
        url: "memory-ordering-guide",
        title: "Reading Guide: C++ / Rust Memory Ordering",
        body: "<h2>Acquire-Release Mental Model</h2><p>Think of a <code>Release</code> store as publishing all prior writes to any thread that performs a matching <code>Acquire</code> load of that same atomic location.</p>",
        published: true,
        front_page: false,
        editing_roles: "teachers",
        updated_at: "2026-09-22T12:05:00Z",
      },
      {
        page_id: 8103,
        url: "final-project-ideas",
        title: "Final Project Proposals (Draft)",
        body: "<h2>Capstone Ideas</h2><ul><li>Mini Redis clone over io_uring</li><li>User-space FUSE filesystem backed by SQLite</li><li>eBPF syscall latency profiler</li></ul>",
        published: false,
        front_page: false,
        editing_roles: "teachers",
        updated_at: "2026-10-21T09:30:00Z",
      },
    ],
    files: [
      { id: 601, display_name: "Lecture01_VirtualMemory.pdf", filename: "Lecture01_VirtualMemory.pdf", folder_path: "/Lectures", content_type: "application/pdf", size: 2450120, locked: false, hidden: false, updated_at: "2026-09-03T10:00:00Z" },
      { id: 602, display_name: "Lecture04_Atomics_CacheCoherence.pdf", filename: "Lecture04_Atomics_CacheCoherence.pdf", folder_path: "/Lectures", content_type: "application/pdf", size: 3180400, locked: false, hidden: false, updated_at: "2026-09-24T10:00:00Z" },
      { id: 603, display_name: "lab2_starter_harness.tar.gz", filename: "lab2_starter_harness.tar.gz", folder_path: "/Starter Code", content_type: "application/gzip", size: 184320, locked: false, hidden: false, updated_at: "2026-09-21T08:00:00Z" },
      { id: 604, display_name: "Midterm_Solutions_Key.pdf", filename: "Midterm_Solutions_Key.pdf", folder_path: "/Exams", content_type: "application/pdf", size: 940100, locked: true, hidden: true, updated_at: "2026-10-26T20:15:00Z" },
    ],
    quizzes: [
      {
        id: 801,
        title: "Checkpoint Quiz: Memory Barriers & CAS",
        description: "Covers compare-and-swap loops, ABA problem, and acquire/release pairing.",
        quiz_type: "assignment",
        time_limit: 25,
        allowed_attempts: 2,
        points_possible: 20,
        question_count: 3,
        due_at: "2026-10-12T23:59:00Z",
        published: true,
        shuffle_answers: true,
        show_correct_answers: true,
        questions: [
          {
            id: 8901,
            question_name: "ABA Problem Mitigation",
            question_type: "multiple_choice_question",
            points_possible: 8,
            question_text: "Which technique directly prevents the ABA problem in a lock-free Treiber stack?",
            answers: [
              { id: 1, text: "Tagged pointers with a monotonic generation counter (double-width CAS)", weight: 100 },
              { id: 2, text: "Replacing compare_exchange_strong with compare_exchange_weak", weight: 0 },
              { id: 3, text: "Using Ordering::Relaxed on the head pointer", weight: 0 },
            ],
          },
          {
            id: 8902,
            question_name: "False Sharing",
            question_type: "true_false_question",
            points_possible: 6,
            question_text: "Two threads modifying distinct atomic variables on the same 64-byte cache line still incur cache-coherence invalidation traffic.",
            answers: [
              { id: 4, text: "True", weight: 100 },
              { id: 5, text: "False", weight: 0 },
            ],
          },
          {
            id: 8903,
            question_name: "Acquire/Release Pairing",
            question_type: "short_answer_question",
            points_possible: 6,
            question_text: "Explain why a Release store alone does not guarantee visibility without a matching Acquire load.",
          },
        ],
      },
      {
        id: 802,
        title: "Pre-Lecture Check: epoll Edge-Triggered Mode",
        description: "Quick readiness check before Week 7 lecture.",
        quiz_type: "practice_quiz",
        time_limit: 15,
        allowed_attempts: 3,
        points_possible: 10,
        question_count: 5,
        due_at: "2026-11-02T23:59:00Z",
        published: false,
        shuffle_answers: true,
        show_correct_answers: true,
        questions: [],
      },
    ],
    outcomes: [
      { id: 901, title: "CS-LO1: Safe Concurrent Systems Design", description: "Design deadlock-free, race-free multi-threaded C/Rust programs.", mastery_points: 3, points_possible: 4, calculation_method: "decaying_average", aligned_assignments: 3, mastery_rate_pct: 84 },
      { id: 902, title: "CS-LO2: Memory & Resource Diagnostics", description: "Use Valgrind, ASan, TSan, and perf to isolate leaks and bottlenecks.", mastery_points: 3, points_possible: 4, calculation_method: "n_mastery", aligned_assignments: 4, mastery_rate_pct: 91 },
      { id: 903, title: "CS-LO3: Technical Systems Writing", description: "Articulate architectural trade-offs with quantitative benchmarks.", mastery_points: 3, points_possible: 4, calculation_method: "latest", aligned_assignments: 2, mastery_rate_pct: 78 },
    ],
    calendarEvents: [
      { id: 9501, title: "CS 340 Office Hours (Prof. Birdsall)", description: "Bring profiling questions or Lab 2 designs.", start_at: "2026-10-29T21:00:00Z", end_at: "2026-10-29T23:00:00Z", location_name: "Gates Hall 204 / Zoom", context_code: "course_101", course_id: 101, type: "office_hours" },
      { id: 9502, title: "Guest Lecture: Linux io_uring Internals", description: "Kernel engineer Q&A session.", start_at: "2026-11-04T18:00:00Z", end_at: "2026-11-04T19:30:00Z", location_name: "Auditorium B", context_code: "course_101", course_id: 101, type: "event" },
    ],
    analytics: STUDENTS.map((u, idx) => {
      const score = [95.4, 86.2, 93.8, 77.5, 98.1, 87.0, 94.2, 73.5, 90.6, 54.2, 96.0, 79.1][idx];
      const missing = idx === 9 ? 2 : idx === 11 ? 1 : 0;
      const late = idx === 3 || idx === 7 ? 2 : idx === 8 ? 1 : 0;
      return {
        user_id: u.id,
        student_name: u.name,
        page_views: idx === 9 ? 19 : 65 + ((idx * 17) % 80),
        participations: idx === 9 ? 2 : 9 + (idx % 12),
        tardiness_breakdown: { on_time: Math.max(0, 4 - late - missing), late, missing, floating: 0 },
        current_score: score,
        risk_level: score < 70 || missing >= 2 ? "at_risk" : score < 80 || late >= 2 ? "watch" : "on_track",
      };
    }),
    externalTools: [
      { id: 9901, name: "Gradescope", description: "Automated C/Rust unit & Valgrind grading", url: "https://www.gradescope.com/auth/lti/callback", privacy_level: "public", course_navigation_enabled: true, version: "LTI 1.3" },
      { id: 9902, name: "Ed Discussion", description: "Threaded Q&A forum with runnable code blocks", url: "https://us.edstem.org/lti/launch", privacy_level: "name_only", course_navigation_enabled: true, version: "LTI 1.3" },
      { id: 9903, name: "Panopto Lecture Capture", description: "Recorded lectures and captions", url: "https://panopto.university.edu/lti", privacy_level: "email_only", course_navigation_enabled: false, version: "LTI 1.1" },
    ],
    migrations: [
      { id: 9801, migration_type: "course_copy_importer", workflow_state: "completed", source_course_name: "CS 340 — Fall 2025", created_at: "2026-08-14T19:22:00Z", progress_pct: 100, date_shift_applied: true },
    ],
  };

  // Course 102: DATA 210
  const data210: CourseWorkspaceData = {
    course: courses[1],
    sections: [{ id: 1021, course_id: 102, name: "Section 01 — TTh 10:30 AM", total_students: 12 }],
    modules: [
      {
        id: 211,
        name: "Module 1: Generalized Linear Models",
        position: 1,
        require_sequential_progress: false,
        published: true,
        items_count: 2,
        items: [
          { id: 2101, module_id: 211, position: 1, title: "Problem Set 1: Logistic & Poisson Regression", type: "Assignment", content_id: 311, published: true },
          { id: 2102, module_id: 211, position: 2, title: "Case Study: Hospital Readmission Risk", type: "Assignment", content_id: 312, published: true },
        ],
      },
    ],
    assignmentGroups: [
      { id: 411, name: "Problem Sets", position: 1, group_weight: 50 },
      { id: 412, name: "Case Studies", position: 2, group_weight: 50 },
    ],
    assignments: [
      {
        id: 311,
        course_id: 102,
        name: "Problem Set 1: Logistic & Poisson Regression",
        description: "<p>Fit and diagnose GLM models on the bikeshare count dataset; include overdispersion tests.</p>",
        due_at: "2026-10-02T23:59:00Z",
        points_possible: 100,
        grading_type: "points",
        assignment_group_id: 411,
        published: true,
        submission_types: ["online_upload"],
        needs_grading_count: 0,
      },
      {
        id: 312,
        course_id: 102,
        name: "Case Study: Hospital Readmission Risk",
        description: "<p>Compare calibration curves and ROC-AUC across regularized logistic regression and hierarchical models.</p>",
        due_at: "2026-10-18T23:59:00Z",
        points_possible: 50,
        grading_type: "points",
        assignment_group_id: 412,
        published: true,
        submission_types: ["online_text_entry"],
        needs_grading_count: 4,
        rubric_id: 502,
        rubric: ESSAY_RUBRIC.criteria,
      },
    ],
    submissions: STUDENTS.flatMap((u, i) => [
      {
        id: 9400 + i,
        assignment_id: 311,
        user_id: u.id,
        score: [92, 88, 97, 81, 99, 85, 91, 79, 94, 72, 95, 83][i],
        grade: String([92, 88, 97, 81, 99, 85, 91, 79, 94, 72, 95, 83][i]),
        submitted_at: "2026-10-02T20:15:00Z",
        graded_at: "2026-10-04T15:00:00Z",
        workflow_state: "graded" as const,
        late: false,
        missing: false,
        excused: false,
        body: "<p>Completed Quarto notebook exported to HTML with residual deviance checks.</p>",
        attachments: [],
        submission_comments: [],
        posted_at: "2026-10-04T16:00:00Z",
      },
      {
        id: 9500 + i,
        assignment_id: 312,
        user_id: u.id,
        score: i < 8 ? [47, 44, 49, 40, 50, 45, 46, 42][i] : null,
        grade: i < 8 ? String([47, 44, 49, 40, 50, 45, 46, 42][i]) : null,
        submitted_at: "2026-10-18T22:40:00Z",
        graded_at: i < 8 ? "2026-10-20T10:00:00Z" : null,
        workflow_state: (i < 8 ? "graded" : "submitted") as "graded" | "submitted",
        late: i === 11,
        missing: false,
        excused: false,
        body: `<p><strong>Calibration Analysis (${u.name}):</strong> Hierarchical random intercepts by clinic reduced Brier score from 0.194 to 0.168 under 5-fold cross-validation.</p>`,
        attachments: [],
        submission_comments: [],
        posted_at: i < 8 ? "2026-10-20T11:00:00Z" : null,
      },
    ]),
    enrollments: cs340.enrollments.map((e) => ({ ...e, course_id: 102, course_section_id: 1021 })),
    groups: [],
    rubrics: [ESSAY_RUBRIC],
    discussions: [
      {
        id: 711,
        title: "Dataset Errata for Case Study 1",
        message: "<p>Two clinic IDs in the starter CSV had trailing whitespace. Re-download v2 or run <code>str.strip()</code>.</p>",
        posted_at: "2026-10-11T13:00:00Z",
        published: true,
        pinned: true,
        locked: false,
        is_announcement: true,
        author_name: "Prof. Chris Birdsall",
        discussion_subentry_count: 1,
        unread_count: 0,
        entries: [],
      },
    ],
    pages: [
      {
        page_id: 8201,
        url: "r-python-setup",
        title: "Quarto, R & Python Environment",
        body: "<p>Install Quarto CLI and <code>pymc</code> / <code>statsmodels</code> via uv or conda.</p>",
        published: true,
        front_page: true,
        editing_roles: "teachers",
        updated_at: "2026-09-01T09:00:00Z",
      },
    ],
    files: [
      { id: 611, display_name: "readmissions_v2.csv", filename: "readmissions_v2.csv", folder_path: "/Datasets", content_type: "text/csv", size: 842100, locked: false, hidden: false, updated_at: "2026-10-11T13:02:00Z" },
    ],
    quizzes: [],
    outcomes: [
      { id: 911, title: "DATA-LO1: Model Diagnostics & Calibration", description: "Evaluate goodness-of-fit and out-of-sample calibration.", mastery_points: 3, points_possible: 4, calculation_method: "decaying_average", aligned_assignments: 2, mastery_rate_pct: 88 },
    ],
    calendarEvents: [],
    analytics: cs340.analytics,
    externalTools: [cs340.externalTools[0]],
    migrations: [],
  };

  // Course 103: HIST 115 (Blueprint / Draft for Spring 2027)
  const hist115: CourseWorkspaceData = {
    course: courses[2],
    sections: [{ id: 1031, course_id: 103, name: "Section 01 — Spring 2027", total_students: 0 }],
    modules: [
      {
        id: 221,
        name: "Unit 1: Mechanical Computation to ENIAC",
        position: 1,
        require_sequential_progress: false,
        published: false,
        items_count: 1,
        items: [
          { id: 2201, module_id: 221, position: 1, title: "Primary Source Essay: Ada Lovelace's Note G", type: "Assignment", content_id: 321, published: false },
        ],
      },
    ],
    assignmentGroups: [{ id: 421, name: "Primary Source Essays", position: 1, group_weight: 100 }],
    assignments: [
      {
        id: 321,
        course_id: 103,
        name: "Primary Source Essay: Ada Lovelace's Note G",
        description: "<p>Analyze how Lovelace distinguished symbolic manipulation from mere numerical calculation.</p>",
        due_at: "2026-09-25T23:59:00Z",
        points_possible: 50,
        grading_type: "points",
        assignment_group_id: 421,
        published: false,
        submission_types: ["online_text_entry"],
        needs_grading_count: 0,
      },
    ],
    submissions: [],
    enrollments: [],
    groups: [],
    rubrics: [ESSAY_RUBRIC],
    discussions: [],
    pages: [],
    files: [],
    quizzes: [],
    outcomes: [],
    calendarEvents: [],
    analytics: [],
    externalTools: [],
    migrations: [],
  };

  const conversations: Conversation[] = [
    {
      id: 3001,
      subject: "Question about Lab 2 TSAN warning on macOS vs Linux",
      workflow_state: "unread",
      last_message: "Hi Professor, TSAN flags a benign race in my benchmark timer on Linux—should I exclude the harness file?",
      last_message_at: "2026-10-27T17:42:00Z",
      message_count: 2,
      context_name: "CS 340",
      course_id: 101,
      starred: true,
      participants: [
        { id: 1005, name: "Hana Takahashi" },
        { id: 99, name: "Prof. Chris Birdsall" },
      ],
      messages: [
        { id: 31001, author_id: 1005, author_name: "Hana Takahashi", body: "Hi Professor, TSAN flags a benign race in my benchmark timer on Linux—should I exclude the harness file or synchronize the start barrier?", created_at: "2026-10-27T17:42:00Z" },
      ],
    },
    {
      id: 3002,
      subject: "Requesting 48-hour extension on Design Memo",
      workflow_state: "unread",
      last_message: "I had an excused athletic travel conflict this weekend and attached my dean's note.",
      last_message_at: "2026-10-26T20:15:00Z",
      message_count: 1,
      context_name: "CS 340",
      course_id: 101,
      participants: [
        { id: 1010, name: "Marcus Grant" },
        { id: 99, name: "Prof. Chris Birdsall" },
      ],
      messages: [
        { id: 31002, author_id: 1010, author_name: "Marcus Grant", body: "Hi Prof. Birdsall, I had an excused travel conflict this weekend and fell behind on Lab 2 as well. Could we meet during office hours to get back on track?", created_at: "2026-10-26T20:15:00Z" },
      ],
    },
    {
      id: 3003,
      subject: "Case Study 1 clinic IDs fixed — thanks!",
      workflow_state: "read",
      last_message: "The v2 CSV solved the join mismatch right away. Appreciate the quick update!",
      last_message_at: "2026-10-12T10:08:00Z",
      message_count: 1,
      context_name: "DATA 210",
      course_id: 102,
      participants: [
        { id: 1001, name: "Maya Patel" },
        { id: 99, name: "Prof. Chris Birdsall" },
      ],
      messages: [
        { id: 31003, author_id: 1001, author_name: "Maya Patel", body: "The v2 CSV solved the join mismatch right away. Appreciate the quick update!", created_at: "2026-10-12T10:08:00Z" },
      ],
    },
  ];

  return {
    courses,
    workspaces: {
      101: cs340,
      102: data210,
      103: hist115,
    },
    conversations,
  };
}
