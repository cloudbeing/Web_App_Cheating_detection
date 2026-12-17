// Seeds demo data. Run with:  npm run seed
// Needs DATABASE_URL in .env.local and db/schema.sql already run.
// WARNING: empties all tables first.
const path = require('node:path');
const crypto = require('node:crypto');
require('dotenv').config({ path: path.join(__dirname, '..', '.env.local') });
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { Client } = require('pg');

const PASSWORD = 'password123';

function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pw, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function connectionConfig() {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error('DATABASE_URL is missing. Create .env.local from .env.example first.');
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('DATABASE_URL is not a valid URL. If your password has special characters, URL-encode them.');
  }
  url.searchParams.delete('sslmode');
  url.searchParams.delete('pgbouncer');
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  return { connectionString: url.toString(), ssl: local ? false : { rejectUnauthorized: false } };
}

const users = [
  { email: 'teacher@cheatchecker.test', name: 'Sana Malik', role: 'teacher' },
  { email: 'admin@cheatchecker.test', name: 'Exam Office', role: 'admin' },
  { email: 'student1@cheatchecker.test', name: 'Ali Raza', role: 'student' },
  { email: 'student2@cheatchecker.test', name: 'Fatima Noor', role: 'student' },
  { email: 'student3@cheatchecker.test', name: 'Hamza Iqbal', role: 'student' },
  { email: 'student4@cheatchecker.test', name: 'Zainab Tariq', role: 'student' },
  { email: 'student5@cheatchecker.test', name: 'Usman Shah', role: 'student' },
  { email: 'student6@cheatchecker.test', name: 'Mariam Aslam', role: 'student' },
];

const questions = [
  {
    kind: 'mcq',
    prompt: 'Which isolation level prevents dirty reads but still allows non-repeatable reads?',
    options: ['Read uncommitted', 'Read committed', 'Repeatable read', 'Serializable'],
    correct: 1,
  },
  {
    kind: 'mcq',
    prompt: 'What does SELECT ... FOR UPDATE do inside a transaction?',
    options: [
      'Locks the selected rows until the transaction ends',
      'Creates an index on the selected columns',
      'Copies the rows into a temporary table',
      'Commits the transaction immediately',
    ],
    correct: 0,
  },
  {
    kind: 'mcq',
    prompt: 'Which index types can pg_trgm use to speed up similarity search?',
    options: ['B-tree only', 'GIN or GiST', 'Hash', 'BRIN'],
    correct: 1,
  },
  {
    kind: 'mcq',
    prompt: 'Which ACID property guarantees that committed data survives a crash?',
    options: ['Atomicity', 'Consistency', 'Isolation', 'Durability'],
    correct: 3,
  },
  { kind: 'text', marks: 3, prompt: 'Explain why a quiz submission should run inside a single transaction.' },
  { kind: 'text', marks: 3, prompt: 'What is the difference between a trigger and a stored procedure?' },
];

async function main() {
  const client = new Client(connectionConfig());
  await client.connect();
  console.log('Connected. Seeding...');
  try {
    await client.query('begin');
    await client.query(`truncate appeals, audit_log, flags, similarity_results, answers, attempts, options,
      questions, quizzes, enrollments, courses, users restart identity cascade`);

    const hash = hashPassword(PASSWORD);
    const ids = {};
    for (const u of users) {
      const { rows } = await client.query(
        'insert into users (email, name, role, password_hash) values ($1, $2, $3, $4) returning id',
        [u.email, u.name, u.role, hash]
      );
      ids[u.email] = rows[0].id;
    }
    const teacherId = ids['teacher@cheatchecker.test'];

    const course = await client.query(
      'insert into courses (code, title, teacher_id) values ($1, $2, $3) returning id',
      ['CS-3012', 'Advance Database Systems', teacherId]
    );
    const courseId = course.rows[0].id;

    for (const u of users.filter((x) => x.role === 'student')) {
      await client.query('insert into enrollments (course_id, student_id) values ($1, $2)', [courseId, ids[u.email]]);
    }

    const quiz = await client.query(
      `insert into quizzes (course_id, title, description, similarity_threshold, time_limit_minutes, created_by)
       values ($1, $2, $3, 0.60, 20, $4) returning id`,
      [courseId, 'Quiz 1: Transactions and indexing', 'Answer all six questions. Written answers in your own words.', teacherId]
    );
    const quizId = quiz.rows[0].id;

    for (const [i, q] of questions.entries()) {
      const { rows } = await client.query(
        'insert into questions (quiz_id, position, kind, prompt, marks) values ($1, $2, $3, $4, $5) returning id',
        [quizId, i + 1, q.kind, q.prompt, q.marks ?? 1]
      );
      if (q.kind === 'mcq') {
        for (const [j, body] of q.options.entries()) {
          await client.query(
            'insert into options (question_id, position, body, is_correct) values ($1, $2, $3, $4)',
            [rows[0].id, j + 1, body, j === q.correct]
          );
        }
      }
    }

    await client.query(
      `insert into audit_log (actor_id, action, entity, entity_id, details) values ($1, 'seed', 'quiz', $2, $3)`,
      [teacherId, quizId, JSON.stringify({ note: 'demo data created by scripts/seed.js' })]
    );
    await client.query('commit');
    console.log(`Done. ${users.length} users, 1 course, 1 quiz (id ${quizId}) with ${questions.length} questions.`);
    console.log(`Log in with teacher@cheatchecker.test / ${PASSWORD} or student1..6@cheatchecker.test / ${PASSWORD}`);
  } catch (err) {
    await client.query('rollback').catch(() => {});
    throw err;
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('Seed failed:', err.message);
  if (/relation .* does not exist/.test(err.message)) {
    console.error('Run db/schema.sql in the Supabase SQL Editor first.');
  }
  process.exit(1);
});
