# CourseMaster Frontend: Bug Report

**Project:** `courseMaster_frontEnd` (React 19 + Redux Toolkit + React Router 7 + Tailwind CSS v4 + DaisyUI 5)  
**Local URL:** `http://localhost:5173` (connected to Backend API at `http://localhost:5000/api`)  
**Total Bugs Identified:** 17 (**17 Fixed & Verified**, 0 Unresolved)  
**Build & Lint Verification:** `npm run lint` (0 errors, 0 warnings) & `npm run build` (passed)  

---

## Summary Table

| ID | Title | Severity | Priority | Status |
|---|---|---|---|---|
| FE-BUG-001 | Login fails to persist authentication due to `localStorage` key mismatch | Critical | P1 | Fixed & Verified |
| FE-BUG-002 | Student Dashboard crashes on load (`enrollments` is `undefined`) | Critical | P1 | Fixed & Verified |
| FE-BUG-003 | Course Details page displays price 100× higher than actual | High | P1 | Fixed & Verified |
| FE-BUG-004 | Student Dashboard displays `NaN%` for course progress | High | P1 | Fixed & Verified |
| FE-BUG-005 | "Mark as Complete" button never shows completed state in Course Player | High | P2 | Fixed & Verified |
| FE-BUG-006 | Quiz radio buttons share one `name` across all questions | High | P2 | Fixed & Verified |
| FE-BUG-007 | Selecting a batch and enrolling causes backend `CastError` & hides badge for Batch 1 | High | P2 | Fixed & Verified |
| FE-BUG-008 | Admin Overview "Top Courses by Enrollments" chart never renders | Medium | P2 | Fixed & Verified |
| FE-BUG-009 | Authentication bypass (`dev_bypass` / `?bypass=true`) and hardcoded JWTs in Login | Critical | P1 | Fixed & Verified |
| FE-BUG-010 | Course Player video iframe locked to broken `300px × 700px` dimensions | Medium | P2 | Fixed & Verified |
| FE-BUG-011 | Navbar highlights all links as active simultaneously | Medium | P3 | Fixed & Verified |
| FE-BUG-012 | Mobile Navbar dropdown menu is clipped (`max-h-32 overflow-hidden`) | Medium | P2 | Fixed & Verified |
| FE-BUG-013 | Admin Sidebar is missing the "Manage Courses" navigation link | Medium | P2 | Fixed & Verified |
| FE-BUG-014 | CourseCard titles overflow outside cards & invalid `<p><div>` DOM nesting | Medium | P3 | Fixed & Verified |
| FE-BUG-015 | Manage Users email column is unreadable in Dark Mode | Low | P3 | Fixed & Verified |
| FE-BUG-016 | Broken `/profile` and `/about` links lead to 404 Not Found | Low | P3 | Fixed & Verified |
| FE-BUG-017 | Redux `user` not loaded on reload & direct state mutation / stale state in Course Forms | Medium | P2 | Fixed & Verified |

---

## Detailed Bug Reports

### FE-BUG-001 — Login fails to persist authentication due to `localStorage` key mismatch
- **Location & Steps to Reproduce:** `src/utils/auth.js` → Login page (`/login`) → Click "Student Fill" (or enter valid credentials) → Click **Sign In**.
- **Expected vs. Actual Result:** Expected: User is authenticated, redirected to `/`, and Navbar shows Dashboard & Avatar. Actual: `saveToken()` wrote to `"user_token"`, while `getToken()` and `clearToken()` read/removed `"token"`. After redirect, the user remained logged out (`localStorage`: `{"user_token": true, "token": false}`).
- **Severity & Evidence:** **Critical (P1)** — Screenshot: `bug_screenshots/04_login_token_mismatch.png`
  ![FE-BUG-001](bug_screenshots/04_login_token_mismatch.png)
- **Fix & Verification Status:** Updated `saveToken()` to store under `"token"` and `clearToken()` to clear both `"token"` and legacy `"user_token"`. Verified normal login persists `token` in `localStorage` and authenticates protected routes. **Status: Fixed & Verified.**

