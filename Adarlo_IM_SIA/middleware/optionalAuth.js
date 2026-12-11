const auth = require('../configuration/firebaseAuth');

// Reading stays public, but if the website sends a valid login token we remember who is asking
// (req.user), so the API can tell each user which movies they are allowed to edit.
module.exports = async (req, res, next) => {
  const match = (req.headers.authorization || '').match(/^Bearer (.+)$/i);
  if (match) {
    try {
      req.user = await auth.verifyIdToken(match[1]);
    } catch {
      // an invalid or expired token simply counts as "not logged in" here
    }
  }
  next();
};
