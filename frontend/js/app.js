const API_BASE = "/api";

const state = {
  user: null,
  courses: [],
  initialized: false,
};

const viewEl = document.getElementById("view");
const pageTitleEl = document.getElementById("pageTitle");
const sidebarNavEl = document.getElementById("sidebarNav");
const sidebarMetaEl = document.getElementById("sidebarMeta");
const sidebarActionEl = document.getElementById("sidebarAction");
const sidebarIntroEl = document.getElementById("sidebarIntro");
const userChipEl = document.getElementById("userChip");
const toastEl = document.getElementById("toast");

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function apiFetch(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  let payload = null;

  try {
    payload = await response.json();
  } catch (_error) {
    payload = null;
  }

  if (!response.ok) {
    throw new Error(payload && payload.message ? payload.message : "Request failed");
  }

  return payload;
}

function navigate(route, replace = false) {
  const target = `#${route}`;

  if (replace) {
    window.history.replaceState(null, "", target);
  } else {
    window.location.hash = target;
  }
}

function getRoute() {
  const hash = window.location.hash.replace(/^#/, "");
  const parts = hash.split("/").filter(Boolean);

  if (parts.length === 0) {
    return { name: "root" };
  }

  if (parts[0] === "login") {
    return { name: "login" };
  }

  if (parts[0] === "register") {
    return { name: "register" };
  }

  if (parts[0] === "dashboard") {
    return { name: "dashboard" };
  }

  if (parts[0] === "course" && Number(parts[1])) {
    return { name: "course", courseId: Number(parts[1]) };
  }

  if (parts[0] === "learn" && Number(parts[1])) {
    return {
      name: "learn",
      courseId: Number(parts[1]),
      lessonId: Number(parts[2] || 0),
    };
  }

  return { name: "not-found" };
}

function isProtectedRoute(routeName) {
  return ["dashboard", "course", "learn"].includes(routeName);
}

function getUserInitials(name) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("is-visible");

  window.clearTimeout(showToast.timeoutId);
  showToast.timeoutId = window.setTimeout(() => {
    toastEl.classList.remove("is-visible");
  }, 2400);
}

function renderLoading(message) {
  viewEl.innerHTML = `
    <div class="loading">
      <div>
        <div class="spinner"></div>
        <div>${escapeHtml(message)}</div>
      </div>
    </div>
  `;
}

function renderEmptyState(title, copy, actionLabel, actionRoute) {
  viewEl.innerHTML = `
    <section class="empty-state">
      <h2>${escapeHtml(title)}</h2>
      <p class="panel-copy">${escapeHtml(copy)}</p>
      ${
        actionLabel && actionRoute
          ? `<a class="btn btn-primary" href="#${escapeHtml(actionRoute)}">${escapeHtml(actionLabel)}</a>`
          : ""
      }
    </section>
  `;
}

function renderUserChip() {
  if (!state.user) {
    userChipEl.innerHTML = "";
    return;
  }

  userChipEl.innerHTML = `
    <div class="user-chip">
      <div class="user-avatar">${escapeHtml(getUserInitials(state.user.name))}</div>
      <div class="user-details">
        <strong>${escapeHtml(state.user.name)}</strong>
        <small>${escapeHtml(state.user.email)}</small>
      </div>
    </div>
  `;
}

