const express = require("express");
const pool = require("../config/db");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.use(requireAuth);

function buildProgress(lessons) {
  const total = lessons.length;
  const completed = lessons.filter((lesson) => lesson.completed).length;

  return {
    completed,
    total,
    percentage: total ? Math.round((completed / total) * 100) : 0,
    summary: `${completed} of ${total} lessons completed (${total ? Math.round((completed / total) * 100) : 0}%)`,
  };
}

function mapLessons(rows, isEnrolled) {
  let allPreviousCompleted = isEnrolled;

  return rows.map((row) => {
    const completed = Boolean(row.completed);
    const unlocked = isEnrolled && (Number(row.lesson_order) === 1 || allPreviousCompleted);

    allPreviousCompleted = allPreviousCompleted && completed;

    return {
      id: row.id,
      courseId: row.course_id,
      title: row.title,
      description: row.description,
      videoUrl: row.video_url,
      order: Number(row.lesson_order),
      durationMinutes: Number(row.duration_minutes || 0),
      completed,
      unlocked,
    };
  });
}

function getDefaultLesson(lessons) {
  const nextIncomplete = lessons.find((lesson) => lesson.unlocked && !lesson.completed);
  if (nextIncomplete) {
    return nextIncomplete;
  }

  const lastUnlocked = [...lessons].reverse().find((lesson) => lesson.unlocked);
  return lastUnlocked || null;
}

async function getCourseRecord(courseId) {
  const [rows] = await pool.query(
    `SELECT id, title, slug, short_description, description, instructor, level, duration_label
     FROM courses
     WHERE id = ?
     LIMIT 1`,
    [courseId]
  );

  return rows[0] || null;
}

async function isEnrolled(userId, courseId) {
  const [rows] = await pool.query(
    `SELECT id
     FROM enrollments
     WHERE user_id = ? AND course_id = ?
     LIMIT 1`,
    [userId, courseId]
  );

  return rows.length > 0;
}

async function getCourseLessons(userId, courseId, enrolled) {
  const [rows] = await pool.query(
    `SELECT l.id,
            l.course_id,
            l.title,
            l.description,
            l.video_url,
            l.lesson_order,
            l.duration_minutes,
            CASE WHEN p.lesson_id IS NULL THEN 0 ELSE 1 END AS completed
     FROM lessons l
    LEFT JOIN progress p ON p.lesson_id = l.id AND p.user_id = ? AND p.completed = 1
     WHERE l.course_id = ?
     ORDER BY l.lesson_order ASC`,
    [userId, courseId]
  );

  return mapLessons(rows, enrolled);
}

