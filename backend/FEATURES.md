# Member 2 — Backend Features

> Historical MongoDB implementation notes. The backend has been migrated to
> PostgreSQL; see POSTGRESQL.md and migrations/ for the current database setup.

---

## Architecture

All requests flow through 4 layers:

```
routes → controllers → services → repositories → models
```

- **Routes** — declare endpoints and attach middleware
- **Controllers** — parse HTTP req/res, call services, return responses
- **Services** — business logic and validation rules
- **Repositories** — all MongoDB calls (only layer that touches models)
- **Models** — Mongoose schema definitions

---

## Schemas

### User (collection: `users`)
Shared with Member 1 — same collection, extended with educator fields.

| Field | Type | Notes |
|---|---|---|
| `name` | String | required |
| `email` | String | required, unique, lowercase |
| `password` | String | required, hashed (bcrypt cost 12) |
| `role` | `'student' \| 'educator'` | required |
| `avatar` | String | profile photo URL |
| `bio` | String | educator bio |
| `interests` | String[] | student interests |
| `topics` | String[] | educator topics/specializations |
| `socialLinks` | Object | `{ youtube, linkedin, twitter, website }` |
| `followers` | Number | educator only, default 0 |
| `totalStreams` | Number | educator only, default 0 |
| `followedEducators` | ObjectId[] | student only, refs to User |
| `notificationPreferences` | Object | `{ emailNotifications, streamStarted, streamScheduled }` |
| `createdAt / updatedAt` | Date | auto (timestamps) |

### Stream (collection: `streams`)
Standalone collection for the global Home Feed. Member 3 uses embedded streams inside the Educator document separately.

| Field | Type | Notes |
|---|---|---|
| `title` | String | required |
| `description` | String | |
| `educator` | ObjectId | required, ref → User |
| `thumbnail` | String | image URL |
| `topics` | String[] | |
| `scheduledAt` | Date | required |
| `isLive` | Boolean | default false |
| `isCompleted` | Boolean | default false |
| `viewers` | Number | default 0 |
| `createdAt / updatedAt` | Date | auto (timestamps) |

---

## 1. `POST /auth/register/educator` — Educator Sign Up
**Files:** `routes/auth.routes.ts` → `controllers/auth.controller.ts` → `services/auth.service.ts` → `repositories/user.repository.ts`

**Flow:**
```
Client sends { name, email, password, bio?, topics?, avatar?, socialLinks? }
  → validates required fields
  → repo: findUserByEmail — checks for duplicate
  → hashes password with bcrypt (cost 12)
  → repo: createUser with role: 'educator'
  → returns { educator, accessToken (15m), refreshToken (7d) }
```

---

## 2. `POST /auth/refresh-token` — Refresh Access Token
**Files:** `routes/auth.routes.ts` → `controllers/auth.controller.ts` → `services/auth.service.ts` → `utils/jwt.utils.ts`

**Flow:**
```
Client sends { refreshToken }
  → verifies against JWT_REFRESH_SECRET
  → issues new accessToken
  → returns { accessToken }
```

---

## 3. `GET /streams/upcoming` — Home Feed (MVP)
**Files:** `routes/streams.routes.ts` → `controllers/streams.controller.ts` → `services/streams.service.ts` → `repositories/stream.repository.ts`

**Flow:**
```
Client hits /streams/upcoming
  → repo: findUpcomingStreams
    → query: scheduledAt >= now, isCompleted: false
    → populate educator (name, avatar, topics)
    → sort by scheduledAt ASC
  → returns stream array
```

---

## 4. `GET /streams/:id` — Single Stream Detail (Phase 2)
**Files:** `routes/streams.routes.ts` → `controllers/streams.controller.ts` → `services/streams.service.ts` → `repositories/stream.repository.ts`

**Flow:**
```
Client sends stream ID
  → repo: findStreamById
    → populate educator (name, avatar, bio, topics, followers)
  → 404 if not found
  → returns full stream object
```

---

## 5. `GET /educators/profile/:id` — Educator Public Profile (Phase 2)
**Files:** `routes/educators.routes.ts` → `controllers/educators.controller.ts` → `services/educators.service.ts` → `repositories/user.repository.ts`

**Flow:**
```
Client sends educator ID
  → repo: findUserByIdAndRole(id, 'educator')
  → 404 if not found
  → returns profile (password excluded)
```

---

## 6. `PUT /educators/profile/:id` — Update Educator Profile (Phase 2) 🔒
**Files:** `routes/educators.routes.ts` → `middleware/auth.middleware.ts` → `controllers/educators.controller.ts` → `services/educators.service.ts` → `repositories/user.repository.ts`

**Flow:**
```
Client sends Bearer token + { name?, bio?, topics?, avatar?, socialLinks? }
  → auth middleware verifies JWT, attaches req.user
  → checks req.user.userId === req.params.id (own profile only)
  → repo: updateUserById — $set only provided fields
  → returns updated educator (password excluded)
```

---

## 7. `GET /educators/discover` — Search & Discover (Phase 3)
**Files:** `routes/educators.routes.ts` → `controllers/educators.controller.ts` → `services/educators.service.ts` → `repositories/user.repository.ts`

**Flow:**
```
Client sends query params: ?topic=math&search=ahmed&limit=20
  → builds filter (optional topic $in, optional name $regex)
  → repo: findEducators — role: 'educator' always enforced
  → returns sorted by followers DESC
  → fields: name, bio, topics, avatar, followers, totalStreams
```

---

## 8. `POST /educators/:id/follow` — Follow Educator (Phase 3)
**Files:** `routes/educators.routes.ts` → `controllers/educators.controller.ts` → `services/educators.service.ts` → `repositories/user.repository.ts`

**Flow:**
```
Client sends { studentId } in body
  → repo: findUserByIdAndRole(educatorId, 'educator') — 404 if not found
  → repo: findUserByIdAndRole(studentId, 'student') — 403 if not a student (educators cannot follow)
  → checks not already following
  → repo: pushFollowedEducator(studentId, educatorOid)
  → repo: incrementFollowers(educatorId, +1)
```

---

## 9. `DELETE /educators/:id/unfollow` — Unfollow Educator (Phase 3)
**Flow:** Same as follow but:
```
  → repo: pullFollowedEducator(studentId, educatorOid)
  → repo: incrementFollowers(educatorId, -1)
```

---

## File Structure
```
backend_mem2/
├── src/
│   ├── index.ts                        ← server entry, port 3002
│   ├── models/
│   │   ├── user.model.ts               ← shared User collection (compatible w/ mem1)
│   │   └── stream.model.ts             ← standalone Stream collection
│   ├── repositories/                   ← all DB calls live here
│   │   ├── user.repository.ts
│   │   └── stream.repository.ts
│   ├── services/
│   │   ├── auth.service.ts
│   │   ├── streams.service.ts
│   │   └── educators.service.ts
│   ├── controllers/
│   │   ├── auth.controller.ts
│   │   ├── streams.controller.ts
│   │   └── educators.controller.ts
│   ├── routes/
│   │   ├── auth.routes.ts
│   │   ├── streams.routes.ts
│   │   └── educators.routes.ts
│   ├── middleware/
│   │   └── auth.middleware.ts          ← JWT Bearer token guard
│   └── utils/
│       └── jwt.utils.ts                ← sign/verify access + refresh tokens
├── .env                                ← local only, gitignored
├── .env.example                        ← committed, blank values
├── package.json
└── tsconfig.json
```
