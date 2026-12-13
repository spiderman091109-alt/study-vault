import fs from 'node:fs';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';
import { db, uploadsDir } from './db.js';
import { generateStudyPdf } from './pdfGenerator.js';

const STARTER_SUBJECTS = [
  {
    name: 'Mathematics',
    code: 'MA101',
    semester: 3,
    color: '#3B82F6',
    description: 'Linear Algebra, Differential Equations, Laplace Transforms & Vector Calculus',
    units: [
      { num: 1, title: 'Matrices & Eigenvalues', completed: true },
      { num: 2, title: 'First & Higher Order ODEs', completed: true },
      { num: 3, title: 'Laplace Transforms', completed: false },
      { num: 4, title: 'Fourier Series & PDEs', completed: false },
    ],
  },
  {
    name: 'Physics',
    code: 'PH102',
    semester: 3,
    color: '#8B5CF6',
    description: 'Wave Optics, Quantum Mechanics, Lasers & Solid State Physics',
    units: [
      { num: 1, title: 'Interference & Diffraction', completed: true },
      { num: 2, title: 'Quantum Mechanics Basics', completed: false },
      { num: 3, title: 'Lasers & Fiber Optics', completed: false },
      { num: 4, title: 'Semiconductor Physics', completed: false },
    ],
  },
  {
    name: 'Electrical Engineering',
    code: 'EE103',
    semester: 3,
    color: '#06B6D4',
    description: 'DC/AC Circuits, Network Theorems, Transformers & Three-Phase Systems',
    units: [
      { num: 1, title: 'DC Network Theorems', completed: true },
      { num: 2, title: 'AC Phasor Analysis', completed: false },
      { num: 3, title: 'Single-Phase Transformers', completed: false },
      { num: 4, title: 'Induction & DC Machines', completed: false },
    ],
  },
  {
    name: 'Programming in C',
    code: 'CS104',
    semester: 3,
    color: '#10B981',
    description: 'Pointers, Structures, Dynamic Memory Allocation & File Handling in C',
    units: [
      { num: 1, title: 'Control Flow & Functions', completed: true },
      { num: 2, title: 'Arrays, Strings & Pointers', completed: true },
      { num: 3, title: 'Structures & Unions', completed: false },
      { num: 4, title: 'File I/O & Preprocessor', completed: false },
    ],
  },
  {
    name: 'Engineering Chemistry',
    code: 'CH105',
    semester: 3,
    color: '#6366F1',
    description: 'Electrochemistry, Corrosion Science, Polymers & Spectroscopic Techniques',
    units: [
      { num: 1, title: 'Water Technology & Hardness', completed: true },
      { num: 2, title: 'Electrochemistry & Batteries', completed: false },
      { num: 3, title: 'Corrosion & Control', completed: false },
      { num: 4, title: 'Polymers & Nanomaterials', completed: false },
    ],
  },
];

