const auth = require('../configuration/firebaseAuth');
const HttpError = require('../utils/HttpError');

// Only logged-in users may create, edit or delete. The website sends the Firebase login token as
//   Authorization: Bearer <token>
// and we ask Firebase whether it is real. Reading (GET) stays public.
module.exports = async (req, res, next) => {
  if (req.user) return next(); // already checked by optionalAuth
  const match = (req.headers.authorization || '').match(/^Bearer (.+)$/i);
  if (!match) throw new HttpError(401, 'Please log in to make changes.');
  try {
    req.user = await auth.verifyIdToken(match[1]);
  } catch {
    throw new HttpError(401, 'Your login is invalid or has expired. Please log in again.');
  }
  next();
};
