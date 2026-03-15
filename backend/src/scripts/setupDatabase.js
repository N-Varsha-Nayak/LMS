const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");
const pool = require("../config/db");

dotenv.config({ path: path.resolve(__dirname, "..", "..", ".env") });

const seedCourses = [
  {
    slug: "javascript-foundations",
    title: "JavaScript Foundations",
    shortDescription: "Master the language that powers modern interactive web apps.",
    description:
      "Build confidence with variables, functions, arrays, objects, DOM interactions, and asynchronous JavaScript through practical, student-friendly lessons.",
    instructor: "Aarav Sharma",
    level: "Beginner",
    durationLabel: "4 lessons · 3h 20m",
    lessons: [
      {
        title: "Introduction to JavaScript",
        description: "Understand how JavaScript runs in the browser, how scripts are loaded, and what makes the language essential for web development.",
        videoUrl: "https://www.youtube.com/embed/W6NZfCO5SIk",
        lessonOrder: 1,
        durationMinutes: 38,
      },
      {
        title: "Functions, Scope, and Reuse",
        description: "Learn how to structure reusable logic with functions, local scope, parameters, and return values.",
        videoUrl: "https://www.youtube.com/embed/N8ap4k_1QEQ",
        lessonOrder: 2,
        durationMinutes: 44,
      },
      {
        title: "Arrays and Objects in Practice",
        description: "Work with collections, nested data, iteration methods, and object-driven UI patterns.",
        videoUrl: "https://www.youtube.com/embed/R8rmfD9Y5-c",
        lessonOrder: 3,
        durationMinutes: 51,
      },
      {
        title: "DOM Interaction and Events",
        description: "Connect JavaScript to the user interface and respond to user actions with event-driven logic.",
        videoUrl: "https://www.youtube.com/embed/0ik6X4DJKCc",
        lessonOrder: 4,
        durationMinutes: 47,
      },
    ],
  },
  {
    slug: "mysql-query-essentials",
    title: "MySQL Query Essentials",
    shortDescription: "Learn to read, filter, join, and organize relational data with confidence.",
    description:
      "Develop strong SQL fundamentals using real LMS-style data models, from basic SELECT statements to joins, aggregation, and data organization.",
    instructor: "Meera Khanna",
    level: "Beginner",
    durationLabel: "4 lessons · 2h 45m",
    lessons: [
      {
        title: "Reading Data with SELECT",
        description: "Get comfortable with SQL syntax and retrieve clean result sets with focused queries.",
        videoUrl: "https://www.youtube.com/embed/HXV3zeQKqGY",
        lessonOrder: 1,
        durationMinutes: 34,
      },
      {
        title: "Filtering, Sorting, and Limiting",
        description: "Use WHERE, ORDER BY, and LIMIT to shape the exact data you need.",
        videoUrl: "https://www.youtube.com/embed/7S_tz1z_5bA",
        lessonOrder: 2,
        durationMinutes: 39,
      },
      {
        title: "Aggregates and Grouping",
        description: "Summarize data with COUNT, AVG, MAX, GROUP BY, and HAVING.",
        videoUrl: "https://www.youtube.com/embed/q_JsgpiuY98",
        lessonOrder: 3,
        durationMinutes: 40,
      },
      {
        title: "Joins for Real Applications",
        description: "Combine related data from multiple tables and understand how relational models behave in practice.",
        videoUrl: "https://www.youtube.com/embed/9yeOJ0ZMUYw",
        lessonOrder: 4,
        durationMinutes: 32,
      },
    ],
  },
  {
    slug: "node-express-api-lab",
    title: "Node and Express API Lab",
    shortDescription: "Build backend APIs with structured routing, validation, and database access.",
    description:
      "Create production-style Express APIs that handle authentication, validation, MySQL integration, and clean route organization.",
    instructor: "Rohan Iyer",
    level: "Intermediate",
    durationLabel: "4 lessons · 3h 05m",
    lessons: [
      {
        title: "Project Structure and Server Setup",
        description: "Initialize a maintainable Node project structure and understand middleware flow in Express.",
        videoUrl: "https://www.youtube.com/embed/l8WPWK9mS5M",
        lessonOrder: 1,
        durationMinutes: 43,
      },
      {
        title: "REST Endpoint Design",
        description: "Design predictable endpoints, status codes, and payload formats for a clean API experience.",
        videoUrl: "https://www.youtube.com/embed/pKd0Rpw7O48",
        lessonOrder: 2,
        durationMinutes: 41,
      },
      {
        title: "Connecting Express to MySQL",
        description: "Use mysql2 with async queries and environment-based connection configuration.",
        videoUrl: "https://www.youtube.com/embed/EN6Dx22cPRI",
        lessonOrder: 3,
        durationMinutes: 48,
      },
      {
        title: "Auth and Protected Routes",
        description: "Protect application routes with cookie-based auth and server-side validation checks.",
        videoUrl: "https://www.youtube.com/embed/mbsmsi7l3r4",
        lessonOrder: 4,
        durationMinutes: 33,
      },
    ],
  },
];

