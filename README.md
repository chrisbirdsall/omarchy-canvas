# Omarchy Canvas

A fast, keyboard-first, native **Tauri v2** desktop workstation built specifically for **Omarchy Linux** (Arch + Hyprland) that gives college course instructors a clean, responsive UI for managing everything possible through the **Canvas LMS REST & GraphQL APIs**.

## Why Omarchy Canvas?

Canvas's web interface scatters routine instructor tasks across dozens of slow page loads, modals, and deeply nested forms. **Omarchy Canvas** brings the speed and keyboard ergonomics of Omarchy to college teaching:

- **Live Omarchy Theme Sync** — Watches `~/.config/omarchy/current/theme/colors.toml` (and `light.mode`) in real time using Rust `notify`. Switch your Omarchy theme with `Super + Ctrl + Shift + Space` and the app re-themes immediately without restarting. Also includes built-in presets (Tokyo Night, Kanagawa, Gruvbox, Everforest, Nord, Matte Black, Flexoki Light).
- **Keyboard-First SpeedGrader** — Navigate student queues with `j`/`k`, view submissions/code/attachments alongside a **click-to-score rubric matrix**, apply late/missing/excused overrides, drop quick feedback chips, and commit + advance with `Ctrl+Enter`.
- **Spreadsheet Gradebook** — Inline cell editing, color-coded late/missing/excused/ungraded states, section & assignment-group filtering, manual vs. automatic grade posting policies, curve/flat point boosts, default grades for unsubmitted work, "Message Students Who…", and one-click CSV export.
- **Unified Course Builder** — Manage Modules (create, publish/unpublish, add items, reorder), Assignments & weighted groups, Pages & Syllabus HTML editor with live preview, and Canvas 3-step Course File uploads.
- **Parallel Bulk Power Tools** — Rust-powered bounded-concurrency batch operations:
  - **Semester Date Shifter** (calculate exact offset from old → new term start, preview diff, shift all assignments & quizzes in ~1 second)
  - **Batch Publish / Unpublish Matrix** across modules, assignments, pages, and quizzes
  - **Multi-Section & Student Due-Date Overrides**
  - **Course Copy & Content Migrations**
- **Students, Inbox & Analytics** — Roster, sections, student groups, Canvas Inbox threads, announcements, discussions, and at-risk student triage with batch check-in messaging.
- **Quizzes, Rubrics, Outcomes, Calendar & LTI** — Manage quizzes & questions, build rubrics, track outcome mastery, schedule calendar events, inspect LTI 1.3 external tools, and toggle course publication.
- **Full Canvas REST & GraphQL Console** — Browse 50+ pre-wired Canvas API v1 endpoints across every resource group (or hit any arbitrary Canvas path), toggle automatic RFC 5988 `Link` pagination, run `/api/graphql` queries, inspect `X-Rate-Limit-Remaining`, and copy commands as `curl`.
- **Multi-Institution Profiles + Safe Demo Sandbox** — Store multiple Canvas domains & Personal Access Tokens locally in `~/.config/omarchy-canvas/profiles.json` (`chmod 600`), or test every workflow safely in built-in **Demo Sandbox Mode**.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl + K` | Fuzzy Command Palette (jump to any course, assignment, view, or theme) |
| `Ctrl + Shift + T` | Cycle built-in Omarchy theme presets |
| `G` then `D` | Instructor Dashboard |
| `G` then `S` | SpeedGrader |
| `G` then `G` | Spreadsheet Gradebook |
| `G` then `C` | Course Builder (Modules, Assignments, Pages, Files) |
| `G` then `B` | Bulk Power Tools |
| `G` then `U` | Students, Inbox & Analytics |
| `G` then `Q` | Quizzes, Rubrics, Outcomes & Settings |
| `G` then `A` | Raw Canvas REST & GraphQL Console |
| `j` / `k` (SpeedGrader) | Next / previous student in grading queue |
| `Ctrl + Enter` (SpeedGrader) | Save grade/rubric/comment & advance to next student |

## Installing on Omarchy Linux

### Option 1: One-Command User Install
```bash
git clone https://github.com/chrisbirdsall/omarchy-canvas.git
cd omarchy-canvas
chmod +x packaging/install-omarchy.sh
./packaging/install-omarchy.sh
```
This builds the native Tauri binary and installs it into `~/.local/bin/omarchy-canvas` plus an XDG `.desktop` entry so it appears right in Omarchy's app launcher (`Super + Space`).

### Option 2: Arch Package (`makepkg`)
```bash
cd packaging
makepkg -si
```

### Optional Hyprland Keybinding
See [`packaging/hyprland-rules.conf`](packaging/hyprland-rules.conf) to bind `Super + Shift + C` directly to Omarchy Canvas.

## Connecting to Canvas LMS

1. Open **Omarchy Canvas** and click **Demo Sandbox → Switch** in the bottom-left rail (or press `Ctrl+K` → *Manage Canvas Profiles*).
2. In your school's Canvas web portal, go to **Account → Settings → Approved Integrations → + New Access Token**.
3. Enter your Canvas domain (e.g., `https://canvas.university.edu`) and token, then click **Test Connection** and **Verify & Save Profile**.
4. Tokens are verified against `/api/v1/users/self/profile`, saved locally with `0600` permissions in `~/.config/omarchy-canvas/profiles.json`, and never leave the Rust backend except over HTTPS to your Canvas host.

## Development

```bash
# Frontend-only Demo Sandbox preview in browser
npm install
npm run dev

# Full native Tauri v2 dev mode (Rust backend + live Omarchy theme watcher)
npm run tauri dev

# Run Rust unit tests & frontend production typecheck/build
cargo test --manifest-path src-tauri/Cargo.toml
npm run build
```