const STARTER_DOCS = [
  {
    subjectIdx: 0,
    unitIdx: 0,
    title: 'Midterm 1 Question Paper — Linear Algebra & ODEs',
    description: 'Official Fall Midterm-1 examination paper covering Cayley-Hamilton theorem, diagonalization, and exact differential equations.',
    category: 'Midterm Question Papers',
    tags: ['midterm', 'eigenvalues', 'important', '2026'],
    bookmarked: true,
    completed: true,
    inRevision: true,
    viewedAgoHours: 2,
    lines: [
      'Q1. State and verify Cayley-Hamilton theorem for A = [[2, -1, 1], [-1, 2, -1], [1, -1, 2]].',
      'Q2. Find the eigenvalues and eigenvectors of the symmetric matrix M.',
      'Q3. Solve the differential equation (D^2 - 4D + 4)y = e^(2x) * sin(x).',
      'Q4. Test the consistency of the system of linear equations and solve.',
      'Q5. Using variation of parameters, solve y" + y = sec(x).',
    ],
  },
  {
    subjectIdx: 0,
    unitIdx: 2,
    title: 'Laplace Transform Formula Sheet & Handwritten Notes',
    description: 'Concise handwritten summary of standard Laplace transforms, shifting theorems, and convolution integral.',
    category: 'Handwritten Notes',
    tags: ['formulas', 'laplace', 'handwritten', 'quick-revision'],
    bookmarked: true,
    completed: false,
    inRevision: true,
    viewedAgoHours: 5,
    lines: [
      '1. L{t^n} = n! / s^(n+1)   (s > 0)',
      '2. L{e^(at)} = 1 / (s - a)',
      '3. First Shifting Theorem: L{e^(at) f(t)} = F(s - a)',
      '4. L{f"(t)} = s^2 F(s) - s f(0) - f\'(0)',
      '5. Convolution Theorem: L^-1{F(s)G(s)} = integral_0^t f(u)g(t-u) du',
    ],
  },
  {
    subjectIdx: 1,
    unitIdx: 1,
    title: 'Quantum Mechanics — Important 10-Mark Questions',
    description: 'Curated list of frequently asked semester questions on Schrodinger wave equation and particle in a 1D box.',
    category: 'Important Questions',
    tags: ['quantum', 'schrodinger', 'semester-prep'],
    bookmarked: true,
    completed: false,
    inRevision: true,
    viewedAgoHours: 14,
    lines: [
      '1. Derive time-independent Schrodinger wave equation from de Broglie hypothesis.',
      '2. Obtain energy eigenvalues and normalized wavefunctions for a particle in a 1D infinite potential well.',
      '3. Explain Heisenberg uncertainty principle with electron diffraction thought experiment.',
      '4. Discuss physical significance of wavefunction psi and probability density |psi|^2.',
    ],
  },
  {
    subjectIdx: 2,
    unitIdx: 0,
    title: 'Midterm Question Paper — DC Network Theorems',
    description: 'Midterm examination paper with Thevenin, Norton, Superposition, and Maximum Power Transfer problems.',
    category: 'Midterm Question Papers',
    tags: ['midterm', 'thevenin', 'norton', 'circuits'],
    bookmarked: false,
    completed: true,
    inRevision: true,
    viewedAgoHours: 24,
    lines: [
      'Q1. Determine the Thevenin equivalent across terminals A-B for the bridge network.',
      'Q2. State and prove Maximum Power Transfer Theorem for DC circuits.',
      'Q3. Using Superposition theorem, find current through the 6-ohm resistor.',
      'Q4. Convert the given delta network into an equivalent star network.',
    ],
  },
  {
    subjectIdx: 3,
    unitIdx: 1,
    title: 'Pointers & Dynamic Memory Allocation Class Notes',
    description: 'Complete lecture notes covering pointer arithmetic, double pointers, malloc/calloc/realloc, and common pitfalls.',
    category: 'Class Notes',
    tags: ['pointers', 'malloc', 'c-programming', 'unit-2'],
    bookmarked: true,
    completed: true,
    inRevision: false,
    viewedAgoHours: 1,
    lines: [
      'Pointer Basics: int *ptr = &var; // stores memory address of var',
      'Dynamic Allocation:',
      '  int *arr = (int *)malloc(n * sizeof(int));',
      '  if (arr == NULL) { /* handle OOM */ }',
      '  free(arr); arr = NULL; // prevent dangling pointer',
      'Function Pointers: int (*cmp)(const void *, const void *);',
    ],
  },
  {
    subjectIdx: 3,
    unitIdx: 2,
    title: 'Midterm 2 Paper — Structures, Pointers & File Handling',
    description: 'Midterm 2 question paper with C code tracing and file I/O programming questions.',
    category: 'Midterm Question Papers',
    tags: ['midterm', 'structures', 'files', 'c-lang'],
    bookmarked: false,
    completed: false,
    inRevision: true,
    viewedAgoHours: null,
    lines: [
      'Q1. Write a C program using structures to store and sort 50 student records by GPA.',
      'Q2. Differentiate between structure and union with memory layout diagram.',
      'Q3. Write a program to copy contents of one file to another using fgetc/fputc.',
      'Q4. Trace the output of the pointer-to-array snippet.',
    ],
  },
  {
    subjectIdx: 4,
    unitIdx: 1,
    title: 'Electrochemistry & Nernst Equation Previous Year Paper',
    description: 'Solved university previous year questions on electrode potentials, fuel cells, and lithium-ion batteries.',
    category: 'Previous Year Papers',
    tags: ['pyq', 'nernst', 'batteries', 'chemistry'],
    bookmarked: false,
    completed: false,
    inRevision: false,
    viewedAgoHours: 48,
    lines: [
      '1. Derive Nernst equation for single electrode potential at 298 K.',
      '2. Explain construction and working of H2-O2 fuel cell with electrode reactions.',
      '3. Compare primary, secondary, and lithium-ion batteries.',
    ],
  },
  {
    subjectIdx: 1,
    unitIdx: 0,
    title: 'Optics Lab Assignment — Newton Rings & Diffraction Grating',
    description: 'Submitted assignment with derivations for wavelength of sodium light and resolving power of grating.',
    category: 'Assignments',
    tags: ['optics', 'assignment', 'newton-rings'],
    bookmarked: false,
    completed: true,
    inRevision: false,
    viewedAgoHours: null,
    lines: [
      'Experiment 1: Determination of wavelength of monochromatic light using Newton\'s Rings.',
      'Formula: lambda = (D_{m+p}^2 - D_m^2) / (4 * p * R)',
      'Experiment 2: Plane diffraction grating: (e + d) sin(theta) = n * lambda.',
    ],
  },
];

