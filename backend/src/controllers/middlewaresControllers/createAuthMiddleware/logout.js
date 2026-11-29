const jwt = require('jsonwebtoken');
const mongoose = require('../../../db');
const { DEFAULT_ADMIN_ID, getJwtSecret, revokeDefaultAdminToken } = require('./defaultAdminAuth');

const logout = async (req, res, { userModel }) => {
  const authHeader = req.headers['authorization'];
  const rawToken = authHeader && authHeader.split(' ')[1];
  const token =
    rawToken && rawToken !== 'undefined' && rawToken !== 'null' ? rawToken.trim() : null;

  let verified = null;
  if (token) {
    try {
      verified = jwt.verify(token, getJwtSecret('JWT_SECRET'));
    } catch {
      verified = null;
    }
  }

  if (verified?.id === DEFAULT_ADMIN_ID) {
    revokeDefaultAdminToken(token);
  } else if (verified?.id) {
    const UserPassword = mongoose.model(userModel + 'Password');
    await UserPassword.findOneAndUpdate(
      { user: verified.id },
      { $pull: { loggedSessions: token } },
      { new: true }
    ).exec();
  }

  return res.json({
    success: true,
    result: {},
    message: 'Successfully logout',
  });
};

module.exports = logout;
