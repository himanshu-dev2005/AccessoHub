const jwt = require('jsonwebtoken');

const mongoose = require('../../../db');
const {
  DEFAULT_ADMIN_ID,
  DEFAULT_ADMIN_PROFILE,
  getJwtSecret,
  isDefaultAdminTokenRevoked,
} = require('./defaultAdminAuth');

const isValidAuthToken = async (req, res, next, { userModel, jwtSecret = 'JWT_SECRET' }) => {
  try {
    const authHeader = req.headers['authorization'];
    const rawToken = authHeader && authHeader.split(' ')[1];
    const token =
      rawToken && rawToken !== 'undefined' && rawToken !== 'null' ? rawToken.trim() : null;

    if (!token)
      return res.status(401).json({
        success: false,
        result: null,
        message: 'No authentication token, authorization denied.',
        jwtExpired: true,
      });

    const verified = jwt.verify(token, getJwtSecret(jwtSecret));

    if (!verified)
      return res.status(401).json({
        success: false,
        result: null,
        message: 'Token verification failed, authorization denied.',
        jwtExpired: true,
      });

    if (verified.id === DEFAULT_ADMIN_ID && verified.isDefaultAdmin) {
      if (isDefaultAdminTokenRevoked(token)) {
        return res.status(401).json({
          success: false,
          result: null,
          message: 'User is already logout try to login, authorization denied.',
          jwtExpired: true,
        });
      }
      req[userModel.toLowerCase()] = { ...DEFAULT_ADMIN_PROFILE };
      return next();
    }

    const UserPassword = mongoose.model(userModel + 'Password');
    const User = mongoose.model(userModel);

    const userPasswordPromise = UserPassword.findOne({ user: verified.id, removed: false });
    const userPromise = User.findOne({ _id: verified.id, removed: false });

    const [user, userPassword] = await Promise.all([userPromise, userPasswordPromise]);

    if (!user)
      return res.status(401).json({
        success: false,
        result: null,
        message: "User doens't Exist, authorization denied.",
        jwtExpired: true,
      });

    const { loggedSessions } = userPassword;

    if (!loggedSessions.includes(token))
      return res.status(401).json({
        success: false,
        result: null,
        message: 'User is already logout try to login, authorization denied.',
        jwtExpired: true,
      });

    req[userModel.toLowerCase()] = user;
    next();
  } catch (error) {
    const isJwtError =
      error.name === 'JsonWebTokenError' ||
      error.name === 'TokenExpiredError' ||
      error.name === 'NotBeforeError';

    return res.status(isJwtError ? 401 : 500).json({
      success: false,
      result: null,
      message: error.message,
      error: error,
      controller: 'isValidAuthToken',
      jwtExpired: true,
    });
  }
};

module.exports = isValidAuthToken;
