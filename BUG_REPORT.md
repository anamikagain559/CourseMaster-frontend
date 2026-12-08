<<<<<<< HEAD
# CourseMaster Backend: Bug Report

**Project:** courseMaster_Backend (Express 5 + Mongoose 9 + Zod 4)
**Base URL:** `http://localhost:5000/api`
**Total bugs found:** 15 (12 Fixed & Verified, 3 Unresolved)

> **How the fixes were verified:** an automated script started the real Express app with in-memory stubs in place of the Mongoose models, so no real data was touched. It then sent HTTP requests to each affected endpoint. BUG-006 was checked with a real connection to MongoDB Atlas. The "Evidence" lines below are copied from the actual test output. No screenshots are included because this is a backend-only API.

## Summary

| ID | Title | Severity | Status |
|---|---|---|---|
| BUG-001 | Login always fails for registered users | Critical | Fixed & Verified |
| BUG-002 | `adminKey` ignored during registration, role taken from payload | Medium | Fixed & Verified |
| BUG-003 | Invalid or expired JWT passes the auth middleware | Critical | Fixed & Verified |
| BUG-004 | Validation errors return no details | Low | Fixed & Verified |
| BUG-005 | Custom CORS header restricts methods to GET, POST | Low | Fixed & Verified |
| BUG-006 | DB connection times out after 5000 ms | High | Fixed & Verified |
| BUG-007 | Students cannot enroll in any course | Critical | Fixed & Verified |
| BUG-008 | Lesson progress saved without `await` | Medium | Fixed & Verified |
| BUG-009 | Any user can update another user's enrollment progress | High | Fixed & Verified |
| BUG-010 | Quiz percentage calculated 10× too low | High | Fixed & Verified |
| BUG-011 | Admin assignment list ignores the `courseId` filter | Medium | Fixed & Verified |
| BUG-012 | Banned users can still log in | High | Fixed & Verified |
| BUG-013 | Login fails when the email has uppercase letters | Low | Unresolved |
| BUG-014 | Course search crashes on special regex characters | Low | Unresolved |
| BUG-015 | Admin updates skip schema validation | Low | Unresolved |

---

### BUG-001: Login always fails for registered users
- **Location & Steps to Reproduce:** `src/services/auth.service.js` → `login()`. Run `npm run seed`, then send `POST /api/auth/login` with `{ "email": "<seeded student email>", "password": "student123" }`.
- **Expected vs. Actual Result:** Expected: 200 with a JWT token. Actual: always `400 { "message": "Invalid email or password" }`, because the plain password was compared to the bcrypt hash with `password === user.passwordHash`.
- **Severity & Evidence:** **Critical.** No user can log in. After the fix: `POST /api/auth/login -> 200 (token issued)`; wrong password `-> 400 {"message":"Invalid email or password"}`.
- **Fix & Verification Status:** Replaced the equality check with `await bcrypt.compare(password, user.passwordHash)`. **Status: Fixed & Verified.**

### BUG-002: `adminKey` ignored during registration, role taken from payload
- **Location & Steps to Reproduce:** `src/services/auth.service.js` → `register()`. Send `POST /api/auth/register` with a valid `adminKey` that matches `ADMIN_REGISTRATION_KEY`.
- **Expected vs. Actual Result:** Expected: a valid `adminKey` creates an admin, and any other request creates a student. Actual: `adminKey` was never checked, and the role came from `role || "student"`. The Zod validator happens to strip `role` from the request body, so the direct escalation was blocked at the route level. However, admin registration with a key never worked, and the service itself trusted the client's role.
- **Severity & Evidence:** **Medium.** After the fix: `role:'admin' without key -> 201 role=student`, `valid adminKey -> 201 role=admin`, `wrong adminKey -> 201 role=student`.
- **Fix & Verification Status:** The role is now `"admin"` only when `adminKey === process.env.ADMIN_REGISTRATION_KEY`; otherwise it is `"student"`. **Status: Fixed & Verified.**

### BUG-003: Invalid or expired JWT passes the auth middleware
- **Location & Steps to Reproduce:** `src/middlewares/authMiddleware.js`. Send `GET /api/auth/me` with the header `Authorization: Bearer invalid.token.here`.
- **Expected vs. Actual Result:** Expected: `401 Unauthorized`. Actual: the `catch` block called `next()`, so the request reached the controller with `req.user` undefined. This caused a crash (`Cannot read properties of undefined (reading 'id')`) and left protected routes open.
- **Severity & Evidence:** **Critical** (authentication bypass). After the fix: `GET /api/auth/me (bad token) -> 401 {"message":"Invalid or expired token"}`; valid token `-> 200`.
- **Fix & Verification Status:** The `catch` block now returns `res.status(401).json({ message: "Invalid or expired token" })`. **Status: Fixed & Verified.**

