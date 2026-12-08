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
