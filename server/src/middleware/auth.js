import jwt from 'jsonwebtoken';
import { db } from '../db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'studyvault-local-dev-secret-key-2026';

export function signToken(user) {
  return jwt.sign({ userId: user.id, email: user.email, fullName: user.full_name }, JWT_SECRET, {
    expiresIn: '7d',
  });
}

export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  let token = null;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7);
  } else if (typeof req.query.token === 'string' && req.query.token) {
    token = req.query.token;
  }

  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.userId = payload.userId;
    req.userEmail = payload.email;

    // Ensure user row exists (prevents FOREIGN KEY constraint failed after serverless /tmp cold starts)
    const existing = db.prepare(`SELECT id FROM users WHERE id = ?`).get(payload.userId);
    if (!existing && payload.email) {
      const byEmail = db.prepare(`SELECT id FROM users WHERE email = ?`).get(String(payload.email).toLowerCase());
      if (byEmail) {
        req.userId = byEmail.id;
      } else {
        db.prepare(`
          INSERT INTO users (id, email, password_hash, full_name, college_name, course_branch, current_semester)
          VALUES (?, ?, ?, ?, '', '', 1)
        `).run(
          payload.userId,
          String(payload.email).toLowerCase(),
          'jwt-restored',
          payload.fullName || String(payload.email).split('@')[0]
        );
      }
    }

    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}