router.get("/", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT c.id,
              c.title,
              c.slug,
              c.short_description,
              c.description,
              c.instructor,
              c.level,
              c.duration_label,
              COUNT(DISTINCT l.id) AS total_lessons,
              COUNT(DISTINCT p.lesson_id) AS completed_lessons,
              MAX(CASE WHEN e.user_id IS NULL THEN 0 ELSE 1 END) AS enrolled
       FROM courses c
       LEFT JOIN lessons l ON l.course_id = c.id
      LEFT JOIN progress p ON p.lesson_id = l.id AND p.user_id = ? AND p.completed = 1
       LEFT JOIN enrollments e ON e.course_id = c.id AND e.user_id = ?
       GROUP BY c.id
       ORDER BY c.created_at DESC, c.id DESC`,
      [req.user.id, req.user.id]
    );

    const courses = rows.map((row) => {
      const totalLessons = Number(row.total_lessons || 0);
      const completedLessons = Number(row.completed_lessons || 0);
      const progress = totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0;

      return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        shortDescription: row.short_description,
        description: row.description,
        instructor: row.instructor,
        level: row.level,
        durationLabel: row.duration_label,
        totalLessons,
        completedLessons,
        progressPercentage: progress,
        enrolled: Boolean(row.enrolled),
      };
    });

    return res.json({ courses });
  } catch (error) {
    console.error("Course list failed", error);
    return res.status(500).json({ message: "Failed to load courses" });
  }
});

router.get("/:courseId", async (req, res) => {
  const courseId = Number(req.params.courseId);

  if (!courseId) {
    return res.status(400).json({ message: "Invalid course id" });
  }

  try {
    const course = await getCourseRecord(courseId);

    if (!course) {
      return res.status(404).json({ message: "Course not found" });
    }

    const enrolled = await isEnrolled(req.user.id, courseId);
    const lessons = await getCourseLessons(req.user.id, courseId, enrolled);
    const progress = buildProgress(lessons);

    return res.json({
      course: {
        id: course.id,
        slug: course.slug,
        title: course.title,
        shortDescription: course.short_description,
        description: course.description,
        instructor: course.instructor,
        level: course.level,
        durationLabel: course.duration_label,
        enrolled,
        lessons,
        progress,
      },
    });
  } catch (error) {
    console.error("Course detail failed", error);
    return res.status(500).json({ message: "Failed to load course details" });
  }
});

router.post("/:courseId/enroll", async (req, res) => {
  const courseId = Number(req.params.courseId);

  if (!courseId) {
    return res.status(400).json({ message: "Invalid course id" });
  }

  try {
    const course = await getCourseRecord(courseId);

    if (!course) {
      return res.status(404).json({ message: "Course not found" });
    }

    await pool.query(
      `INSERT INTO enrollments (user_id, course_id)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE enrolled_at = enrolled_at`,
      [req.user.id, courseId]
    );

    return res.json({ message: "Enrollment successful" });
  } catch (error) {
    console.error("Enrollment failed", error);
    return res.status(500).json({ message: "Failed to enroll in course" });
  }
});

router.get("/:courseId/learn", async (req, res) => {
  const courseId = Number(req.params.courseId);
  const lessonId = Number(req.query.lessonId || 0);

  if (!courseId) {
    return res.status(400).json({ message: "Invalid course id" });
  }

  try {
    const course = await getCourseRecord(courseId);

    if (!course) {
      return res.status(404).json({ message: "Course not found" });
    }

    const enrolled = await isEnrolled(req.user.id, courseId);
    if (!enrolled) {
      return res.status(403).json({ message: "Enroll in this course before accessing lessons" });
    }

    const lessons = await getCourseLessons(req.user.id, courseId, true);
    if (lessons.length === 0) {
      return res.status(404).json({ message: "No lessons available for this course" });
    }

    const activeLesson = lessonId
      ? lessons.find((lesson) => lesson.id === lessonId)
      : getDefaultLesson(lessons);

    if (!activeLesson) {
      return res.status(404).json({ message: "Lesson not found" });
    }

    if (!activeLesson.unlocked) {
      return res.status(403).json({ message: "Complete previous lessons to unlock this lesson" });
    }

    const lessonIndex = lessons.findIndex((lesson) => lesson.id === activeLesson.id);
    const previousLesson = lessonIndex > 0 ? lessons[lessonIndex - 1] : null;
    const nextLesson = lessonIndex < lessons.length - 1 ? lessons[lessonIndex + 1] : null;
    const progress = buildProgress(lessons);

    return res.json({
      course: {
        id: course.id,
        title: course.title,
        instructor: course.instructor,
      },
      lesson: activeLesson,
      lessons,
      progress,
      navigation: {
        previousLesson,
        nextLesson,
      },
    });
  } catch (error) {
    console.error("Learning payload failed", error);
    return res.status(500).json({ message: "Failed to load lesson" });
  }
});

router.post("/:courseId/lessons/:lessonId/complete", async (req, res) => {
  const courseId = Number(req.params.courseId);
  const lessonId = Number(req.params.lessonId);

  if (!courseId || !lessonId) {
    return res.status(400).json({ message: "Invalid lesson request" });
  }

  try {
    const enrolled = await isEnrolled(req.user.id, courseId);
    if (!enrolled) {
      return res.status(403).json({ message: "Enroll in this course before updating progress" });
    }

    const lessonsBeforeUpdate = await getCourseLessons(req.user.id, courseId, true);
    const activeLesson = lessonsBeforeUpdate.find((lesson) => lesson.id === lessonId);

    if (!activeLesson) {
      return res.status(404).json({ message: "Lesson not found" });
    }

    if (!activeLesson.unlocked) {
      return res.status(403).json({ message: "Complete the previous lesson first" });
    }

    await pool.query(
      `INSERT INTO progress (user_id, course_id, lesson_id, completed)
       VALUES (?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE completed = 1, completed_at = CURRENT_TIMESTAMP`,
      [req.user.id, courseId, lessonId]
    );

    const lessonsAfterUpdate = await getCourseLessons(req.user.id, courseId, true);
    const progress = buildProgress(lessonsAfterUpdate);
    const completedLesson = lessonsAfterUpdate.find((lesson) => lesson.id === lessonId);
    const nextLesson = lessonsAfterUpdate.find((lesson) => lesson.order === completedLesson.order + 1) || null;

    return res.json({
      message: "Lesson marked as completed",
      progress,
      nextLesson,
    });
  } catch (error) {
    console.error("Progress update failed", error);
    return res.status(500).json({ message: "Failed to update lesson progress" });
  }
});

module.exports = router;
