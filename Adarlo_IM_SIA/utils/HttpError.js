// An error that carries the HTTP status code to send back (400 bad input, 404 not found, ...)
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = HttpError;