async function hasColumn(tableName, columnName) {
  const [rows] = await pool.query(
    `SELECT 1
     FROM information_schema.columns
     WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?`,
    [tableName, columnName]
  );

  return rows.length > 0;
}

async function hasIndex(tableName, indexName) {
  const [rows] = await pool.query(
    `SELECT 1
     FROM information_schema.statistics
     WHERE table_schema = DATABASE() AND table_name = ? AND index_name = ?`,
    [tableName, indexName]
  );

  return rows.length > 0;
}

async function runSchema() {
  const schemaPath = path.resolve(__dirname, "..", "..", "..", "database", "schema.sql");
  const schemaSql = fs.readFileSync(schemaPath, "utf8");
  const statements = schemaSql
    .split(/;\s*\r?\n/)
    .map((statement) => statement.trim())
    .filter(Boolean);

  for (const statement of statements) {
    await pool.query(statement);
  }
}

async function migrateUsersTable() {
  if (!(await hasColumn("users", "name"))) {
    await pool.query("ALTER TABLE users ADD COLUMN name VARCHAR(120) NULL AFTER id");
  }

  if (await hasColumn("users", "username")) {
    await pool.query("UPDATE users SET name = COALESCE(NULLIF(name, ''), username) WHERE username IS NOT NULL");
  }
}

async function migrateCoursesTable() {
  if (!(await hasColumn("courses", "slug"))) {
    await pool.query("ALTER TABLE courses ADD COLUMN slug VARCHAR(160) NULL AFTER id");
  }

  if (!(await hasColumn("courses", "level"))) {
    await pool.query("ALTER TABLE courses ADD COLUMN level VARCHAR(60) NOT NULL DEFAULT 'Beginner' AFTER instructor");
  }

  if (!(await hasColumn("courses", "duration_label"))) {
    await pool.query(
      "ALTER TABLE courses ADD COLUMN duration_label VARCHAR(60) NOT NULL DEFAULT '4 lessons' AFTER level"
    );
  }

  await pool.query(
    `UPDATE courses
     SET slug = LOWER(
       REPLACE(
         REPLACE(
           REPLACE(
             REPLACE(title, '&', 'and'),
             ' ', '-'
           ),
           '--', '-'
         ),
         '--', '-'
       )
     )
     WHERE slug IS NULL OR slug = ''`
  );

  if (!(await hasIndex("courses", "slug")) && !(await hasIndex("courses", "unique_course_slug"))) {
    await pool.query("ALTER TABLE courses ADD UNIQUE KEY unique_course_slug (slug)");
  }
}

