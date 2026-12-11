# Movie Management API

This API lets you browse movies and manage them: genres, directors, actors, cast and reviews.
Anyone can read the data. Creating, changing and deleting needs a login.

The API runs locally at `http://localhost:3000`. All endpoints start with `/api`.

Data is stored in Firebase Firestore. Every record has its own number (`movieId`, `genreId`, `directorId`, `actorId`, `movieActorId`, `reviewId`), starting at 1.

## Endpoints

**Authentication**
- [POST /api/auth/register](#post-apiauthregister)
- [POST /api/auth/login](#post-apiauthlogin)

**Movies**
- [GET /api/movies](#get-apimovies)
- [GET /api/movies/:movieId](#get-apimoviesmovieid)
- [GET /api/movies/:movieId/cast](#get-apimoviesmovieidcast)
- [GET /api/movies/:movieId/reviews](#get-apimoviesmovieidreviews)
- [POST /api/movies](#post-apimovies)
- [PUT /api/movies/:movieId](#put-apimoviesmovieid)
- [PATCH /api/movies/:movieId](#patch-apimoviesmovieid)
- [DELETE /api/movies/:movieId](#delete-apimoviesmovieid)

**Other collections**
- [Genres](#genres)
- [Directors](#directors)
- [Actors](#actors)
- [Cast (movie actors)](#cast-movie-actors)
- [Reviews](#reviews)

**Maintenance**
- [Admin endpoints](#admin-endpoints)

## Authentication

Reading (`GET`) is public. `POST`, `PUT`, `PATCH` and `DELETE` need a token, sent in the `Authorization` header:

```
Authorization: Bearer <idToken>
```

Get the token with [POST /api/auth/login](#post-apiauthlogin). It is valid for 1 hour. After that, log in again.

Only the user who added a movie can change or delete it, or change its cast. Anyone logged in can leave a review.
Every movie in a response has `"canEdit": true` or `false`, which says whether the person asking may change it.

## Status codes

| Code | Meaning |
|------|---------|
| 200 | OK |
| 201 | Created |
| 400 | Invalid or missing data. The message says which field. |
| 401 | Not logged in, wrong password, or the token is missing or expired. |
| 403 | Logged in, but the movie belongs to another user. |
| 404 | The record does not exist. |
| 409 | Conflict: a duplicate, or the record is still in use. |
| 500 | Server error. |

Errors always look like this:

```json
{ "message": "Rating must be from 0 to 10." }
```

---

## POST /api/auth/register

Creates a new account and logs it in. No token needed. The password must be at least 6 characters.

Request body:

```json
{
  "email": "newuser@gmail.com",
  "password": "123456"
}
```

Response `201`:

```json
{
  "message": "Account created successfully",
  "email": "newuser@gmail.com",
  "idToken": "eyJhbGciOi...",
  "refreshToken": "AMf-vBz...",
  "expiresIn": 3600
}
```

Errors: `400` email or password missing, invalid email, or password under 6 characters, `409` that email is already registered.

---

## POST /api/auth/login

Logs in with email and password and returns a token. No token needed.

Request body:

```json
{
  "email": "paul@gmail.com",
  "password": "your-password"
}
```

Response `200`:

```json
{
  "message": "Login successful",
  "email": "paul@gmail.com",
  "idToken": "eyJhbGciOi...",
  "refreshToken": "AMf-vBz...",
  "expiresIn": 3600
}
```

Errors: `400` email or password missing, `401` wrong email or password.

---

## GET /api/movies

Returns a list of movies, sorted by `movieId`. No token needed (send one to get `canEdit` for your own movies).

Optional query parameters:

- `title`: part of the title, for example `?title=dark`
- `genreId`: only movies of this genre
- `directorId`: only movies by this director
- `search`: matches the title, genre, director name or actor name, for example `?search=nolan`
- `limit`: the most movies to return, a whole number from 1 to 100, for example `?limit=5`. Anything else returns `400`.

Filters can be combined, for example `GET /api/movies?genreId=1&limit=3`.

Response `200`:

```json
[
  {
    "movieId": 27,
    "title": "Test Movie",
    "description": "",
    "releaseYear": 2024,
    "genreId": 1,
    "directorId": 1,
    "duration": 120,
    "rating": 8,
    "receivedOscar": false,
    "posterURL": "",
    "trailerUrl": "",
    "docId": "27",
    "legacy": false,
    "canEdit": true
  }
]
```

## GET /api/movies/:movieId

Returns one movie, for example `GET /api/movies/27`. Returns `404` if it does not exist.

## GET /api/movies/:movieId/cast

Returns the cast of a movie.

```json
[
  { "movieActorId": 3, "movieId": 27, "actorId": 5, "characterName": "Bruce Wayne", "docId": "3" }
]
```

## GET /api/movies/:movieId/reviews

Returns the reviews of a movie.

```json
[
  { "reviewId": 2, "movieId": 27, "reviewerName": "paul", "rating": 9, "comment": "Great!", "reviewDate": "2026-12-10T12:00:00.000Z", "docId": "2" }
]
```

## POST /api/movies

Adds a movie. **Requires authentication.** The `movieId` is assigned automatically, and you become the owner of the movie.

Request body:

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| title | text | yes | |
| releaseYear | whole number | yes | 1888 to 2100 |
| genreId | number | yes | must be an existing genre |
| directorId | number | yes | must be an existing director |
| duration | number | yes | minutes, more than 0 |
| rating | number | yes | 0 to 10 |
| description | text | no | |
| receivedOscar | true / false | no | default `false` |
| posterURL | web link | no | `http` or `https` |
| trailerUrl | web link | no | `http` or `https` |

Example:

```json
{
  "title": "Test Movie",
  "releaseYear": 2024,
  "genreId": 1,
  "directorId": 1,
  "duration": 120,
  "rating": 8
}
```

Response `201`: `{ "message": "Movie created successfully", "movie": { ... } }`

Errors: `400` invalid field or the genre or director does not exist, `401` not logged in.

## PUT /api/movies/:movieId

Replaces a movie. **Requires authentication, and you must be the owner.** Send all required fields (same as POST). Fields you leave out go back to their defaults.

Response `200`: `{ "message": "Movie updated successfully", "movie": { ... } }`

Errors: `400`, `401`, `403` not your movie, `404`.

## PATCH /api/movies/:movieId

Changes only the fields you send. **Requires authentication, and you must be the owner.**

```json
{ "rating": 9 }
```

Response `200`: `{ "message": "Movie updated successfully", "movie": { ... } }`

Errors: `400` (including when no known field is sent), `401`, `403`, `404`.

## DELETE /api/movies/:movieId

Deletes a movie, together with its cast entries and reviews. **Requires authentication, and you must be the owner.** No request body.

Response `200`: `{ "message": "Movie deleted successfully", "movie": { ... } }`

Errors: `401`, `403`, `404`.

---

## Genres

A category such as Action or Drama. Every movie points to one genre with `genreId`.

| Method | URL | Token needed |
|--------|-----|--------------|
| GET | `/api/genres` | no |
| GET | `/api/genres/:id` | no |
| POST | `/api/genres` | yes |
| PUT | `/api/genres/:id` | yes |
| PATCH | `/api/genres/:id` | yes |
| DELETE | `/api/genres/:id` | yes |

Fields:

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| genreName | text | yes | must be unique (not case sensitive) |
| description | text | no | |

**Create**: `POST /api/genres`

```json
{ "genreName": "Action", "description": "Fast-paced movies with fights and chases" }
```

Response `201`: `{ "message": "... created successfully", "genre": { ... } }`

Example record as returned by `GET`:

```json
{ "genreId": 1, "genreName": "Action", "description": "Fast-paced movies with fights and chases", "docId": "1" }
```

**Replace**: `PUT /api/genres/:id`. Send `genreName` (and optionally `description`).

**Change some fields**: `PATCH /api/genres/:id`

```json
{ "description": "Updated description" }
```

**Delete**: `DELETE /api/genres/:id`. Returns `409` if any movie still uses this genre.

Errors: `400` missing or invalid field, `401` not logged in, `404` genre not found, `409` that genre name already exists, or the genre is still used by a movie.

---

## Directors

A movie's director. Every movie points to one director with `directorId`.

| Method | URL | Token needed |
|--------|-----|--------------|
| GET | `/api/directors` | no |
| GET | `/api/directors/:id` | no |
| POST | `/api/directors` | yes |
| PUT | `/api/directors/:id` | yes |
| PATCH | `/api/directors/:id` | yes |
| DELETE | `/api/directors/:id` | yes |

Fields:

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| firstName | text | yes | |
| lastName | text | yes | |
| nationality | text | yes | |
| birthyear | whole number | yes | 1850 to 2100 |
| photoURL | web link or image | no | `http` / `https` link |

**Create**: `POST /api/directors`

```json
{
  "firstName": "Christopher",
  "lastName": "Nolan",
  "nationality": "British-American",
  "birthyear": 1970,
  "photoURL": "https://example.com/nolan.jpg"
}
```

Response `201`: `{ "message": "... created successfully", "director": { ... } }`

Example record as returned by `GET`:

```json
{ "directorId": 1, "firstName": "Christopher", "lastName": "Nolan", "nationality": "British-American", "birthyear": 1970, "photoURL": "", "docId": "1" }
```

**Replace**: `PUT /api/directors/:id`. Send all four required fields.

**Change some fields**: `PATCH /api/directors/:id`

```json
{ "nationality": "British" }
```

**Delete**: `DELETE /api/directors/:id`. Returns `409` if any movie still uses this director.

Errors: `400` missing or invalid field, `401` not logged in, `404` director not found, `409` a director with the same first and last name already exists, or the director is still used by a movie.

---

## Actors

A person who can be added to the cast of movies. It has the same fields and rules as directors.

| Method | URL | Token needed |
|--------|-----|--------------|
| GET | `/api/actors` | no |
| GET | `/api/actors/:id` | no |
| POST | `/api/actors` | yes |
| PUT | `/api/actors/:id` | yes |
| PATCH | `/api/actors/:id` | yes |
| DELETE | `/api/actors/:id` | yes |

Fields:

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| firstName | text | yes | |
| lastName | text | yes | |
| nationality | text | yes | |
| birthyear | whole number | yes | 1850 to 2100 |
| photoURL | web link or image | no | `http` / `https` link |

**Create**: `POST /api/actors`

```json
{
  "firstName": "Leonardo",
  "lastName": "DiCaprio",
  "nationality": "American",
  "birthyear": 1974
}
```

Response `201`: `{ "message": "... created successfully", "actor": { ... } }`

Example record as returned by `GET`:

```json
{ "actorId": 1, "firstName": "Leonardo", "lastName": "DiCaprio", "nationality": "American", "birthyear": 1974, "photoURL": "", "docId": "1" }
```

**Replace**: `PUT /api/actors/:id`. Send all four required fields.

**Change some fields**: `PATCH /api/actors/:id`

```json
{ "photoURL": "https://example.com/leo.jpg" }
```

**Delete**: `DELETE /api/actors/:id`. Returns `409` if the actor is still in the cast of a movie. Remove them from the cast first.

Errors: `400` missing or invalid field, `401` not logged in, `404` actor not found, `409` an actor with the same first and last name already exists, or the actor is still in a cast.

---

## Cast (movie actors)

Links one actor to one movie, with the character they play. This is the `movieActors` collection. You can also read one movie's cast with `GET /api/movies/:movieId/cast`.

Only the user who added the movie can add, change or remove its cast (`403` for anyone else).

| Method | URL | Token needed |
|--------|-----|--------------|
| GET | `/api/cast` | no |
| GET | `/api/cast/:id` | no |
| POST | `/api/cast` | yes |
| PUT | `/api/cast/:id` | yes |
| PATCH | `/api/cast/:id` | yes |
| DELETE | `/api/cast/:id` | yes |

Fields:

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| movieId | number | yes | must be an existing movie |
| actorId | number | yes | must be an existing actor |
| characterName | text | yes | |

Optional query parameters on the list: `movieId`, `actorId`. For example `GET /api/cast?movieId=27`.

**Create**: `POST /api/cast`

```json
{ "movieId": 27, "actorId": 1, "characterName": "Cobb" }
```

Response `201`: `{ "message": "... created successfully", "cast": { ... } }`

Example record as returned by `GET`:

```json
{ "movieActorId": 1, "movieId": 27, "actorId": 1, "characterName": "Cobb", "docId": "1" }
```

**Replace**: `PUT /api/cast/:id`. Only `characterName` can change. The movie and actor of an entry stay fixed (delete the entry and add a new one to change them).

**Change some fields**: `PATCH /api/cast/:id`

```json
{ "characterName": "Dom Cobb" }
```

**Delete**: `DELETE /api/cast/:id`. Removes the actor from that movie only. The actor and the movie stay.

Errors: `400` missing or invalid field, or the movie or actor does not exist, `401` not logged in, `403` the movie belongs to another user, `404` entry not found, `409` that actor is already in this movie's cast.

---

## Reviews

A rating and comment for a movie. You can also read one movie's reviews with `GET /api/movies/:movieId/reviews`.

Any logged-in user can post a review. The date is added automatically.

| Method | URL | Token needed |
|--------|-----|--------------|
| GET | `/api/reviews` | no |
| GET | `/api/reviews/:id` | no |
| POST | `/api/reviews` | yes |
| PUT | `/api/reviews/:id` | yes |
| PATCH | `/api/reviews/:id` | yes |
| DELETE | `/api/reviews/:id` | yes |

Fields:

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| movieId | number | yes | must be an existing movie |
| reviewerName | text | yes | |
| rating | whole number | yes | 1 to 10 |
| comment | text | no | |

Optional query parameter on the list: `movieId`. For example `GET /api/reviews?movieId=27`.

**Create**: `POST /api/reviews`

```json
{ "movieId": 27, "reviewerName": "Paul", "rating": 9, "comment": "Great movie!" }
```

Response `201`: `{ "message": "... created successfully", "review": { ... } }`

Example record as returned by `GET`:

```json
{ "reviewId": 1, "movieId": 27, "reviewerName": "Paul", "rating": 9, "comment": "Great movie!", "reviewDate": "2026-12-10T12:00:00.000Z", "docId": "1" }
```

**Replace**: `PUT /api/reviews/:id`. Send `movieId`, `reviewerName` and `rating`. The review stays attached to its movie; `reviewerName`, `rating` and `comment` can change.

**Change some fields**: `PATCH /api/reviews/:id`

```json
{ "rating": 7 }
```

**Delete**: `DELETE /api/reviews/:id`. Deleting a movie also deletes its reviews.

Errors: `400` missing or invalid field, or the movie does not exist, `401` not logged in, `404` review not found.

---

## Admin endpoints

Both need a token and no request body.

- `POST /api/admin/migrate-legacy`: gives old movies (marked `"legacy": true`) a numbered `movieId` and the current field names.
- `POST /api/admin/remove-duplicates`: removes duplicate records. It never removes movies owned by other users.

## Trying it in Postman

1. Send `POST /api/auth/login` and copy the `idToken`.
2. For any request that changes data, open the Authorization tab, choose Bearer Token and paste the token.
3. For `POST`, `PUT` and `PATCH`, set Body to raw, JSON.