function renderSidebar(route) {
  const navItems = state.user
    ? [
        { href: "/dashboard", label: "Dashboard", hint: "Courses and progress" },
      ]
    : [
        { href: "/login", label: "Login", hint: "Return to your courses" },
        { href: "/register", label: "Register", hint: "Create a student account" },
      ];

  sidebarNavEl.innerHTML = navItems
    .map((item) => {
      const active =
        (route.name === "dashboard" && item.href === "/dashboard") ||
        (["login"].includes(route.name) && item.href === "/login") ||
        (["register"].includes(route.name) && item.href === "/register") ||
        (["course", "learn"].includes(route.name) && item.href === "/dashboard");

      return `
        <a class="nav-link ${active ? "is-active" : ""}" href="#${item.href}">
          <span>
            <div class="nav-label">${escapeHtml(item.label)}</div>
            <div class="nav-hint">${escapeHtml(item.hint)}</div>
          </span>
        </a>
      `;
    })
    .join("");

  if (!state.user) {
    sidebarIntroEl.textContent =
      "Build momentum with guided courses, locked lesson sequencing, and measurable progress.";
    sidebarMetaEl.innerHTML = `
      <div class="sidebar-card">
        <strong>What students get</strong>
        <p>Enroll in structured courses, unlock lessons in order, and keep a reliable record of what is completed.</p>
      </div>
      <div class="sidebar-card">
        <strong>Security</strong>
        <p>Authentication uses secure HttpOnly cookies and protected API routes.</p>
      </div>
    `;
    sidebarActionEl.innerHTML = `
      <a class="btn btn-primary" href="#/register">Start learning</a>
      <a class="btn btn-secondary" href="#/login">Student login</a>
    `;
    return;
  }

  const enrolledCourses = state.courses.filter((course) => course.enrolled).length;
  const completedLessons = state.courses.reduce((sum, course) => sum + course.completedLessons, 0);
  const totalLessons = state.courses.reduce((sum, course) => sum + course.totalLessons, 0);
  const overallProgress = totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0;

  sidebarIntroEl.textContent =
    "Stay disciplined with ordered lessons, completion checkpoints, and clear progress visibility.";
  sidebarMetaEl.innerHTML = `
    <div class="sidebar-card">
      <strong>${escapeHtml(String(enrolledCourses))} enrolled course${enrolledCourses === 1 ? "" : "s"}</strong>
      <p>You have completed ${escapeHtml(String(completedLessons))} of ${escapeHtml(
        String(totalLessons)
      )} lessons across your workspace.</p>
    </div>
    <div class="sidebar-card">
      <strong>${escapeHtml(String(overallProgress))}% total progress</strong>
      <div class="progress-track"><div class="progress-fill" style="width:${overallProgress}%"></div></div>
    </div>
  `;
  sidebarActionEl.innerHTML = `
    <button class="btn btn-outline" data-action="logout">Logout</button>
  `;
}

function renderAuthView(mode) {
  const isLogin = mode === "login";

  pageTitleEl.textContent = isLogin
    ? "Continue your coursework with a clear path."
    : "Create a student account and start learning deliberately.";

  viewEl.innerHTML = `
    <section class="hero-layout">
      <article class="hero-panel">
        <div class="eyebrow">Professional student workspace</div>
        <h2>Courses, lessons, and progress in one disciplined system.</h2>
        <p>
          Northstar LMS gives students a professional learning flow: register securely, enroll in curated courses,
          unlock lessons in sequence, and monitor measurable progress as you move forward.
        </p>
        <div class="hero-stats">
          <div class="hero-stat">
            <span>Course enrollment</span>
            <strong>1-click</strong>
          </div>
          <div class="hero-stat">
            <span>Lesson access</span>
            <strong>Ordered</strong>
          </div>
          <div class="hero-stat">
            <span>Progress visibility</span>
            <strong>Live</strong>
          </div>
        </div>
      </article>

      <article class="auth-panel">
        <div class="auth-tabs">
          <a class="auth-tab ${isLogin ? "is-active" : ""}" href="#/login">Login</a>
          <a class="auth-tab ${!isLogin ? "is-active" : ""}" href="#/register">Register</a>
        </div>

        <h2 class="panel-title">${isLogin ? "Student login" : "Student registration"}</h2>
        <p class="panel-copy">
          ${
            isLogin
              ? "Use your account to resume courses, open lessons, and continue tracking your progress."
              : "Create your account to enroll in courses, view lessons, and store completion status securely."
          }
        </p>

        <form id="${isLogin ? "loginForm" : "registerForm"}" class="form-grid">
          ${
            isLogin
              ? ""
              : `
                <div class="field">
                  <label for="registerName">Full name</label>
                  <input id="registerName" name="name" type="text" placeholder="Aisha Rahman" required />
                </div>
              `
          }
          <div class="field">
            <label for="${isLogin ? "loginEmail" : "registerEmail"}">Email address</label>
            <input
              id="${isLogin ? "loginEmail" : "registerEmail"}"
              name="email"
              type="email"
              placeholder="student@example.com"
              required
            />
          </div>
          <div class="field">
            <label for="${isLogin ? "loginPassword" : "registerPassword"}">Password</label>
            <input
              id="${isLogin ? "loginPassword" : "registerPassword"}"
              name="password"
              type="password"
              placeholder="Minimum 8 characters"
              required
            />
          </div>
          <button class="btn btn-primary" type="submit">${isLogin ? "Login" : "Create account"}</button>
        </form>

        <p class="form-note">
          Password policy: at least 8 characters, including uppercase, lowercase, and a number.
        </p>
        <p id="authFeedback" class="feedback"></p>
      </article>
    </section>
  `;
}

