const jwt = require('jsonwebtoken');

exports.sign = (u) =>
  jwt.sign(
    { id: u._id.toString(), name: u.name, email: u.email, role: u.role },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

// Returns the logged-in user from the Authorization header, or null
exports.getUser = (req) => {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  try { return jwt.verify(token, process.env.JWT_SECRET); } catch { return null; }
};
