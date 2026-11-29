# Darb Platform: Test Automation Project

A small Arabic (RTL) learning platform built to practice **UI test automation (Playwright)** and **API testing (Postman)** end to end.

## Tech stack

| Layer | Technology |
|---|---|
| Backend / API | Node.js + Express |
| Database | SQLite (built into Node: `node:sqlite`) |
| Frontend | Plain HTML / JavaScript |
| UI tests | Playwright |
| API tests | Postman (Collection Runner) |

## Features of the platform

- Student: register, log in, enroll in courses, complete lessons, take a quiz, get a certificate
- Teacher: create, edit and delete courses and quiz questions, see enrolled students
- Role based permissions, login rate limiting, token expiry (24h)

## Run the platform

Requires **Node.js 22.13 or newer** (`node -v`).

```bash
npm install
npm start        # http://localhost:3000
```

Demo accounts:

| Role | Email | Password |
|---|---|---|
| Student | student@darb.test | Student123 |
| Teacher | teacher@darb.test | Teacher123 |

## UI tests (Playwright)

```bash
npx playwright install chromium
npx playwright test
```

Playwright starts its own server on port 3100 with a separate `test.db`, and resets the data before each test through `POST /api/test/reset` (disabled when `NODE_ENV=production`). Speed and headless mode can be changed in `playwright.config.js`.

| File | Tests | Covers |
|---|---|---|
| `login.spec.js` | 5 | valid login, wrong password, unknown email, teacher login, logout |
| `register.spec.js` | 3 | successful sign up, weak password, duplicate email |
| `student.spec.js` | 5 | enroll, lesson progress, quiz, incomplete quiz, certificate |
| `teacher.spec.js` | 6 | create, validation, edit, delete, cancel delete, enrolled students |
| `permissions.spec.js` | 4 | hidden teacher UI, 403 for students, 401 without token, lessons hidden before enrollment |

Every element used by the tests has a stable `data-testid` attribute.

## API tests (Postman)

Import `postman/Darb-API.postman_collection.json`, make sure the platform is running on port 3000, then run the collection with **Collection Runner** (11 requests, 26 tests).

- Tokens (`token`, `teacherToken`) and `courseId` are saved automatically into collection variables
- Covers GET, POST, PUT and DELETE, positive and negative cases, status codes 200, 201, 401, 403 and 404
- The wrong-password request counts as a failed login. After 5 failed attempts the platform blocks that email for 15 minutes, so restart the server if you rerun many times

## Main endpoints

| Method | Path | Description |
|---|---|---|
| POST | /api/login | Log in, returns a token |
| POST | /api/register | Create a student account |
| GET | /api/courses | List courses |
| GET | /api/courses/:id | Course details |
| POST | /api/courses/:id/enroll | Enroll the student |
| POST | /api/courses/:id/quiz | Submit quiz answers |
| POST | /api/courses | Create a course (teacher) |
| PUT | /api/courses/:id | Update a course (teacher) |
| DELETE | /api/courses/:id | Delete a course (teacher) |

## Notes

The `Agent/` folder contains small experiments with a local AI agent (Ollama) and is not needed to run the platform or the tests.