function renderDashboard(courses) {
  const enrolledCourses = courses.filter((course) => course.enrolled).length;
  const completedLessons = courses.reduce((sum, course) => sum + course.completedLessons, 0);
  const totalLessons = courses.reduce((sum, course) => sum + course.totalLessons, 0);
  const overallProgress = totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0;

  pageTitleEl.textContent = "Your learning dashboard, with progress that actually means something.";

  viewEl.innerHTML = `
    <section class="metrics-grid">
      <article class="metric-card">
        <span>Available courses</span>
        <strong>${escapeHtml(String(courses.length))}</strong>
        <p>Browse structured learning tracks designed for focused student progression.</p>
      </article>
      <article class="metric-card">
        <span>Enrolled courses</span>
        <strong>${escapeHtml(String(enrolledCourses))}</strong>
        <p>Only enrolled courses unlock the lesson-by-lesson learning experience.</p>
      </article>
      <article class="metric-card">
        <span>Lessons completed</span>
        <strong>${escapeHtml(String(completedLessons))}</strong>
        <p>Completion is stored in the database so students keep their place across sessions.</p>
      </article>
      <article class="metric-card">
        <span>Overall progress</span>
        <strong>${escapeHtml(String(overallProgress))}%</strong>
        <p>Track progress across all enrolled courses with a simple aggregate snapshot.</p>
      </article>
    </section>

    <section class="panel">
      <div class="section-head">
        <div>
          <h2>Course catalog</h2>
          <p>Choose a course, review lesson sequencing, and enroll before entering the learning space.</p>
        </div>
      </div>
    </section>

    <section class="courses-grid">
      ${courses
        .map((course) => {
          return `
            <article class="course-card">
              <div class="pill-row">
                <span class="pill">${escapeHtml(course.level)}</span>
                <span class="pill">${escapeHtml(course.durationLabel)}</span>
                <span class="status-pill ${course.enrolled ? "success" : "warning"}">
                  ${course.enrolled ? "Enrolled" : "Not enrolled"}
                </span>
              </div>
              <div>
                <h3>${escapeHtml(course.title)}</h3>
                <p>${escapeHtml(course.shortDescription)}</p>
              </div>
              <div class="meta-row">
                <span class="muted">Instructor: ${escapeHtml(course.instructor)}</span>
                <span class="muted">${escapeHtml(String(course.totalLessons))} lessons</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width:${course.progressPercentage}%"></div>
              </div>
              <div class="progress-row">
                <span class="muted">${escapeHtml(String(course.completedLessons))} of ${escapeHtml(
                  String(course.totalLessons)
                )} lessons completed</span>
                <strong>${escapeHtml(String(course.progressPercentage))}%</strong>
              </div>
              <div class="action-row">
                <a class="btn btn-secondary" href="#/course/${course.id}">View course</a>
                ${
                  course.enrolled
                    ? `<a class="btn btn-primary" href="#/learn/${course.id}">Continue learning</a>`
                    : `<button class="btn btn-primary" data-action="enroll" data-course-id="${course.id}">Enroll now</button>`
                }
              </div>
            </article>
          `;
        })
        .join("")}
    </section>
  `;
}