### BUG-004: Validation errors return no details
- **Location & Steps to Reproduce:** `src/middlewares/validate.js`. Send `POST /api/auth/login` with `{ "email": "not-an-email", "password": "1" }`.
- **Expected vs. Actual Result:** Expected: 400 with a list of the invalid fields. Actual: `{ "message": "Validation error" }` with no `errors` field, because Zod v4 stores errors in `err.issues`, not `err.errors`.
- **Severity & Evidence:** **Low.** After the fix: `-> 400 errors=2 issue(s): email, password`.
- **Fix & Verification Status:** Changed to `errors: err.issues || err.errors`. **Status: Fixed & Verified.**

### BUG-005: Custom CORS header restricts methods to GET, POST
- **Location & Steps to Reproduce:** `app.js`, a custom middleware placed after `cors()`. Call any endpoint and inspect the `Access-Control-Allow-Methods` response header.
- **Expected vs. Actual Result:** Expected: the CORS config allows every method the API uses (PUT, PATCH, DELETE). Actual: every non-preflight response was sent with `Access-Control-Allow-Methods: GET, POST`, which contradicts the API's PATCH and DELETE routes. Because `cors()` answers OPTIONS preflights before this middleware runs, the real browser impact was limited, so this is mainly a misconfiguration.
- **Severity & Evidence:** **Low.** After the fix: `OPTIONS -> 204 Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE`, and normal responses no longer carry the restrictive header.
- **Fix & Verification Status:** Removed the custom middleware and left CORS handling to `cors()`. **Status: Fixed & Verified.**

### BUG-006: DB connection times out after 5000 ms
- **Location & Steps to Reproduce:** `src/config/db.js`. Start the server on a slow network and call any endpoint, for example `POST /api/auth/login`.
- **Expected vs. Actual Result:** Expected: the request is processed. Actual: `500 { "message": "Database connection failed", "error": "Server selection timed out after 5000 ms" }`. The Atlas SRV lookup and connection took about 13.6 s on this network, which is longer than the 5 s `serverSelectionTimeoutMS`.
- **Severity & Evidence:** **High.** Every DB-backed route fails. After the fix: `MongoDB Connected ✅ CONNECTED in 13634 ms`.
- **Fix & Verification Status:** Set `serverSelectionTimeoutMS: 30000` and added `family: 4` to force IPv4. **Status: Fixed & Verified.**

### BUG-007: Students cannot enroll in any course
- **Location & Steps to Reproduce:** `src/services/enrollment.service.js` → `enrollCourse()`. Log in as a student and send `POST /api/enrollments/:courseId` for a course the student has not enrolled in.
- **Expected vs. Actual Result:** Expected: `201` with a new enrollment. Actual: `400 { "message": "Already enrolled in this course" }`, because the condition was inverted (`if (!enrollment)`).
- **Severity & Evidence:** **Critical.** The core feature is blocked. After the fix: first call `-> 201`; second call `-> 400 {"message":"Already enrolled in this course"}`.
- **Fix & Verification Status:** Changed the condition to `if (enrollment)`. **Status: Fixed & Verified.**

### BUG-008: Lesson progress saved without `await`
- **Location & Steps to Reproduce:** `src/services/enrollment.service.js` → `completeLesson()`. Send `PATCH /api/enrollments/:enrollId/complete-lesson` with `{ "lessonId": "..." }`.
- **Expected vs. Actual Result:** Expected: the response is sent only after the progress is saved, and save errors are reported. Actual: `enrollment.save()` was not awaited. The response returned before the save finished, and save failures were silently lost as unhandled rejections.
- **Severity & Evidence:** **Medium.** After the fix: `saved flag at return time = true, percent=50`.
- **Fix & Verification Status:** Changed to `await enrollment.save()`. **Status: Fixed & Verified.**

### BUG-009: Any user can update another user's enrollment progress
- **Location & Steps to Reproduce:** `src/services/enrollment.service.js` → `completeLesson()` and `src/controllers/enrollment.controller.js`. Log in as user B and send `PATCH /api/enrollments/<user A's enrollId>/complete-lesson`.
- **Expected vs. Actual Result:** Expected: the request is rejected. Actual: user A's progress was updated, because the enrollment owner was never checked. The route could also crash if the course had been deleted (`course.syllabus` of null).
- **Severity & Evidence:** **High** (broken access control). After the fix: request by another user `-> 400 {"message":"Not allowed to update this enrollment"}`; request by the owner `-> 200 percent=100`.
- **Fix & Verification Status:** `req.user.id` is now passed to the service, which checks that `enrollment.student` matches it and also handles a missing course. **Status: Fixed & Verified.**