---

### FE-BUG-002 — Student Dashboard crashes on load (`enrollments` is `undefined`)
- **Location & Steps to Reproduce:** `src/store/slices/enrollmentSlice.js` → Log in as student → Navigate to `/student`.
- **Expected vs. Actual Result:** Expected: Enrolled courses and progress cards render. Actual: `fetchMyEnrollments.fulfilled` assigned `state.enrollments = action.payload.data` even though `action.payload` is already the array. `enrollments` became `undefined`, crashing the page with `TypeError: Cannot read properties of undefined (reading 'length')`.
- **Severity & Evidence:** **Critical (P1)** — Console error: `TypeError: Cannot read properties of undefined (reading 'length')`. Screenshot: `bug_screenshots/06_student_dashboard_crash.png`
  ![FE-BUG-002](bug_screenshots/06_student_dashboard_crash.png)
- **Fix & Verification Status:** Changed reducer to safely handle array payload (`Array.isArray(action.payload) ? action.payload : action.payload?.data || []`). Verified `/student` loads enrolled courses with zero console errors. **Status: Fixed & Verified.**

---

### FE-BUG-003 — Course Details page displays price 100× higher than actual
- **Location & Steps to Reproduce:** `src/pages/CousrseDetails/CourseDetails.jsx` → Open `/courses` → Click **Details** on any course (`/courses/:id`).
- **Expected vs. Actual Result:** Expected: Course price matches the catalog (`৳ 5,000`). Actual: Displayed `৳ 500000` because the JSX rendered `{course.price * 100}`.
- **Severity & Evidence:** **High (P1)** — Screenshot: `bug_screenshots/05_course_details_price_100x.png`
  ![FE-BUG-003](bug_screenshots/05_course_details_price_100x.png)
- **Fix & Verification Status:** Changed to `৳ {course.price?.toLocaleString()}`. Verified `/courses/:id` now displays `৳ 5,000`. **Status: Fixed & Verified.**

---

### FE-BUG-004 — Student Dashboard displays `NaN%` for course progress
- **Location & Steps to Reproduce:** `src/pages/student/StudentDashboard.jsx` → Log in as student → Open `/student` (before clicking "Details" on a course).
- **Expected vs. Actual Result:** Expected: Displays the student's actual progress percentage (e.g., `25%`). Actual: Divided `completedLessons.length` by `stats?.courseData?.syllabus?.reduce(...)`, which is `undefined` until expanded, rendering `NaN%`.
- **Severity & Evidence:** **High (P1)** — Reproduced in `StudentDashboard.jsx:261` where denominator is `undefined` prior to expanding course details.
- **Fix & Verification Status:** Replaced calculation with `enrollment.progress?.percent ?? 0` (matching the `<progress>` bar). Verified `/student` shows `25%` with `hasNaN: false`. **Status: Fixed & Verified.**

---

### FE-BUG-005 — "Mark as Complete" button never shows completed state in Course Player
- **Location & Steps to Reproduce:** `src/pages/CoursePlayer/CoursePlayer.jsx` → Open `/courses/:id/player` → View a completed lesson or click **✓ Mark as Complete**.
- **Expected vs. Actual Result:** Expected: Completed lessons show a disabled `Completed ✓` button. Actual: Checked `completedLessons?.includes(lesson)` using the full `lesson` object instead of `lesson._id`, so it always evaluated to `false`.
- **Severity & Evidence:** **High (P2)** — `CoursePlayer.jsx:155-158` compared object reference against string ID array.
- **Fix & Verification Status:** Updated check to compare `completedLessons?.map(String).includes(String(lesson._id))`. Verified completed lesson renders disabled `Completed ✓` button. **Status: Fixed & Verified.**

---