function renderCourseDetail(course) {
  pageTitleEl.textContent = `${course.title} course outline and enrollment flow.`;

  viewEl.innerHTML = `
    <section class="detail-grid">
      <article class="panel">
        <div class="pill-row">
          <span class="pill">${escapeHtml(course.level)}</span>
          <span class="pill">${escapeHtml(course.durationLabel)}</span>
          <span class="status-pill ${course.enrolled ? "success" : "warning"}">
            ${course.enrolled ? "Enrolled" : "Enrollment required"}
          </span>
        </div>

        <h2>${escapeHtml(course.title)}</h2>
        <p class="panel-copy">${escapeHtml(course.description)}</p>

        <div class="course-overview-grid">
          <div class="mini-stat">
            <span>Instructor</span>
            <strong>${escapeHtml(course.instructor)}</strong>
          </div>
          <div class="mini-stat">
            <span>Lesson count</span>
            <strong>${escapeHtml(String(course.progress.total))}</strong>
          </div>
          <div class="mini-stat">
            <span>Progress</span>
            <strong>${escapeHtml(String(course.progress.percentage))}%</strong>
          </div>
        </div>

        <div class="progress-track" style="margin-top:18px;">
          <div class="progress-fill" style="width:${course.progress.percentage}%"></div>
        </div>
        <p class="panel-copy" style="margin-top:12px;">${escapeHtml(course.progress.summary)}</p>

        <div class="action-row">
          <a class="btn btn-secondary" href="#/dashboard">Back to dashboard</a>
          ${
            course.enrolled
              ? `<a class="btn btn-primary" href="#/learn/${course.id}">Open learning page</a>`
              : `<button class="btn btn-primary" data-action="enroll" data-course-id="${course.id}">Enroll in course</button>`
          }
        </div>
      </article>

      <article class="panel">
        <div class="section-head">
          <div>
            <h2>Lesson roadmap</h2>
            <p>Lessons unlock one at a time as each prior lesson is completed.</p>
          </div>
        </div>
        <div class="lesson-list">
          ${course.lessons
            .map((lesson) => {
              const statusLabel = lesson.completed ? "Completed" : lesson.unlocked ? "Unlocked" : "Locked";
              const statusClass = lesson.completed ? "success" : lesson.unlocked ? "warning" : "locked";

              return `
                <article class="lesson-card ${lesson.completed ? "completed" : ""} ${
                lesson.unlocked ? "" : "locked"
              }">
                  <div class="lesson-top">
                    <div>
                      <h4>Lesson ${escapeHtml(String(lesson.order))}: ${escapeHtml(lesson.title)}</h4>
                      <p>${escapeHtml(lesson.description)}</p>
                    </div>
                    <span class="status-pill ${statusClass}">${statusLabel}</span>
                  </div>
                  <div class="meta-row">
                    <span class="muted">${escapeHtml(String(lesson.durationMinutes))} min</span>
                    ${
                      course.enrolled && lesson.unlocked
                        ? `<a class="btn btn-outline" href="#/learn/${course.id}/${lesson.id}">Open lesson</a>`
                        : ""
                    }
                  </div>
                </article>
              `;
            })
            .join("")}
        </div>
      </article>
    </section>
  `;
}

