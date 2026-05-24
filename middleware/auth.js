'use strict';

function requireAuth(req, res, next) {
  if (req.session && req.session.adminId) return next();
  res.redirect('/auth/login?next=' + encodeURIComponent(req.originalUrl));
}

module.exports = { requireAuth };