### FE-BUG-006 — Quiz radio buttons share one `name` across all questions
- **Location & Steps to Reproduce:** `src/pages/CoursePlayer/CoursePlayer.jsx` → Open a lesson with a multi-question quiz → Select an option in Question 1 → Select an option in Question 2.
- **Expected vs. Actual Result:** Expected: Each question keeps its own selected radio option. Actual: All radio inputs used `name="quiz-option"`, causing the browser to uncheck Question 1's radio when selecting Question 2.
- **Severity & Evidence:** **High (P2)** — Screenshot: `bug_screenshots/08_course_player_quiz_radio_bug.png`
  ![FE-BUG-006](bug_screenshots/08_course_player_quiz_radio_bug.png)
- **Fix & Verification Status:** Changed radio group name to `name={`quiz-question-${qIdx}`}`. Verified each question has an independent radio group (`uniqueRadioGroups: 2`). **Status: Fixed & Verified.**

---

### FE-BUG-007 — Selecting a batch and enrolling causes backend `CastError` & hides badge for Batch 1
- **Location & Steps to Reproduce:** `src/pages/CousrseDetails/CourseDetails.jsx` → Open `/courses/:id` → Click Batch 1 (index `0`) → Click **Enroll Now**.
- **Expected vs. Actual Result:** Expected: Shows "✓ Batch selected for enrollment" and enrolls cleanly. Actual: `selectedBatchId` was index `0` (falsy), hiding the confirmation message, and sending `"0"` as `batchId` failed Mongoose `ObjectId` casting on the backend.
- **Severity & Evidence:** **High (P2)** — `CourseDetails.jsx:58` sent array index string instead of `batch._id || null`, and line 288 checked `{selectedBatchId && ...}` instead of `{selectedBatchId !== null && ...}`.
- **Fix & Verification Status:** Updated enrollment payload to pass `selectedBatch?._id || null` and updated UI check to `selectedBatchId !== null`. **Status: Fixed & Verified.**

---

### FE-BUG-008 — Admin Overview "Top Courses by Enrollments" chart never renders
- **Location & Steps to Reproduce:** `src/pages/admin/pages/AdminOverview.jsx` → Log in as admin → Open `/admin`.
- **Expected vs. Actual Result:** Expected: Renders the "Top Courses by Enrollments" horizontal bar chart. Actual: Component read `analytics?.topCourses` (`courseTitle`, `count`), whereas backend `/api/admin/analytics` returns `analytics.enrollmentsByCourse` (`courseName`, `enrollments`), leaving the chart empty/hidden.
- **Severity & Evidence:** **Medium (P2)** — Screenshot: `bug_screenshots/09_admin_overview_missing_sidebar_chart.png`
  ![FE-BUG-008](bug_screenshots/09_admin_overview_missing_sidebar_chart.png)
- **Fix & Verification Status:** Mapped chart data from `analytics?.enrollmentsByCourse` using `course.courseName` and `course.enrollments`. Verified chart renders on `/admin` (`hasTopCoursesChart: true`). **Status: Fixed & Verified.**

---

### FE-BUG-009 — Authentication bypass (`dev_bypass` / `?bypass=true`) and hardcoded JWTs in Login
- **Location & Steps to Reproduce:** `src/routes/ProtectedRoute.jsx` & `src/pages/Login/Login.jsx` → Visit `/login` (observe hardcoded JWT bypass buttons) or navigate directly to `/student?bypass=true` while logged out.
- **Expected vs. Actual Result:** Expected: Unauthenticated users are always redirected to `/login`, and invalid tokens are rejected. Actual: `?bypass=true` or `localStorage.dev_bypass` bypassed auth completely, `.catch()` in `ProtectedRoute` still allowed entry if any token existed, and `Login.jsx` exposed hardcoded JWT tokens.
- **Severity & Evidence:** **Critical (P1)** — Screenshot: `bug_screenshots/03_login_dev_bypass.png`
  ![FE-BUG-009](bug_screenshots/03_login_dev_bypass.png)
- **Fix & Verification Status:** Removed `dev_bypass` logic and hardcoded JWT buttons; `ProtectedRoute` now clears invalid tokens and redirects to `/login` on auth failure. Verified `/student?bypass=true` redirects to `/login`. **Status: Fixed & Verified.**

