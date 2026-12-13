import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  const rows = db
    .prepare(`SELECT * FROM favorite_collections WHERE user_id = ? ORDER BY created_at ASC`)
    .all(req.userId);

  const collections = rows.map((c) => {
    const items = db
      .prepare(`SELECT document_id FROM collection_documents WHERE collection_id = ?`)
      .all(c.id)
      .map((r) => r.document_id);
    return {
      id: c.id,
      name: c.name,
      color: c.color,
      documentIds: items,
      createdAt: c.created_at,
    };
  });

  res.json({ collections });
});

router.post('/', (req, res) => {
  const { name, color = '#8B5CF6' } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Collection name is required.' });
  }
  const id = uuidv4();
  db.prepare(`INSERT INTO favorite_collections (id, user_id, name, color) VALUES (?, ?, ?, ?)`).run(
    id,
    req.userId,
    String(name).trim(),
    color
  );
  res.status(201).json({
    collection: { id, name: String(name).trim(), color, documentIds: [] },
  });
});

router.delete('/:id', (req, res) => {
  db.prepare(`DELETE FROM favorite_collections WHERE id = ? AND user_id = ?`).run(req.params.id, req.userId);
  res.json({ success: true });
});

router.post('/:id/documents', (req, res) => {
  const col = db
    .prepare(`SELECT id FROM favorite_collections WHERE id = ? AND user_id = ?`)
    .get(req.params.id, req.userId);
  if (!col) return res.status(404).json({ error: 'Collection not found' });

  const { documentId } = req.body || {};
  const doc = db.prepare(`SELECT id FROM documents WHERE id = ? AND user_id = ?`).get(documentId, req.userId);
  if (!doc) return res.status(404).json({ error: 'Document not found' });

  const exists = db
    .prepare(`SELECT 1 FROM collection_documents WHERE collection_id = ? AND document_id = ?`)
    .get(req.params.id, documentId);

  if (exists) {
    db.prepare(`DELETE FROM collection_documents WHERE collection_id = ? AND document_id = ?`).run(
      req.params.id,
      documentId
    );
    return res.json({ added: false });
  } else {
    db.prepare(`INSERT INTO collection_documents (collection_id, document_id) VALUES (?, ?)`).run(
      req.params.id,
      documentId
    );
    return res.json({ added: true });
  }
});

export default router;