### BUG-010: Quiz percentage calculated 10× too low
- **Location & Steps to Reproduce:** `src/services/quiz.service.js` → `submitQuiz()`. Send `POST /api/quizzes/submit` with every answer correct.
- **Expected vs. Actual Result:** Expected: `percent: 100`. Actual: `percent: 10`, because the formula was `(score / total) * 10`.
- **Severity & Evidence:** **High.** Grades and stats are wrong. After the fix: `score=2/2 percent=100`; `1/2 -> percent=50`.
- **Fix & Verification Status:** Changed the multiplier to `100` and added a check that `answers` is an array. **Status: Fixed & Verified.**

### BUG-011: Admin assignment list ignores the `courseId` filter
- **Location & Steps to Reproduce:** `src/services/admin.service.js` → `getAssignments()` and `src/controllers/admin.controller.js`. As an admin, send `GET /api/admin/assignments?courseId=<id>`.
- **Expected vs. Actual Result:** Expected: only that course's submissions are returned. Actual: all submissions are returned. The controller never passed `req.query`, and the service filtered on `courseId` while the schema field is named `course`.
- **Severity & Evidence:** **Medium.** After the fix, the Mongo filter used is `{"course":"<courseId>"}`.
- **Fix & Verification Status:** The controller now passes `req.query`, and the service uses `filter.course`. **Status: Fixed & Verified.**

### BUG-012: Banned users can still log in
- **Location & Steps to Reproduce:** `src/services/auth.service.js` → `login()`. Ban a user with `PATCH /api/users/:id/ban`, then log in as that user.
- **Expected vs. Actual Result:** Expected: login is rejected. Actual: login succeeds and a token is issued, because `isBanned` was never checked.
- **Severity & Evidence:** **High.** After the fix: `-> 400 {"message":"Your account has been banned"}`.
- **Fix & Verification Status:** Login now throws an error when `user.isBanned` is true. **Status: Fixed & Verified.**

### BUG-013: Login fails when the email has uppercase letters
- **Location & Steps to Reproduce:** `src/services/auth.service.js` → `login()` and `register()`. Log in with `Student@Test.com` for an account saved as `student@test.com`.
- **Expected vs. Actual Result:** Expected: login succeeds, since emails are case-insensitive and the schema stores them in lowercase. Actual: `400 Invalid email or password`, because the lookup does not lowercase the input.
- **Severity & Evidence:** **Low.** Confirmed: `-> 400 {"message":"Invalid email or password"}`.
- **Fix & Verification Status:** Suggested fix: lowercase the email before querying (`email.toLowerCase()`), or add `.toLowerCase()` to the Zod schema. **Status: Unresolved.**

### BUG-014: Course search crashes on special regex characters
- **Location & Steps to Reproduce:** `src/services/course.service.js` → `getCourses()`. Send `GET /api/courses?search=(`.
- **Expected vs. Actual Result:** Expected: a normal search with zero or more results. Actual: the raw input is passed into `$regex`, so an invalid pattern returns 400 and crafted patterns can be slow (ReDoS risk).
- **Severity & Evidence:** **Low.** Found by code review; not run.
- **Fix & Verification Status:** Suggested fix: escape the input with `search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")`. **Status: Unresolved.**

### BUG-015: Admin updates skip schema validation
- **Location & Steps to Reproduce:** `src/services/admin.service.js` → `updateCourse()` and `reviewAssignment()`. Send `PATCH /api/admin/assignments/:id/review` with `{ "status": "anything" }`.
- **Expected vs. Actual Result:** Expected: 400 for a value outside the enum (`submitted` or `reviewed`). Actual: the invalid value is saved, because `findByIdAndUpdate` runs without `runValidators: true`.
- **Severity & Evidence:** **Low.** Found by code review; not run.
- **Fix & Verification Status:** Suggested fix: add `runValidators: true` to the update options. **Status: Unresolved.**

---

**Note:** `GET /api/auth` returning `404 Route not found` is **not a bug**. `/api/auth` is only a route prefix; the real endpoints are `/register`, `/login` and `/me`.
=======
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
>>>>>>> fae31a214b087b45d0fdeeda1ad5db374762d76a
