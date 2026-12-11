// Firebase Admin Auth: used to check the login token that the website sends with every change request
require("./firebaseConfig"); // makes sure the Admin app is initialised first
const { getAuth } = require("firebase-admin/auth");

module.exports = getAuth();