function renderLearningView(payload) {
  const { course, lesson, lessons, progress, navigation } = payload;
  const previousLesson = navigation.previousLesson;
  const nextLesson = navigation.nextLesson;

  pageTitleEl.textContent = `${course.title}: focused lesson delivery and completion tracking.`;

  viewEl.innerHTML = `
    <section class="learning-layout">
      <aside class="learning-sidebar">
        <div>
          <div class="eyebrow">Current course</div>
          <h2 style="margin:0 0 8px; font-size:1.3rem;">${escapeHtml(course.title)}</h2>
          <p class="panel-copy">Instructor: ${escapeHtml(course.instructor)}</p>
        </div>

        <div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${progress.percentage}%"></div>
          </div>
          <p class="panel-copy" style="margin-top:10px;">${escapeHtml(progress.summary)}</p>
        </div>

        <div class="learning-lesson-list">
          ${lessons
            .map((item) => {
              const classes = ["learning-lesson-item"];
              if (item.id === lesson.id) {
                classes.push("active");
              }
              if (!item.unlocked) {
                classes.push("locked");
              }

              return `
                <div
                  class="${classes.join(" ")}"
                  data-action="open-lesson"
                  data-course-id="${course.id}"
                  data-lesson-id="${item.id}"
                  data-unlocked="${item.unlocked}"
                >
                  <h4>${escapeHtml(String(item.order))}. ${escapeHtml(item.title)}</h4>
                  <p>${escapeHtml(item.completed ? "Completed" : item.unlocked ? "Ready to open" : "Locked until previous lesson is completed")}</p>
                </div>
              `;
            })
            .join("")}
        </div>
      </aside>

      <article class="lesson-panel">
        <div class="pill-row">
          <span class="pill">Lesson ${escapeHtml(String(lesson.order))}</span>
          <span class="pill">${escapeHtml(String(lesson.durationMinutes))} min</span>
          ${lesson.completed ? '<span class="status-pill success">Completed</span>' : ""}
        </div>
        <h2>${escapeHtml(lesson.title)}</h2>
        <p>${escapeHtml(lesson.description)}</p>

        <div class="video-shell">
          <iframe
            src="${escapeHtml(lesson.videoUrl)}"
            title="${escapeHtml(lesson.title)}"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowfullscreen
          ></iframe>
        </div>

        <div class="lesson-toolbar">
          <div class="action-row">
            <a class="btn btn-secondary" href="#/course/${course.id}">Back to course</a>
            <button
              class="btn btn-outline"
              data-action="go-lesson"
              data-course-id="${course.id}"
              data-lesson-id="${previousLesson ? previousLesson.id : ""}"
              ${previousLesson ? "" : "disabled"}
            >
              Previous lesson
            </button>
            <button
              class="btn btn-outline"
              data-action="go-lesson"
              data-course-id="${course.id}"
              data-lesson-id="${nextLesson && nextLesson.unlocked ? nextLesson.id : ""}"
              ${nextLesson && nextLesson.unlocked ? "" : "disabled"}
            >
              Next lesson
            </button>
          </div>

          <button
            class="btn btn-primary"
            data-action="complete-lesson"
            data-course-id="${course.id}"
            data-lesson-id="${lesson.id}"
            ${lesson.completed ? "disabled" : ""}
          >
            ${lesson.completed ? "Lesson completed" : "Mark as completed"}
          </button>
        </div>
      </article>
    </section>
  `;
}

function getPasswordValidationMessage(password) {
  if (password.length < 8) {
    return "Password must be at least 8 characters long";
  }

  if (!/[A-Z]/.test(password)) {
    return "Password must include at least one uppercase letter";
  }

  if (!/[a-z]/.test(password)) {
    return "Password must include at least one lowercase letter";
  }

  if (!/\d/.test(password)) {
    return "Password must include at least one number";
  }

  return "";
}

async function hydrateUser() {
  try {
    const payload = await apiFetch("/auth/me", { method: "GET" });
    state.user = payload.user;
  } catch (_error) {
    state.user = null;
  }
}

async function loadCourses() {
  const payload = await apiFetch("/courses", { method: "GET" });
  state.courses = payload.courses;
  return payload.courses;
}

async function renderRoute() {
  const route = getRoute();

  if (route.name === "root") {
    navigate(state.user ? "/dashboard" : "/login", true);
    return renderRoute();
  }

  if (isProtectedRoute(route.name) && !state.user) {
    navigate("/login", true);
    return renderRoute();
  }

  if (["login", "register"].includes(route.name) && state.user) {
    navigate("/dashboard", true);
    return renderRoute();
  }

  renderUserChip();

  if (state.user && state.courses.length === 0) {
    try {
      await loadCourses();
    } catch (error) {
      console.error(error);
    }
  }

  renderSidebar(route);

  if (route.name === "login" || route.name === "register") {
    renderAuthView(route.name);
    return;
  }

  if (route.name === "dashboard") {
    renderLoading("Loading your course dashboard...");
    try {
      const courses = await loadCourses();
      renderSidebar(route);
      renderDashboard(courses);
    } catch (error) {
      renderEmptyState("Dashboard unavailable", error.message, "Try login again", "/login");
    }
    return;
  }

  if (route.name === "course") {
    renderLoading("Loading course details...");
    try {
      const payload = await apiFetch(`/courses/${route.courseId}`, { method: "GET" });
      renderCourseDetail(payload.course);
      await loadCourses();
      renderSidebar(route);
    } catch (error) {
      renderEmptyState("Course not available", error.message, "Back to dashboard", "/dashboard");
    }
    return;
  }

  if (route.name === "learn") {
    renderLoading("Preparing lesson workspace...");
    try {
      const query = route.lessonId ? `?lessonId=${route.lessonId}` : "";
      const payload = await apiFetch(`/courses/${route.courseId}/learn${query}`, { method: "GET" });
      renderLearningView(payload);
      await loadCourses();
      renderSidebar(route);
    } catch (error) {
      renderEmptyState("Learning page unavailable", error.message, "Back to dashboard", "/dashboard");
    }
    return;
  }

  renderEmptyState("Page not found", "The route you requested does not exist.", "Go to dashboard", "/dashboard");
}

