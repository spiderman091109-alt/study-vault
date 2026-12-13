import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { ensureDemoAccount, seedUserData } from '../seed.js';

const router = Router();

function formatUser(row) {
  if (!row) return null;
  const storageRow = db
    .prepare(`SELECT COALESCE(SUM(file_size), 0) AS used FROM documents WHERE user_id = ?`)
    .get(row.id);
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    collegeName: row.college_name,
    courseBranch: row.course_branch,
    currentSemester: row.current_semester,
    avatarUrl: row.avatar_url,
    theme: row.theme,
    storageUsedBytes: Number(storageRow?.used || 0),
    storageLimitBytes: 500 * 1024 * 1024, // 500 MB per student
    createdAt: row.created_at,
  };
}

router.post('/register', (req, res) => {
  const {
    email,
    password,
    fullName = 'Student',
    collegeName = '',
    courseBranch = '',
    currentSemester = 1,
    seedStarter = false,
  } = req.body || {};

  if (!email || !password || password.length < 6) {
    return res.status(400).json({ error: 'Valid email and password (min 6 chars) are required.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const id = uuidv4();
  const hash = bcrypt.hashSync(password, 10);

  db.prepare(`
    INSERT INTO users (id, email, password_hash, full_name, college_name, course_branch, current_semester)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    normalizedEmail,
    hash,
    String(fullName).trim() || 'Student',
    String(collegeName).trim(),
    String(courseBranch).trim(),
    Number(currentSemester) || 1
  );

  if (seedStarter) {
    seedUserData(id);
  }

  const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(id);
  const token = signToken(user);
  res.status(201).json({ token, user: formatUser(user) });
});

router.post('/login', (req, res) => {
  const { fullName, name, email, password } = req.body || {};
  const identifier = String(fullName || name || email || '').trim();
  if (!identifier || !password) {
    return res.status(400).json({ error: 'Name and password are required.' });
  }

  const normalized = identifier.toLowerCase();
  const candidates = db
    .prepare(`SELECT * FROM users WHERE LOWER(full_name) = ? OR LOWER(email) = ?`)
    .all(normalized, normalized);

  const user = candidates.find((u) => bcrypt.compareSync(password, u.password_hash));
  if (!user) {
    return res.status(401).json({ error: 'Invalid name or password.' });
  }

  const token = signToken(user);
  res.json({ token, user: formatUser(user) });
});

router.post('/demo', (_req, res) => {
  ensureDemoAccount();
  const user = db.prepare(`SELECT * FROM users WHERE email = ?`).get('demo@studyvault.edu');
  const token = signToken(user);
  res.json({ token, user: formatUser(user) });
});

router.post('/google', (req, res) => {
  const { email, fullName = 'Google Student', avatarUrl = '' } = req.body || {};
  if (!email || !String(email).includes('@')) {
    return res.status(400).json({ error: 'Valid Google email is required.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  let user = db.prepare(`SELECT * FROM users WHERE email = ?`).get(normalizedEmail);

  if (!user) {
    const id = uuidv4();
    const randomHash = bcrypt.hashSync(uuidv4(), 10);
    db.prepare(`
      INSERT INTO users (id, email, password_hash, full_name, college_name, course_branch, current_semester, avatar_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      normalizedEmail,
      randomHash,
      String(fullName).trim() || normalizedEmail.split('@')[0],
      '',
      '',
      1,
      avatarUrl
    );
    user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(id);
  }

  const token = signToken(user);
  res.json({ token, user: formatUser(user) });
});

router.get('/me', requireAuth, (req, res) => {
  const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user: formatUser(user) });
});

router.patch('/profile', requireAuth, (req, res) => {
  const { fullName, collegeName, courseBranch, currentSemester, avatarUrl, theme } = req.body || {};
  const existing = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.userId);
  if (!existing) return res.status(404).json({ error: 'User not found' });

  db.prepare(`
    UPDATE users
    SET full_name = ?,
        college_name = ?,
        course_branch = ?,
        current_semester = ?,
        avatar_url = ?,
        theme = ?
    WHERE id = ?
  `).run(
    fullName !== undefined ? String(fullName).trim() : existing.full_name,
    collegeName !== undefined ? String(collegeName).trim() : existing.college_name,
    courseBranch !== undefined ? String(courseBranch).trim() : existing.course_branch,
    currentSemester !== undefined ? Number(currentSemester) : existing.current_semester,
    avatarUrl !== undefined ? String(avatarUrl) : existing.avatar_url,
    theme === 'dark' || theme === 'light' ? theme : existing.theme,
    req.userId
  );

  const updated = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.userId);
  res.json({ user: formatUser(updated) });
});

export default router;
