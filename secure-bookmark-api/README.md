# Secure Bookmark API

A modular Express 5 / MongoDB REST API with local credentials, GitHub OAuth and owner-scoped bookmarks. Requires Node.js 22+ and MongoDB.

## Setup

1. Run `npm install`.
2. Start MongoDB locally or use a MongoDB Atlas connection string.
3. Copy `.env.example` to `.env` if necessary. Generate two independent secrets by running `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` twice. Set JWT_SECRET and SESSION_SECRET.
4. In GitHub Settings > Developer settings > OAuth Apps, create an OAuth app. Set homepage to `http://localhost:3000` and authorization callback to `http://localhost:3000/api/users/auth/github/callback`. Copy its client ID and secret into `.env`.
5. Run `npm run dev` or `npm start`.

Never commit `.env`. The supplied file contains placeholders only.

## Endpoints

| Method | Path | Authentication |
| --- | --- | --- |
| POST | /api/users/register | None |
| POST | /api/users/login | None |
| GET | /api/users/auth/github | Browser OAuth |
| GET | /api/users/auth/github/callback | OAuth state |
| GET | /api/users/me | Bearer JWT |
| POST | /api/bookmarks | Bearer JWT |
| GET | /api/bookmarks?page=1 | Bearer JWT |
| GET | /api/bookmarks/:id | Bearer JWT + owner |
| PUT | /api/bookmarks/:id | Bearer JWT + owner |
| DELETE | /api/bookmarks/:id | Bearer JWT + owner |

## Manual verification with curl / Postman

Register:

```sh
curl -X POST http://localhost:3000/api/users/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"alice@example.com","password":"ExamplePassword123!"}'
```

Login: repeat the request with `/api/users/login`. Copy the returned token into a shell variable `TOKEN`.

```sh
curl -X POST http://localhost:3000/api/bookmarks \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"title":"Express documentation","url":"https://expressjs.com","description":"Reference"}'

curl http://localhost:3000/api/bookmarks -H "Authorization: Bearer $TOKEN"
```

Copy the created bookmark `_id` into `ID`.

```sh
curl http://localhost:3000/api/bookmarks/$ID -H "Authorization: Bearer $TOKEN"
curl -X PUT http://localhost:3000/api/bookmarks/$ID \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"title":"Updated","url":"https://expressjs.com"}'
curl -X DELETE http://localhost:3000/api/bookmarks/$ID -H "Authorization: Bearer $TOKEN"
```

Before deleting, register a second account and use its token to try GET, PUT and DELETE on Alice's bookmark. All must return 404. Its list must exclude Alice's bookmark. A request without a token must return 401. Supplying a `user` field in a bookmark body cannot change ownership. Invalid IDs return 400; duplicate email returns 409; invalid login returns 401.

For OAuth, visit `http://localhost:3000/api/users/auth/github` in a browser, authorize the app and copy the JWT from the JSON response. Repeat to verify the same GitHub identity is used. The token is deliberately not placed in a URL. A matching email already registered locally is rejected rather than silently linked: local email ownership is not verified by this lab. A production account-linking flow should require proof of control of both identities.

## Security and deployment notes

Passwords are hashed with bcrypt cost 12; JWTs expire after one hour and use HS256 with issuer/audience validation. OAuth state is stored in a short-lived Mongo-backed session. GitHub email must be verified for new accounts. Every bookmark query is scoped to the authenticated owner; updates and deletes use atomic owner-filtered queries. Lists are paginated (50 per page). Input fields are allowlisted. No provider access token is persisted.

Use HTTPS in production. If behind a reverse proxy, configure Express trust proxy to match the actual trusted topology before deploying; secure session cookies and IP rate limits depend on this. For multiple instances use a shared rate-limit store. Add local email verification, explicit account linking, password reset and token revocation as needed before public production use. Run npm audit and integration tests against a real database and OAuth app before deployment.

Verification performed during creation: JavaScript syntax checks only. Live database and OAuth tests require your environment and credentials. Previous lab source was not supplied, so the reusable modules are fresh implementations of the described patterns.