---

### FE-BUG-010 — Course Player video iframe locked to broken `300px × 700px` dimensions
- **Location & Steps to Reproduce:** `src/pages/CoursePlayer/CoursePlayer.jsx` → Open `/courses/:id/player`.
- **Expected vs. Actual Result:** Expected: Responsive 16:9 widescreen video player filling the card width. Actual: Inline style `style={{ height: '700px', width: '300px' }}` rendered a narrow vertical strip leaving half the container empty.
- **Severity & Evidence:** **Medium (P2)** — Screenshot: `bug_screenshots/07_course_player_video_300x700.png`
  ![FE-BUG-010](bug_screenshots/07_course_player_video_300x700.png)
- **Fix & Verification Status:** Replaced fixed inline dimensions with responsive `className="w-full aspect-video border-0"`. Verified iframe renders full container width (`iframeWidth: 667px` at 1280px viewport). **Status: Fixed & Verified.**

---

### FE-BUG-011 — Navbar highlights all links as active simultaneously
- **Location & Steps to Reproduce:** `src/components/shared/Navbar.jsx` → Open `/` or `/courses`.
- **Expected vs. Actual Result:** Expected: Only the current route's navigation link is highlighted as active. Actual: `navLinkClass` checked `isActive || window.location.pathname.startsWith("/")`, which is always `true`, highlighting every link simultaneously.
- **Severity & Evidence:** **Medium (P3)** — Screenshot: `bug_screenshots/01_courses_navbar_card_overflow.png`
  ![FE-BUG-011](bug_screenshots/01_courses_navbar_card_overflow.png)
- **Fix & Verification Status:** Simplified `navLinkClass` to rely solely on React Router's `isActive` and added `end` prop to the Home `<NavLink to="/" end>`. **Status: Fixed & Verified.**

---

### FE-BUG-012 — Mobile Navbar dropdown menu is clipped (`max-h-32 overflow-hidden`)
- **Location & Steps to Reproduce:** `src/components/shared/Navbar.jsx` → Resize viewport to mobile (`375px` width) → Click the hamburger menu icon.
- **Expected vs. Actual Result:** Expected: All mobile menu links and Login / Enroll Now / Logout buttons are fully visible. Actual: `max-h-32 overflow-hidden` cut off the bottom items of the dropdown menu.
- **Severity & Evidence:** **Medium (P2)** — Screenshot: `bug_screenshots/02_mobile_navbar_clipped.png`
  ![FE-BUG-012](bug_screenshots/02_mobile_navbar_clipped.png)
- **Fix & Verification Status:** Removed `max-h-32 overflow-hidden` from the mobile dropdown `<ul>`. **Status: Fixed & Verified.**

---

### FE-BUG-013 — Admin Sidebar is missing the "Manage Courses" navigation link
- **Location & Steps to Reproduce:** `src/pages/admin/components/AdminSidebar.jsx` → Log in as admin → Open `/admin`.
- **Expected vs. Actual Result:** Expected: Sidebar includes a link to `/admin/courses` ("Manage Courses"). Actual: `BookOpen` icon was imported but the "Manage Courses" item was missing from `menuItems`.
- **Severity & Evidence:** **Medium (P2)** — Screenshot: `bug_screenshots/09_admin_overview_missing_sidebar_chart.png`
  ![FE-BUG-013](bug_screenshots/09_admin_overview_missing_sidebar_chart.png)
- **Fix & Verification Status:** Added `{ to: "/admin/courses", label: "Manage Courses", ... }` to `menuItems`. Verified link appears in Admin Sidebar (`hasManageCoursesLink: true`). **Status: Fixed & Verified.**

---

