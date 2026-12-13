import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

function enrichSubject(subj) {
  const units = db
    .prepare(`SELECT * FROM units WHERE subject_id = ? AND user_id = ? ORDER BY unit_number ASC`)
    .all(subj.id, subj.user_id)
    .map((u) => ({
      id: u.id,
      subjectId: u.subject_id,
      unitNumber: u.unit_number,
      title: u.title,
      isCompleted: Boolean(u.is_completed),
      createdAt: u.created_at,
    }));

  const docStats = db
    .prepare(
      `SELECT
        COUNT(*) AS totalDocs,
        SUM(CASE WHEN is_completed = 1 THEN 1 ELSE 0 END) AS completedDocs,
        SUM(CASE WHEN category = 'Midterm Question Papers' THEN 1 ELSE 0 END) AS midtermDocs
       FROM documents WHERE subject_id = ? AND user_id = ?`
    )
    .get(subj.id, subj.user_id);

  return {
    id: subj.id,
    name: subj.name,
    code: subj.code,
    semester: subj.semester,
    color: subj.color,
    description: subj.description,
    lastAccessedAt: subj.last_accessed_at,
    createdAt: subj.created_at,
    units,
    totalDocs: Number(docStats?.totalDocs || 0),
    completedDocs: Number(docStats?.completedDocs || 0),
    midtermDocs: Number(docStats?.midtermDocs || 0),
  };
}

router.get('/', (req, res) => {
  const rows = db
    .prepare(`SELECT * FROM subjects WHERE user_id = ? ORDER BY created_at ASC`)
    .all(req.userId);
  res.json({ subjects: rows.map(enrichSubject) });
});

router.get('/:id', (req, res) => {
  const subj = db
    .prepare(`SELECT * FROM subjects WHERE id = ? AND user_id = ?`)
    .get(req.params.id, req.userId);
  if (!subj) return res.status(404).json({ error: 'Subject not found' });

  db.prepare(`UPDATE subjects SET last_accessed_at = datetime('now') WHERE id = ?`).run(subj.id);
  const refreshed = db.prepare(`SELECT * FROM subjects WHERE id = ?`).get(subj.id);
  res.json({ subject: enrichSubject(refreshed) });
});