export function seedUserData(userId) {
  const userUploadDir = path.join(uploadsDir, userId);
  fs.mkdirSync(userUploadDir, { recursive: true });

  const subjectIds = [];
  const unitMap = []; // array of arrays of unitIds per subject

  const insertSubject = db.prepare(`
    INSERT INTO subjects (id, user_id, name, code, semester, color, description, last_accessed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', ?))
  `);
  const insertUnit = db.prepare(`
    INSERT INTO units (id, user_id, subject_id, unit_number, title, is_completed)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  STARTER_SUBJECTS.forEach((subj, idx) => {
    const sid = uuidv4();
    subjectIds.push(sid);
    insertSubject.run(
      sid,
      userId,
      subj.name,
      subj.code,
      subj.semester,
      subj.color,
      subj.description,
      `-${idx * 3} hours`
    );

    const uIds = [];
    subj.units.forEach((u) => {
      const uid = uuidv4();
      uIds.push(uid);
      insertUnit.run(uid, userId, sid, u.num, u.title, u.completed ? 1 : 0);
    });
    unitMap.push(uIds);
  });

  const insertDoc = db.prepare(`
    INSERT INTO documents (
      id, user_id, subject_id, unit_id, title, description, category, tags,
      file_name, file_path, mime_type, file_size, is_bookmarked, is_completed,
      in_revision_list, last_viewed_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'application/pdf', ?, ?, ?, ?, ?, datetime('now', ?))
  `);

  const docIds = [];
  STARTER_DOCS.forEach((doc, idx) => {
    const docId = uuidv4();
    docIds.push(docId);
    const subj = STARTER_SUBJECTS[doc.subjectIdx];
    const sid = subjectIds[doc.subjectIdx];
    const uid = unitMap[doc.subjectIdx][doc.unitIdx];
    const unitTitle = `Unit ${subj.units[doc.unitIdx].num}: ${subj.units[doc.unitIdx].title}`;

    const pdfBuffer = generateStudyPdf({
      title: doc.title,
      subject: `${subj.name} (${subj.code})`,
      unit: unitTitle,
      category: doc.category,
      lines: doc.lines,
    });

    const safeFileName = `${doc.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}.pdf`;
    const storedName = `${docId}-${safeFileName}`;
    const fullPath = path.join(userUploadDir, storedName);
    fs.writeFileSync(fullPath, pdfBuffer);

    const lastViewedSql =
      doc.viewedAgoHours !== null
        ? new Date(Date.now() - doc.viewedAgoHours * 3600 * 1000).toISOString().slice(0, 19).replace('T', ' ')
        : null;

    insertDoc.run(
      docId,
      userId,
      sid,
      uid,
      doc.title,
      doc.description,
      doc.category,
      JSON.stringify(doc.tags),
      safeFileName,
      storedName,
      pdfBuffer.length,
      doc.bookmarked ? 1 : 0,
      doc.completed ? 1 : 0,
      doc.inRevision ? 1 : 0,
      lastViewedSql,
      `-${idx * 6} hours`
    );
  });

  // Seed favorite collections
  const col1 = uuidv4();
  const col2 = uuidv4();
  db.prepare(`INSERT INTO favorite_collections (id, user_id, name, color) VALUES (?, ?, ?, ?)`).run(
    col1,
    userId,
    'Semester Finals Must-Read',
    '#8B5CF6'
  );
  db.prepare(`INSERT INTO favorite_collections (id, user_id, name, color) VALUES (?, ?, ?, ?)`).run(
    col2,
    userId,
    'Formula Sheets & Quick Notes',
    '#06B6D4'
  );
  db.prepare(`INSERT INTO collection_documents (collection_id, document_id) VALUES (?, ?)`).run(col1, docIds[0]);
  db.prepare(`INSERT INTO collection_documents (collection_id, document_id) VALUES (?, ?)`).run(col1, docIds[2]);
  db.prepare(`INSERT INTO collection_documents (collection_id, document_id) VALUES (?, ?)`).run(col2, docIds[1]);
  db.prepare(`INSERT INTO collection_documents (collection_id, document_id) VALUES (?, ?)`).run(col2, docIds[4]);

  // Seed upcoming exams
  const insertExam = db.prepare(`
    INSERT INTO exams (id, user_id, subject_id, title, exam_date, exam_type)
    VALUES (?, ?, ?, ?, date('now', ?), ?)
  `);
  insertExam.run(uuidv4(), userId, subjectIds[0], 'Mathematics End-Semester Exam', '+6 days', 'Semester');
  insertExam.run(uuidv4(), userId, subjectIds[3], 'Programming in C Practical & Theory', '+9 days', 'Semester');
  insertExam.run(uuidv4(), userId, subjectIds[1], 'Physics Quantum & Optics Viva', '+13 days', 'Semester');
  insertExam.run(uuidv4(), userId, subjectIds[2], 'Electrical Engineering Final', '+17 days', 'Semester');
}

export function ensureDemoAccount() {
  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get('demo@studyvault.edu');
  if (existing) return;

  const id = uuidv4();
  const hash = bcrypt.hashSync('StudyVault123!', 10);
  db.prepare(`
    INSERT INTO users (id, email, password_hash, full_name, college_name, course_branch, current_semester)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    'demo@studyvault.edu',
    hash,
    'Aarav Sharma',
    'National Institute of Technology',
    'B.Tech Computer Science & Engineering',
    3
  );
  seedUserData(id);
}