async function migrateLessonsTable() {
  if (!(await hasColumn("lessons", "description"))) {
    if (await hasColumn("lessons", "lesson_description")) {
      await pool.query("ALTER TABLE lessons CHANGE COLUMN lesson_description description TEXT NOT NULL");
    } else {
      await pool.query("ALTER TABLE lessons ADD COLUMN description TEXT NULL AFTER title");
    }
  }

  if (!(await hasColumn("lessons", "lesson_order"))) {
    if (await hasColumn("lessons", "order_no")) {
      await pool.query("ALTER TABLE lessons CHANGE COLUMN order_no lesson_order INT NOT NULL");
    } else {
      await pool.query("ALTER TABLE lessons ADD COLUMN lesson_order INT NULL AFTER video_url");
    }
  }

  if (!(await hasColumn("lessons", "duration_minutes"))) {
    await pool.query(
      "ALTER TABLE lessons ADD COLUMN duration_minutes INT NOT NULL DEFAULT 10 AFTER lesson_order"
    );
  }

  if (!(await hasIndex("lessons", "unique_course_lesson_order"))) {
    await pool.query("ALTER TABLE lessons ADD UNIQUE KEY unique_course_lesson_order (course_id, lesson_order)");
  }
}

async function migrateProgressTable() {
  if (!(await hasColumn("progress", "course_id"))) {
    await pool.query("ALTER TABLE progress ADD COLUMN course_id INT NULL AFTER user_id");
  }

  if (!(await hasColumn("progress", "completed"))) {
    await pool.query("ALTER TABLE progress ADD COLUMN completed TINYINT(1) NOT NULL DEFAULT 1 AFTER lesson_id");
  }

  if (!(await hasColumn("progress", "completed_at"))) {
    await pool.query(
      "ALTER TABLE progress ADD COLUMN completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP AFTER completed"
    );
  }

  await pool.query(
    `UPDATE progress p
     INNER JOIN lessons l ON l.id = p.lesson_id
     SET p.course_id = l.course_id
     WHERE p.course_id IS NULL`
  );

  await pool.query("UPDATE progress SET completed = 1 WHERE completed <> 1 OR completed IS NULL");

  if (!(await hasIndex("progress", "unique_user_lesson_progress")) && !(await hasIndex("progress", "unique_progress"))) {
    await pool.query("ALTER TABLE progress ADD UNIQUE KEY unique_user_lesson_progress (user_id, lesson_id)");
  }
}

async function migrateSchema() {
  await migrateUsersTable();
  await migrateCoursesTable();
  await migrateLessonsTable();
  await migrateProgressTable();
}

async function upsertCourse(course) {
  await pool.query(
    `INSERT INTO courses (slug, title, short_description, description, instructor, level, duration_label)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       title = VALUES(title),
       short_description = VALUES(short_description),
       description = VALUES(description),
       instructor = VALUES(instructor),
       level = VALUES(level),
       duration_label = VALUES(duration_label)`,
    [
      course.slug,
      course.title,
      course.shortDescription,
      course.description,
      course.instructor,
      course.level,
      course.durationLabel,
    ]
  );

  const [rows] = await pool.query("SELECT id FROM courses WHERE slug = ? LIMIT 1", [course.slug]);
  return rows[0].id;
}

async function upsertLessons(courseId, lessons) {
  for (const lesson of lessons) {
    await pool.query(
      `INSERT INTO lessons (course_id, title, description, video_url, lesson_order, duration_minutes)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         title = VALUES(title),
         description = VALUES(description),
         video_url = VALUES(video_url),
         duration_minutes = VALUES(duration_minutes)`,
      [
        courseId,
        lesson.title,
        lesson.description,
        lesson.videoUrl,
        lesson.lessonOrder,
        lesson.durationMinutes,
      ]
    );
  }
}

async function seedData() {
  for (const course of seedCourses) {
    const courseId = await upsertCourse(course);
    await upsertLessons(courseId, course.lessons);
  }
}

async function main() {
  try {
    await runSchema();
    await migrateSchema();
    await seedData();
    console.log("Database schema and LMS seed data applied successfully.");
  } catch (error) {
    console.error("Database setup failed:", error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
