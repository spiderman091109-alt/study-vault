import { Router } from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import { db, uploadsDir } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const dir = path.join(uploadsDir, req.userId);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${uuidv4()}-${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024, files: 10 }, // 25MB per file, up to 10 files
});

function formatDoc(row) {
  let tags = [];
  try {
    tags = JSON.parse(row.tags || '[]');
  } catch {
    tags = [];
  }
  return {
    id: row.id,
    subjectId: row.subject_id,
    subjectName: row.subject_name || 'General',
    subjectCode: row.subject_code || '',
    subjectColor: row.subject_color || '#3B82F6',
    unitId: row.unit_id,
    unitNumber: row.unit_number || null,
    unitTitle: row.unit_title || null,
    title: row.title,
    description: row.description,
    category: row.category,
    tags,
    fileName: row.file_name,
    mimeType: row.mime_type,
    fileSize: Number(row.file_size || 0),
    isBookmarked: Boolean(row.is_bookmarked),
    isCompleted: Boolean(row.is_completed),
    inRevisionList: Boolean(row.in_revision_list),
    lastViewedAt: row.last_viewed_at,
    createdAt: row.created_at,
  };
}

const BASE_SELECT = `
  SELECT d.*,
         s.name AS subject_name,
         s.code AS subject_code,
         s.color AS subject_color,
         u.unit_number AS unit_number,
         u.title AS unit_title
  FROM documents d
  LEFT JOIN subjects s ON d.subject_id = s.id
  LEFT JOIN units u ON d.unit_id = u.id
`;

router.get('/', (req, res) => {
  const { search, subjectId, unitId, category, bookmarked, inRevision, midtermOnly, sort } = req.query;

  const conditions = ['d.user_id = ?'];
  const params = [req.userId];

  if (subjectId && subjectId !== 'all') {
    conditions.push('d.subject_id = ?');
    params.push(subjectId);
  }
  if (unitId && unitId !== 'all') {
    conditions.push('d.unit_id = ?');
    params.push(unitId);
  }
  if (category && category !== 'all') {
    conditions.push('d.category = ?');
    params.push(category);
  }
  if (bookmarked === 'true') {
    conditions.push('d.is_bookmarked = 1');
  }
  if (inRevision === 'true') {
    conditions.push('d.in_revision_list = 1');
  }
  if (midtermOnly === 'true') {
    conditions.push(`(d.category IN ('Midterm Question Papers', 'Important Questions', 'Previous Year Papers') OR d.tags LIKE '%midterm%')`);
  }
  if (search && String(search).trim()) {
    const q = `%${String(search).trim().toLowerCase()}%`;
    conditions.push(`(
      LOWER(d.title) LIKE ? OR
      LOWER(d.description) LIKE ? OR
      LOWER(d.category) LIKE ? OR
      LOWER(d.tags) LIKE ? OR
      LOWER(COALESCE(s.name, '')) LIKE ? OR
      LOWER(COALESCE(s.code, '')) LIKE ? OR
      LOWER(COALESCE(u.title, '')) LIKE ? OR
      CAST(COALESCE(u.unit_number, '') AS TEXT) LIKE ?
    )`);
    params.push(q, q, q, q, q, q, q, q);
  }

  let orderBy = 'd.created_at DESC';
  if (sort === 'date_asc') orderBy = 'd.created_at ASC';
  else if (sort === 'subject') orderBy = 'COALESCE(s.name, "zzz") ASC, d.created_at DESC';
  else if (sort === 'category') orderBy = 'd.category ASC, d.created_at DESC';
  else if (sort === 'title') orderBy = 'LOWER(d.title) ASC';
  else if (sort === 'viewed') orderBy = 'COALESCE(d.last_viewed_at, d.created_at) DESC';

  const sql = `${BASE_SELECT} WHERE ${conditions.join(' AND ')} ORDER BY ${orderBy}`;
  const rows = db.prepare(sql).all(...params);
  res.json({ documents: rows.map(formatDoc) });
});