router.post('/', (req, res) => {
  const { name, code, semester = 3, color = '#3B82F6', description = '', units = [] } = req.body || {};
  if (!name || !code) {
    return res.status(400).json({ error: 'Subject name and code are required.' });
  }

  const id = uuidv4();
  db.prepare(`
    INSERT INTO subjects (id, user_id, name, code, semester, color, description)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.userId, String(name).trim(), String(code).trim().toUpperCase(), Number(semester) || 1, color, String(description).trim());

  if (Array.isArray(units) && units.length > 0) {
    const insertUnit = db.prepare(`
      INSERT INTO units (id, user_id, subject_id, unit_number, title, is_completed)
      VALUES (?, ?, ?, ?, ?, 0)
    `);
    units.forEach((u, idx) => {
      if (u && u.title) {
        insertUnit.run(uuidv4(), req.userId, id, Number(u.unitNumber) || idx + 1, String(u.title).trim());
      }
    });
  }

  const created = db.prepare(`SELECT * FROM subjects WHERE id = ?`).get(id);
  res.status(201).json({ subject: enrichSubject(created) });
});

router.patch('/:id', (req, res) => {
  const existing = db
    .prepare(`SELECT * FROM subjects WHERE id = ? AND user_id = ?`)
    .get(req.params.id, req.userId);
  if (!existing) return res.status(404).json({ error: 'Subject not found' });

  const { name, code, semester, color, description } = req.body || {};
  db.prepare(`
    UPDATE subjects
    SET name = ?, code = ?, semester = ?, color = ?, description = ?
    WHERE id = ? AND user_id = ?
  `).run(
    name !== undefined ? String(name).trim() : existing.name,
    code !== undefined ? String(code).trim().toUpperCase() : existing.code,
    semester !== undefined ? Number(semester) : existing.semester,
    color !== undefined ? color : existing.color,
    description !== undefined ? String(description).trim() : existing.description,
    req.params.id,
    req.userId
  );

  const updated = db.prepare(`SELECT * FROM subjects WHERE id = ?`).get(req.params.id);
  res.json({ subject: enrichSubject(updated) });
});

router.delete('/:id', (req, res) => {
  const existing = db
    .prepare(`SELECT id FROM subjects WHERE id = ? AND user_id = ?`)
    .get(req.params.id, req.userId);
  if (!existing) return res.status(404).json({ error: 'Subject not found' });

  db.prepare(`DELETE FROM subjects WHERE id = ? AND user_id = ?`).run(req.params.id, req.userId);
  res.json({ success: true });
});

router.post('/:id/units', (req, res) => {
  const subj = db
    .prepare(`SELECT id FROM subjects WHERE id = ? AND user_id = ?`)
    .get(req.params.id, req.userId);
  if (!subj) return res.status(404).json({ error: 'Subject not found' });

  const { unitNumber, title } = req.body || {};
  if (!title) return res.status(400).json({ error: 'Unit title is required.' });

  const countRow = db
    .prepare(`SELECT COALESCE(MAX(unit_number), 0) AS maxNum FROM units WHERE subject_id = ?`)
    .get(req.params.id);
  const num = unitNumber ? Number(unitNumber) : Number(countRow.maxNum) + 1;
  const uid = uuidv4();

  db.prepare(`
    INSERT INTO units (id, user_id, subject_id, unit_number, title, is_completed)
    VALUES (?, ?, ?, ?, ?, 0)
  `).run(uid, req.userId, req.params.id, num, String(title).trim());

  const unit = db.prepare(`SELECT * FROM units WHERE id = ?`).get(uid);
  res.status(201).json({
    unit: {
      id: unit.id,
      subjectId: unit.subject_id,
      unitNumber: unit.unit_number,
      title: unit.title,
      isCompleted: Boolean(unit.is_completed),
      createdAt: unit.created_at,
    },
  });
});

router.patch('/:id/units/:unitId', (req, res) => {
  const unit = db
    .prepare(`SELECT * FROM units WHERE id = ? AND subject_id = ? AND user_id = ?`)
    .get(req.params.unitId, req.params.id, req.userId);
  if (!unit) return res.status(404).json({ error: 'Unit not found' });

  const { title, unitNumber, isCompleted } = req.body || {};
  db.prepare(`
    UPDATE units SET title = ?, unit_number = ?, is_completed = ?
    WHERE id = ? AND user_id = ?
  `).run(
    title !== undefined ? String(title).trim() : unit.title,
    unitNumber !== undefined ? Number(unitNumber) : unit.unit_number,
    isCompleted !== undefined ? (isCompleted ? 1 : 0) : unit.is_completed,
    req.params.unitId,
    req.userId
  );

  const updated = db.prepare(`SELECT * FROM units WHERE id = ?`).get(req.params.unitId);
  res.json({
    unit: {
      id: updated.id,
      subjectId: updated.subject_id,
      unitNumber: updated.unit_number,
      title: updated.title,
      isCompleted: Boolean(updated.is_completed),
      createdAt: updated.created_at,
    },
  });
});

router.delete('/:id/units/:unitId', (req, res) => {
  const unit = db
    .prepare(`SELECT id FROM units WHERE id = ? AND subject_id = ? AND user_id = ?`)
    .get(req.params.unitId, req.params.id, req.userId);
  if (!unit) return res.status(404).json({ error: 'Unit not found' });

  db.prepare(`DELETE FROM units WHERE id = ? AND user_id = ?`).run(req.params.unitId, req.userId);
  res.json({ success: true });
});

export default router;
