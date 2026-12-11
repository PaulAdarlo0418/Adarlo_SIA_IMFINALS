const HttpError = require('../utils/HttpError');

// Logs in through Firebase's sign-in service and returns the token the other requests need
// (the website does the same thing in the browser; this lets Postman do it in one request).
const LOGIN_URL = 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword';

const login = async (req, res) => {
  const key = process.env.FIREBASE_API_KEY;
  if (!key) throw new HttpError(500, 'FIREBASE_API_KEY is not set. Add it to the .env file and restart the API.');

  const { email, password } = req.body || {};
  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    throw new HttpError(400, 'Email and password are required.');
  }

  const r = await fetch(`${LOGIN_URL}?key=${key}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), password, returnSecureToken: true }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const code = data.error?.message || '';
    if (/EMAIL_NOT_FOUND|INVALID_PASSWORD|INVALID_LOGIN_CREDENTIALS|INVALID_EMAIL|USER_DISABLED/.test(code)) {
      throw new HttpError(401, 'Wrong email or password.');
    }
    throw new HttpError(502, `Login failed (${code || r.status}).`);
  }

  res.json({
    message: 'Login successful',
    email: data.email,
    idToken: data.idToken,
    refreshToken: data.refreshToken,
    expiresIn: Number(data.expiresIn),
  });
};

module.exports = { login };