async function handleAuthSubmit(form) {
  const feedbackEl = document.getElementById("authFeedback");
  feedbackEl.textContent = "";
  feedbackEl.className = "feedback";

  const formData = new FormData(form);
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");

  try {
    if (form.id === "registerForm") {
      const name = String(formData.get("name") || "").trim();
      const validationMessage = getPasswordValidationMessage(password);

      if (validationMessage) {
        throw new Error(validationMessage);
      }

      await apiFetch("/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      });

      await hydrateUser();
      await loadCourses();
      showToast("Account created successfully.");
      navigate("/dashboard");
      return;
    }

    await apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    await hydrateUser();
    await loadCourses();
    showToast("Logged in successfully.");
    navigate("/dashboard");
  } catch (error) {
    feedbackEl.textContent = error.message;
    feedbackEl.classList.add("error");
  }
}

async function handleLogout() {
  try {
    await apiFetch("/auth/logout", { method: "POST" });
  } catch (_error) {
  }

  state.user = null;
  state.courses = [];
  showToast("Logged out.");
  navigate("/login");
}

async function handleEnroll(courseId) {
  await apiFetch(`/courses/${courseId}/enroll`, { method: "POST" });
  await loadCourses();
  showToast("Enrollment successful.");

  const route = getRoute();
  if (route.name === "course" && route.courseId === courseId) {
    await renderRoute();
    return;
  }

  navigate(`/course/${courseId}`);
}

async function handleCompleteLesson(courseId, lessonId) {
  const payload = await apiFetch(`/courses/${courseId}/lessons/${lessonId}/complete`, {
    method: "POST",
  });

  await loadCourses();
  showToast(payload.message || "Lesson completed.");
  await renderRoute();
}

document.body.addEventListener("submit", async (event) => {
  const form = event.target;

  if (!(form instanceof HTMLFormElement)) {
    return;
  }

  if (!["loginForm", "registerForm"].includes(form.id)) {
    return;
  }

  event.preventDefault();
  await handleAuthSubmit(form);
});

document.body.addEventListener("click", async (event) => {
  const target = event.target.closest("[data-action]");

  if (!target) {
    return;
  }

  const action = target.getAttribute("data-action");

  try {
    if (action === "logout") {
      await handleLogout();
      return;
    }

    if (action === "enroll") {
      const courseId = Number(target.getAttribute("data-course-id"));
      if (courseId) {
        await handleEnroll(courseId);
      }
      return;
    }

    if (action === "open-lesson") {
      const unlocked = target.getAttribute("data-unlocked") === "true";
      if (!unlocked) {
        showToast("Complete earlier lessons to unlock this one.");
        return;
      }

      const courseId = Number(target.getAttribute("data-course-id"));
      const lessonId = Number(target.getAttribute("data-lesson-id"));
      if (courseId && lessonId) {
        navigate(`/learn/${courseId}/${lessonId}`);
      }
      return;
    }

    if (action === "go-lesson") {
      const courseId = Number(target.getAttribute("data-course-id"));
      const lessonId = Number(target.getAttribute("data-lesson-id"));
      if (courseId && lessonId) {
        navigate(`/learn/${courseId}/${lessonId}`);
      }
      return;
    }

    if (action === "complete-lesson") {
      const courseId = Number(target.getAttribute("data-course-id"));
      const lessonId = Number(target.getAttribute("data-lesson-id"));
      if (courseId && lessonId) {
        await handleCompleteLesson(courseId, lessonId);
      }
    }
  } catch (error) {
    showToast(error.message);
  }
});

window.addEventListener("hashchange", () => {
  renderRoute();
});

async function bootstrap() {
  renderLoading("Checking your session...");
  await hydrateUser();

  if (state.user) {
    try {
      await loadCourses();
    } catch (error) {
      console.error(error);
    }
  }

  state.initialized = true;
  await renderRoute();
}

bootstrap();