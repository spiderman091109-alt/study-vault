import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  const userId = req.userId;

  const docCount = db.prepare(`SELECT COUNT(*) AS count FROM documents WHERE user_id = ?`).get(userId);
  const subjectCount = db.prepare(`SELECT COUNT(*) AS count FROM subjects WHERE user_id = ?`).get(userId);
  const notesCount = db
    .prepare(
      `SELECT COUNT(*) AS count FROM documents
       WHERE user_id = ? AND category IN ('Class Notes', 'Handwritten Notes')`
    )
    .get(userId);

  const unitProgress = db
    .prepare(
      `SELECT COUNT(*) AS total, SUM(CASE WHEN is_completed = 1 THEN 1 ELSE 0 END) AS completed
       FROM units WHERE user_id = ?`
    )
    .get(userId);

  const docProgress = db
    .prepare(
      `SELECT COUNT(*) AS total, SUM(CASE WHEN is_completed = 1 THEN 1 ELSE 0 END) AS completed
       FROM documents WHERE user_id = ?`
    )
    .get(userId);

  const totalItems = Number(unitProgress?.total || 0) + Number(docProgress?.total || 0);
  const completedItems = Number(unitProgress?.completed || 0) + Number(docProgress?.completed || 0);
  const prepProgress = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

  const mapDoc = (r) => ({
    id: r.id,
    subjectId: r.subject_id,
    subjectName: r.subject_name || 'General',
    subjectCode: r.subject_code || '',
    subjectColor: r.subject_color || '#3B82F6',
    unitId: r.unit_id,
    unitNumber: r.unit_number || null,
    unitTitle: r.unit_title || null,
    title: r.title,
    description: r.description,
    category: r.category,
    tags: JSON.parse(r.tags || '[]'),
    fileName: r.file_name,
    mimeType: r.mime_type,
    fileSize: Number(r.file_size || 0),
    isBookmarked: Boolean(r.is_bookmarked),
    isCompleted: Boolean(r.is_completed),
    inRevisionList: Boolean(r.in_revision_list),
    lastViewedAt: r.last_viewed_at,
    createdAt: r.created_at,
  });

  const recentUploads = db
    .prepare(`
      SELECT d.*, s.name AS subject_name, s.code AS subject_code, s.color AS subject_color,
             u.unit_number, u.title AS unit_title
      FROM documents d
      LEFT JOIN subjects s ON d.subject_id = s.id
      LEFT JOIN units u ON d.unit_id = u.id
      WHERE d.user_id = ?
      ORDER BY d.created_at DESC
      LIMIT 5
    `)
    .all(userId)
    .map(mapDoc);

  const recentlyViewed = db
    .prepare(`
      SELECT d.*, s.name AS subject_name, s.code AS subject_code, s.color AS subject_color,
             u.unit_number, u.title AS unit_title
      FROM documents d
      LEFT JOIN subjects s ON d.subject_id = s.id
      LEFT JOIN units u ON d.unit_id = u.id
      WHERE d.user_id = ? AND d.last_viewed_at IS NOT NULL
      ORDER BY d.last_viewed_at DESC
      LIMIT 5
    `)
    .all(userId)
    .map(mapDoc);

  const recentSubjects = db
    .prepare(`
      SELECT s.*,
        (SELECT COUNT(*) FROM documents d WHERE d.subject_id = s.id) AS totalDocs,
        (SELECT COUNT(*) FROM units u WHERE u.subject_id = s.id) AS totalUnits,
        (SELECT COUNT(*) FROM units u WHERE u.subject_id = s.id AND u.is_completed = 1) AS completedUnits
      FROM subjects s
      WHERE s.user_id = ?
      ORDER BY s.last_accessed_at DESC
      LIMIT 4
    `)
    .all(userId)
    .map((s) => ({
      id: s.id,
      name: s.name,
      code: s.code,
      semester: s.semester,
      color: s.color,
      totalDocs: Number(s.totalDocs || 0),
      totalUnits: Number(s.totalUnits || 0),
      completedUnits: Number(s.completedUnits || 0),
      lastAccessedAt: s.last_accessed_at,
    }));

  const upcomingExams = db
    .prepare(`
      SELECT e.*, e.subject_name AS custom_subject_name, s.name AS subject_name, s.code AS subject_code, s.color AS subject_color
      FROM exams e
      LEFT JOIN subjects s ON e.subject_id = s.id
      WHERE e.user_id = ?
      ORDER BY e.exam_date ASC
      LIMIT 6
    `)
    .all(userId)
    .map((e) => ({
      id: e.id,
      subjectId: e.subject_id,
      subjectName: e.subject_name || e.custom_subject_name || 'General',
      subjectCode: e.subject_code || '',
      subjectColor: e.subject_color || '#3B82F6',
      title: e.title,
      examDate: e.exam_date,
      examType: e.exam_type,
    }));

  res.json({
    stats: {
      totalDocuments: Number(docCount?.count || 0),
      totalSubjects: Number(subjectCount?.count || 0),
      totalNotes: Number(notesCount?.count || 0),
      prepProgress,
    },
    recentUploads,
    recentlyViewed,
    recentSubjects,
    upcomingExams,
  });
});

router.post('/exams', (req, res) => {
  const { subjectId = null, subjectName = '', title, examDate, examType = 'Midterm' } = req.body || {};
  if (!title || !examDate) {
    return res.status(400).json({ error: 'Exam title and date are required.' });
  }
  const id = uuidv4();
  db.prepare(`
    INSERT INTO exams (id, user_id, subject_id, subject_name, title, exam_date, exam_type)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.userId, subjectId || null, String(subjectName || '').trim(), String(title).trim(), examDate, examType);

  const created = db
    .prepare(`
      SELECT e.*, e.subject_name AS custom_subject_name, s.name AS subject_name, s.code AS subject_code, s.color AS subject_color
      FROM exams e LEFT JOIN subjects s ON e.subject_id = s.id
      WHERE e.id = ?
    `)
    .get(id);

  res.status(201).json({
    exam: {
      id: created.id,
      subjectId: created.subject_id,
      subjectName: created.subject_name || created.custom_subject_name || 'General',
      subjectCode: created.subject_code || '',
      subjectColor: created.subject_color || '#3B82F6',
      title: created.title,
      examDate: created.exam_date,
      examType: created.exam_type,
    },
  });
});

router.delete('/exams/:id', (req, res) => {
  db.prepare(`DELETE FROM exams WHERE id = ? AND user_id = ?`).run(req.params.id, req.userId);
  res.json({ success: true });
});

export default router;
