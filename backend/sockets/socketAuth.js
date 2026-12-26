import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import User from '../models/User.js';

export async function socketAuthMiddleware(socket, next) {
  try {
    const token =
      socket.handshake.auth?.token ||
      (socket.handshake.headers?.authorization?.startsWith('Bearer ')
        ? socket.handshake.headers.authorization.slice(7).trim()
        : null);

    if (!token) {
      socket.user = null;
      return next();
    }

    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
    const user = await User.findById(decoded.sub);
    if (!user) {
      socket.user = null;
      return next();
    }

    socket.user = {
      userId: user._id.toString(),
      role: user.role,
      fullName: user.fullName,
    };
    return next();
  } catch {
    return next(new Error('Invalid or expired socket token'));
  }
}