### FE-BUG-014 — CourseCard titles overflow outside cards & invalid `<p><div>` DOM nesting
- **Location & Steps to Reproduce:** `src/components/CourseCard/CourseCard.jsx` → Open `/` or `/courses`.
- **Expected vs. Actual Result:** Expected: Long course titles wrap cleanly within the card and valid HTML is rendered. Actual: `whitespace-nowrap overflow-visible` caused long titles to clip/overflow horizontally, and `<div />` was nested inside `<p>`.
- **Severity & Evidence:** **Medium (P3)** — Screenshot: `bug_screenshots/01_courses_navbar_card_overflow.png`
  ![FE-BUG-014](bug_screenshots/01_courses_navbar_card_overflow.png)
- **Fix & Verification Status:** Replaced `whitespace-nowrap overflow-visible` with `line-clamp-2` and changed the instructor wrapper `<p>` to `<div>`. **Status: Fixed & Verified.**

---

### FE-BUG-015 — Manage Users email column is unreadable in Dark Mode
- **Location & Steps to Reproduce:** `src/pages/admin/pages/ManageUsers.jsx` → Toggle Dark Mode in Navbar → Open `/admin/users`.
- **Expected vs. Actual Result:** Expected: Email addresses have readable light text contrast in Dark Mode. Actual: Hardcoded inline `style={{ color: '#1e293b' }}` made emails nearly invisible against the dark background.
- **Severity & Evidence:** **Low (P3)** — Screenshot: `bug_screenshots/10_manage_users_dark_mode_email.png`
  ![FE-BUG-015](bug_screenshots/10_manage_users_dark_mode_email.png)
- **Fix & Verification Status:** Replaced hardcoded inline color with theme-aware `className="text-base-content/80"`. **Status: Fixed & Verified.**

---

### FE-BUG-016 — Broken `/profile` and `/about` links lead to 404 Not Found
- **Location & Steps to Reproduce:** `src/components/shared/Navbar.jsx` & `src/components/shared/Footer.jsx` → Click **Profile** in Navbar user dropdown (`/profile`) or **About Us** in Footer (`/about`).
- **Expected vs. Actual Result:** Expected: All navigation links point to valid routes using client-side routing. Actual: Neither `/profile` nor `/about` exists in `App.jsx`, rendering `404 Not Found`; Footer also used `<a>` tags causing full page reloads.
- **Severity & Evidence:** **Low (P3)** — Screenshot: `bug_screenshots/11_broken_profile_route_404.png`
  ![FE-BUG-016](bug_screenshots/11_broken_profile_route_404.png)
- **Fix & Verification Status:** Removed dead `/profile` links from Navbar dropdown and updated Footer to use React Router `<Link>` components pointing to valid routes (`/`, `/courses`, `/login`). **Status: Fixed & Verified.**

---

### FE-BUG-017 — Redux `user` not loaded on reload & direct state mutation / stale state in Course Forms
- **Location & Steps to Reproduce:** `src/layouts/MainLayout.jsx`, `src/pages/admin/pages/CreateCourse.jsx`, `src/pages/admin/pages/EditCourse.jsx` → Reload page while logged in (check Redux `state.auth.user`), or edit a module title/lesson in `/admin/courses/edit/:id`, or revisit `/admin/courses/create` after creating a course.
- **Expected vs. Actual Result:** Expected: `getMeAsync()` loads `state.auth.user` when a token exists, course syllabus edits update state immutably without crashing on frozen Redux objects, and Create Course resets its `success` state. Actual: `MainLayout` checked `token && !isAuthenticated` (never `true` on reload), `EditCourse`/`CreateCourse` mutated nested objects directly (`newSyllabus[modIdx].title = ...`), and `CreateCourse` kept stale `success` state across visits.
- **Severity & Evidence:** **Medium (P2)** — Confirmed by code review, React hooks lint errors (`react-hooks/set-state-in-effect` in `EditCourse.jsx`), and Redux state inspection.
- **Fix & Verification Status:** Updated `MainLayout` to check `token && !user`, refactored `EditCourse` with keyed `EditCourseForm` + `structuredClone()` immutable updates, cleared `success` on mount/unmount in `CreateCourse`, and resolved all 18 ESLint errors (`npm run lint` & `npm run build` pass cleanly). **Status: Fixed & Verified.**