router.post('/upload', upload.array('files', 10), (req, res) => {
  const files = req.files || [];
  if (files.length === 0) {
    return res.status(400).json({ error: 'Please attach at least one file.' });
  }

  const {
    title,
    description = '',
    subjectId = null,
    unitId = null,
    category = 'Class Notes',
    tags = '[]',
    inRevisionList = 'false',
  } = req.body || {};

  // Verify ownership of subject & unit if provided
  let validSubjectId = null;
  if (subjectId && subjectId !== 'none') {
    const subj = db.prepare(`SELECT id FROM subjects WHERE id = ? AND user_id = ?`).get(subjectId, req.userId);
    if (!subj) return res.status(403).json({ error: 'Invalid subject' });
    validSubjectId = subj.id;
  }

  let validUnitId = null;
  if (unitId && unitId !== 'none') {
    const unit = db.prepare(`SELECT id FROM units WHERE id = ? AND user_id = ?`).get(unitId, req.userId);
    if (!unit) return res.status(403).json({ error: 'Invalid unit' });
    validUnitId = unit.id;
  }

  let parsedTags = [];
  try {
    parsedTags = Array.isArray(tags) ? tags : JSON.parse(tags);
  } catch {
    parsedTags = String(tags)
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
  }

  const insertStmt = db.prepare(`
    INSERT INTO documents (
      id, user_id, subject_id, unit_id, title, description, category, tags,
      file_name, file_path, mime_type, file_size, in_revision_list
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const createdIds = [];
  files.forEach((file, idx) => {
    const id = uuidv4();
    const docTitle =
      files.length === 1 && title && String(title).trim()
        ? String(title).trim()
        : file.originalname.replace(/\.[^/.]+$/, '');

    insertStmt.run(
      id,
      req.userId,
      validSubjectId,
      validUnitId,
      files.length > 1 && title && String(title).trim() ? `${String(title).trim()} (${idx + 1})` : docTitle,
      String(description).trim(),
      category,
      JSON.stringify(parsedTags),
      file.originalname,
      file.filename,
      file.mimetype || 'application/pdf',
      file.size,
      inRevisionList === 'true' || category === 'Midterm Question Papers' ? 1 : 0
    );
    createdIds.push(id);
  });

  if (validSubjectId) {
    db.prepare(`UPDATE subjects SET last_accessed_at = datetime('now') WHERE id = ?`).run(validSubjectId);
  }

  const placeholders = createdIds.map(() => '?').join(',');
  const createdDocs = db.prepare(`${BASE_SELECT} WHERE d.id IN (${placeholders})`).all(...createdIds);
  res.status(201).json({ documents: createdDocs.map(formatDoc) });
});

router.get('/:id/file', (req, res) => {
  const doc = db
    .prepare(`SELECT * FROM documents WHERE id = ? AND user_id = ?`)
    .get(req.params.id, req.userId);
  if (!doc) return res.status(404).json({ error: 'Document not found' });

  const fullPath = path.join(uploadsDir, req.userId, doc.file_path);
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'File missing from storage' });
  }

  if (req.query.view === '1') {
    db.prepare(`UPDATE documents SET last_viewed_at = datetime('now') WHERE id = ?`).run(doc.id);
    if (doc.subject_id) {
      db.prepare(`UPDATE subjects SET last_accessed_at = datetime('now') WHERE id = ?`).run(doc.subject_id);
    }
  }

  const disposition = req.query.download === '1' ? 'attachment' : 'inline';
  res.setHeader('Content-Type', doc.mime_type || 'application/pdf');
  res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(doc.file_name)}"`);
  fs.createReadStream(fullPath).pipe(res);
});

router.patch('/:id', (req, res) => {
  const existing = db
    .prepare(`SELECT * FROM documents WHERE id = ? AND user_id = ?`)
    .get(req.params.id, req.userId);
  if (!existing) return res.status(404).json({ error: 'Document not found' });

  const {
    title,
    description,
    category,
    subjectId,
    unitId,
    tags,
    isBookmarked,
    isCompleted,
    inRevisionList,
  } = req.body || {};

  let nextTags = existing.tags;
  if (tags !== undefined) {
    nextTags = JSON.stringify(
      Array.isArray(tags)
        ? tags
        : String(tags)
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
    );
  }

  db.prepare(`
    UPDATE documents
    SET title = ?,
        description = ?,
        category = ?,
        subject_id = ?,
        unit_id = ?,
        tags = ?,
        is_bookmarked = ?,
        is_completed = ?,
        in_revision_list = ?
    WHERE id = ? AND user_id = ?
  `).run(
    title !== undefined ? String(title).trim() : existing.title,
    description !== undefined ? String(description).trim() : existing.description,
    category !== undefined ? category : existing.category,
    subjectId !== undefined ? (subjectId || null) : existing.subject_id,
    unitId !== undefined ? (unitId || null) : existing.unit_id,
    nextTags,
    isBookmarked !== undefined ? (isBookmarked ? 1 : 0) : existing.is_bookmarked,
    isCompleted !== undefined ? (isCompleted ? 1 : 0) : existing.is_completed,
    inRevisionList !== undefined ? (inRevisionList ? 1 : 0) : existing.in_revision_list,
    req.params.id,
    req.userId
  );

  const updated = db.prepare(`${BASE_SELECT} WHERE d.id = ?`).get(req.params.id);
  res.json({ document: formatDoc(updated) });
});

router.delete('/:id', (req, res) => {
  const doc = db
    .prepare(`SELECT * FROM documents WHERE id = ? AND user_id = ?`)
    .get(req.params.id, req.userId);
  if (!doc) return res.status(404).json({ error: 'Document not found' });

  const fullPath = path.join(uploadsDir, req.userId, doc.file_path);
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }

  db.prepare(`DELETE FROM documents WHERE id = ? AND user_id = ?`).run(req.params.id, req.userId);
  res.json({ success: true });
});

export default router;
