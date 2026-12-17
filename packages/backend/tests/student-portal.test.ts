import assert from "node:assert/strict";
import { test } from "node:test";
import { classPhotoRetentionDays } from "../convex/lib/privacy";
import { getStudentAttendanceHistory } from "../convex/attendance";
import { resolve as resolvePhotoReport } from "../convex/photoReports";
import { createClass, getStaffClasses, updateClass } from "../convex/classes";
import {
  changeStaffScheduleOccurrence,
  correctStaffSessionAttendance,
  getClassSessionById,
  getClassSessionDetail,
  expireClassPhotos,
  removeStaffSessionPhoto,
  getStaffClassCalendar,
  getStaffClassHistory,
  getStaffClassMonthSummary,
  getStaffUpcomingOccurrences,
  getTeacherNextToday,
  getStaffScheduleOccurrence,
  getStaffSessionLog,
  getStaffSessionPhoto,
  reportStaffSessionPhoto,
  getTeacherClassHistory,
  getMonthlyTeachingCounts,
  markStaffSessionPresence,
  markStaffSessionPresences,
  recordClassDate,
  resolveStaffSessionPhoto,
  saveStaffSessionLog,
  saveStaffSessionPhoto,
} from "../convex/classSessions";
import { cancelEnrollment, getMyEnrollmentForSession, getMyUpcomingEnrollments, getSessionRoster } from "../convex/enrollments";
import { getOnboardingStatus, selectAcademy } from "../convex/onboarding";
import { getAllStudents, getStudentById } from "../convex/students";
import { getAllTeachers, getTeacherById } from "../convex/teachers";
import {
  confirmClass,
  getOverview,
  getSchedule,
} from "../convex/studentPortal";

const handler = (fn: unknown) =>
  (fn as { _handler: (ctx: unknown, args: unknown) => Promise<any> })._handler;
const today = "2026-11-20";
const clock = Date.parse(`${today}T15:00:00Z`);

test("the teacher directory reserves contacts for admins and the corresponding teacher", async () => {
  const { ctx, tables } = fixture();
  Object.assign(tables.teachers[0], { email: "teacher@example.com", phone: "123" });
  tables.teachers.push(
    { _id: "admin", clerkUserId: "admin-login", gymIds: ["gym"], userType: "Admin" },
    { _id: "outside", clerkUserId: "outside-login", gymIds: ["elsewhere"], userType: "Normal" },
  );
  const login = (subject: string) => ({ ...ctx, auth: { getUserIdentity: async () => ({ subject }) } });
  const directory = (viewer: typeof ctx) => handler(getAllTeachers)(viewer, {});
  const details = (viewer: typeof ctx, teacherId: string) => handler(getTeacherById)(viewer, { teacherId });
  const studentView = await directory(ctx);
  assert.equal(studentView[0].name, "Carlos Silva");
  for (const field of ["email", "phone", "clerkUserId", "gymIds", "unityIds"]) {
    assert.equal(field in studentView[0], false);
  }
  assert.equal(studentView.some((teacher: { _id: string }) => teacher._id === "outside"), false);
  assert.equal(await details(ctx, "teacher"), null);
  for (const viewer of [login("teacher-login"), login("admin-login")]) {
    assert.equal((await directory(viewer))[0].email, "teacher@example.com");
    const profile = await details(viewer, "teacher");
    assert.equal(profile.phone, "123");
    assert.equal("clerkUserId" in profile, false);
    assert.equal(await details(viewer, "outside"), null);
  }
});

test("student schedule and enrollment responses exclude internal session notes", async () => {
  const { ctx, tables, friday } = fixture();
  const sessionDate = new Date().toISOString().slice(0, 10);
  tables.classSessions.push({ ...friday, _id: "summary", sessionDate, notes: "Observação interna" });
  tables.classSessionLogs.push({ sessionId: "summary", ledByTeacherId: "teacher", notes: "Observação da equipe" });
  tables.enrollments.push({
    _id: "enroll-summary", classSessionId: "summary", studentId: "student", status: "Confirmed",
  });
  const session = await handler(getClassSessionById)(ctx, { classSessionId: "summary" });
  const enrollments = await handler(getMyUpcomingEnrollments)(ctx, {});
  assert.equal(session._id, "summary");
  assert.deepEqual(enrollments[0].session, session);
  assert.equal("notes" in session, false);
  const teacher = { ...ctx, auth: { getUserIdentity: async () => ({ subject: "teacher-login" }) } };
  const log = await handler(getStaffSessionLog)(teacher, { sessionId: "summary" });
  assert.equal(log.notes, "Observação da equipe");
});

test("student attendance uses the student record and sessions of the selected academy", async (t) => {
  t.mock.method(Date, "now", () => clock);
  const { ctx, tables } = fixture();
  tables.gyms = [
    { _id: "gym", name: "Academia A" },
    { _id: "elsewhere", name: "Academia B" },
  ];
  tables.academySelections = [];
  tables.students.push({
    ...tables.students[0],
    _id: "student_other_academy",
    name: "Outro aluno",
    gymIds: ["elsewhere"],
  });
  const otherSession = tables.classSessions.find(
    (row) => row._id === "outside-scope",
  );
  otherSession.sessionDate = today;

  const overview = () => handler(getOverview)(ctx, { refreshDay: today });
  assert.equal((await overview()).profile.name, "Igor Miguel");
  assert.equal((await overview()).week.total, 1);
  await handler(selectAcademy)(ctx, { gymId: "elsewhere" });
  assert.equal((await overview()).profile.name, "Outro aluno");
  assert.equal((await overview()).week.total, 0);
  await assert.rejects(
    handler(confirmClass)(ctx, { sessionId: "monday" }),
    /não está disponível/,
  );
  await handler(confirmClass)(ctx, { sessionId: "outside-scope" });
  assert.equal(tables.enrollments.at(-1)?.studentId, "student_other_academy");
  assert.equal((await overview()).week.total, 1);
});

function fixture(subject = "student-login") {
  const template = {
    _id: "class-intro",
    gymIds: ["gym"],
    teacherIds: ["teacher"],
    unityIds: ["unit"],
    weekDays: ["Friday"],
    startHour: "07:00",
    duration: "1h 15min",
    level: "Beginner",
    classType: "GI",
    createdAt: Date.parse("2026-11-07T12:00:00Z"),
  };
  const friday = {
    classId: "class-intro",
    sessionDate: today,
    gymIds: ["gym"],
    teacherIds: ["teacher"],
    unityIds: ["unit"],
    startsAt: Date.parse(`${today}T10:00:00Z`),
    endsAt: Date.parse(`${today}T11:15:00Z`),
    status: "Scheduled",
  };
  const tables: Record<string, any[]> = {
    academyModerationBlocks: [],
    photoReports: [],
    billingAccounts: ["gym", "elsewhere"].map(gymId => ({
      gymId, status: "active", priceId: "price_test", paidThrough: Date.UTC(2199, 0, 1),
    })),
    teachers: [
      {
        _id: "teacher",
        name: "Carlos Silva",
        clerkUserId: "teacher-login",
        gymIds: ["gym"],
        userType: "Normal",
      },
    ],
    students: [
      {
        _id: "student",
        clerkUserId: "student-login",
        name: "Igor Miguel",
        picture: "",
        email: "igor@example.com",
        phone: "",
        belt: "Brown",
        degree: 2,
        gymIds: ["gym"],
        unityIds: ["unit"],
        userType: "Normal",
        plan: { type: "Mensal", startDate: "2026-10-10", isActive: true },
      },
      {
        _id: "other-student",
        name: "Ana",
        picture: "https://example.com/ana.jpg",
        belt: "White",
        degree: 0,
        clerkUserId: "other-login",
        gymIds: ["gym"],
        unityIds: [],
        userType: "Normal",
      },
    ],
    classSessionLogs: [],
    classPhotoRemovalEvents: [],
    academyStudentLinks: [],
    classes: [
      template,
      { ...template, _id: "different-gym", gymIds: ["elsewhere"] },
    ],
    unities: [{ _id: "unit", gymId: "gym", name: "Centro" }],
    classSessions: [
      {
        ...friday,
        _id: "monday",
        sessionDate: "2026-11-16",
        status: "Completed",
      },
      {
        ...friday,
        _id: "tuesday",
        sessionDate: "2026-11-17",
        status: "Completed",
      },
      {
        ...friday,
        _id: "outside-scope",
        gymIds: ["elsewhere"],
        classId: "different-gym",
      },
    ],
    enrollments: [
      {
        _id: "enroll-monday",
        classSessionId: "monday",
        studentId: "student",
        status: "Confirmed",
      },
      {
        _id: "enroll-tuesday",
        classSessionId: "tuesday",
        studentId: "student",
        status: "Confirmed",
      },
    ],
    attendance: [
      {
        _id: "attendance-tuesday",
        classSessionId: "tuesday",
        studentId: "student",
        status: "Absent",
      },
    ],
    studentPayments: [
      {
        studentId: "student",
        planType: "Mensal",
        periodStart: "2026-11-10",
        periodEnd: "2026-12-10",
        paidOn: "2026-11-10",
        paid: true,
      },
      {
        studentId: "other-student",
        planType: "Mensal",
        periodStart: "2026-11-10",
        periodEnd: "2026-12-10",
        paidOn: "2026-11-17",
        paid: true,
      },
    ],
  };
  const ctx = {
    auth: { getUserIdentity: async () => (subject ? { subject } : null) },
    db: {
      get: async (id: string) =>
        Object.values(tables)
          .flat()
          .find((row) => row._id === id) ?? null,
      query(table: string) {
        let rows = [...tables[table]];
        const chain = {
          withIndex(_index: string, apply: (q: unknown) => void) {
            const q = {
              eq(field: string, value: unknown) {
                rows = rows.filter((row) => Array.isArray(value)
                  ? JSON.stringify(row[field]) === JSON.stringify(value)
                  : row[field] === value);
                return q;
              },
              gt(field: string, value: unknown) {
                rows = rows.filter((row) => value === undefined ? row[field] !== undefined : row[field] > value);
                return q;
              },
              gte(field: string, value: string) {
                rows = rows.filter((row) => row[field] >= value);
                return q;
              },
              lt(field: string, value: string) {
                rows = rows.filter((row) => row[field] < value);
                return q;
              },
              lte(field: string, value: string) {
                rows = rows.filter((row) => row[field] <= value);
                return q;
              },
            };
            apply(q);
            return chain;
          },
          filter(apply: (q: unknown) => (row: any) => boolean) {
            rows = rows.filter(
              apply({
                field: (name: string) => name,
                eq: (field: string, value: unknown) => (row: any) =>
                  row[field] === value,
              }),
            );
            return chain;
          },
          collect: async () => rows,
          take: async (count: number) => rows.slice(0, count),
          async *[Symbol.asyncIterator]() {
            yield* rows;
          },
          first: async () => rows[0] ?? null,
          unique: async () => {
            assert.ok(rows.length <= 1);
            return rows[0] ?? null;
          },
        };
        return chain;
      },
      insert: async (table: string, record: any) => {
        const id = `${table}-${tables[table].length}`;
        tables[table].push({ _id: id, ...record });
        return id;
      },
      delete: async (id: string) => {
        for (const rows of Object.values(tables)) {
          const index = rows.findIndex(row => row._id === id);
          if (index >= 0) rows.splice(index, 1);
        }
      },
      patch: async (id: string, record: any) => {
        Object.assign(
          Object.values(tables)
            .flat()
            .find((row) => row._id === id),
          record,
        );
      },
    },
  };
  return { ctx, tables, friday };
}

test("student overview reads their own payments, actual week and academy schedule", async (t) => {
  t.mock.method(Date, "now", () => clock);
  const { ctx, tables } = fixture();
  tables.unities[0].studentPlanPrices = { Mensal: 17500 };
  const overview = await handler(getOverview)(ctx, { refreshDay: today });
  assert.equal(overview.today, today);
  assert.equal(overview.week.total, 1);
  assert.equal(overview.week.days[0].date, "2026-11-16");
  assert.equal(overview.week.days[1].attended, false);
  assert.equal(overview.profile.unitName, "Centro");
  assert.deepEqual(overview.payments, {
    type: "Mensal",
    amountCents: 17500,
    status: "paid",
    lastPayment: "2026-11-10",
    dueDate: "2026-12-10",
  });
  assert.equal(overview.classes.length, 1);
  assert.equal(overview.classes[0].title, "Fundamentos GI");
  assert.equal(
    overview.classes[0].endsAt - overview.classes[0].startsAt,
    75 * 60_000,
  );
  assert.equal(
    await handler(getStudentById)(ctx, { studentId: "other-student" }),
    null,
  );
  await assert.rejects(handler(getAllStudents)(ctx, {}), /admin role required/);
  await assert.rejects(
    handler(getOverview)(fixture("teacher-login").ctx, {}),
    /requires a student account/,
  );
});

test("overdue students retain access until their academy manually deactivates their plan", async (t) => {
  t.mock.method(Date, "now", () => clock);
  const { ctx, tables } = fixture();
  tables.gyms = [{ _id: "gym", studentPaymentDueDay: 10 }];
  const student = tables.students[0];
  const payment = tables.studentPayments[0];
  payment.paid = false;
  const overview = () => handler(getOverview)(ctx, { refreshDay: today });
  assert.equal((await overview()).payments.status, "overdue");
  assert.equal((await overview()).payments.dueDate, "2026-11-10");
  assert.equal(
    (await handler(getOnboardingStatus)(ctx, {})).studentAccessDisabled,
    undefined,
  );
  await handler(confirmClass)(ctx, { classId: "class-intro" });

  payment.paid = true;
  assert.equal((await overview()).payments.status, "paid");
  assert.equal((await overview()).payments.dueDate, "2026-12-10");

  student.plan.isActive = false;
  assert.equal(
    (await handler(getOnboardingStatus)(ctx, {})).studentAccessDisabled,
    true,
  );
  await assert.rejects(overview(), /requires a student account/);
  await assert.rejects(
    handler(getSchedule)(ctx, { date: today }),
    /requires a student account/,
  );
  await assert.rejects(
    handler(confirmClass)(ctx, { classId: "class-intro" }),
    /requires a student account/,
  );
  student.plan.isActive = true;
  assert.equal((await overview()).payments.status, "paid");
});

test("today's recurring class becomes one session and one confirmation, including retries", async (t) => {
  t.mock.method(Date, "now", () => clock);
  const { ctx, tables } = fixture();
  const first = await handler(confirmClass)(ctx, { classId: "class-intro" });
  assert.deepEqual(
    await handler(confirmClass)(ctx, { classId: "class-intro" }),
    first,
  );
  const classes = await handler(getSchedule)(ctx, { date: today });
  assert.equal(classes.length, 1);
  assert.equal(classes[0].confirmed, true);
  assert.equal(
    tables.classSessions.filter(
      (row) => row.classId === "class-intro" && row.sessionDate === today,
    ).length,
    1,
  );
  assert.deepEqual(
    await handler(confirmClass)(ctx, { sessionId: classes[0].sessionId }),
    first,
  );
  assert.equal(
    (await handler(getOverview)(ctx, { refreshDay: today })).week.total,
    2,
  );
  await assert.rejects(
    handler(confirmClass)(ctx, { sessionId: "outside-scope" }),
    /não está disponível/,
  );
  await assert.rejects(
    handler(confirmClass)(ctx, { sessionId: "tuesday" }),
    /não está disponível/,
  );
});

test("students can confirm past sessions and recurring classes on the selected date", async (t) => {
  t.mock.method(Date, "now", () => clock);
  const { ctx, tables, friday } = fixture();
  const previousFriday = "2026-11-13";
  const futureFriday = "2026-11-27";
  tables.classSessions.push({
    ...friday,
    _id: "future",
    sessionDate: futureFriday,
  });
  tables.enrollments = tables.enrollments.filter(
    (record) => record.classSessionId !== "monday",
  );
  assert.equal(
    (await handler(confirmClass)(ctx, { sessionId: "monday" })).status,
    "Confirmed",
  );
  assert.equal(
    (await handler(getSchedule)(ctx, { date: previousFriday }))[0].sessionId,
    null,
  );
  const args = { classId: "class-intro", date: previousFriday };
  const confirmation = await handler(confirmClass)(ctx, args);
  assert.deepEqual(await handler(confirmClass)(ctx, args), confirmation);
  const [confirmed] = await handler(getSchedule)(ctx, { date: previousFriday });
  assert.equal(confirmed.confirmed, true);
  assert.equal(confirmed.startsAt, Date.parse(`${previousFriday}T10:00:00Z`));
  assert.equal(
    (await handler(getSchedule)(ctx, { date: today }))[0].confirmed,
    false,
  );
  assert.deepEqual(await handler(getSchedule)(ctx, { date: "2026-11-06" }), []);
  for (const input of [
    { classId: "class-intro", date: "2026-11-06" },
    { classId: "class-intro", date: futureFriday },
    { sessionId: "future" },
  ]) {
    await assert.rejects(
      handler(confirmClass)(ctx, input),
      /não está disponível/,
    );
  }
});

test("a cancelled session suppresses its recurring listing and confirmation", async (t) => {
  t.mock.method(Date, "now", () => clock);
  const { ctx, tables, friday } = fixture();
  tables.classSessions.push({
    ...friday,
    _id: "cancelled",
    status: "Cancelled",
  });
  assert.deepEqual(await handler(getSchedule)(ctx, { date: today }), []);
  await assert.rejects(
    handler(confirmClass)(ctx, { classId: "class-intro" }),
    /não está disponível/,
  );
  await assert.rejects(
    handler(confirmClass)(ctx, { sessionId: "cancelled" }),
    /não está disponível/,
  );
});

test("confirmation exports an object validator and requires exactly one class reference", async () => {
  const { ctx } = fixture();
  const definition = confirmClass as unknown as { exportArgs: () => string };
  assert.equal(JSON.parse(definition.exportArgs()).type, "object");

  await assert.rejects(handler(confirmClass)(ctx, {}), /não está disponível/);
  await assert.rejects(
    handler(confirmClass)(ctx, { sessionId: "monday", classId: "class-intro" }),
    /não está disponível/,
  );
});

test("students can undo their confirmation until a teacher records attendance", async (t) => {
  t.mock.method(Date, "now", () => clock);
  const { ctx, tables } = fixture();
  await handler(confirmClass)(ctx, { classId: "class-intro" });
  const [confirmed] = await handler(getSchedule)(ctx, { date: today });
  const args = { classSessionId: confirmed.sessionId };

  assert.equal(
    (await handler(getOverview)(ctx, { refreshDay: today })).week.total,
    2,
  );
  const cancellation = await handler(cancelEnrollment)(ctx, args);
  assert.equal(cancellation.status, "Cancelled");
  assert.deepEqual(await handler(cancelEnrollment)(ctx, args), cancellation);
  assert.equal(
    (await handler(getSchedule)(ctx, { date: today }))[0].confirmed,
    false,
  );
  assert.equal(
    (await handler(getOverview)(ctx, { refreshDay: today })).week.total,
    1,
  );

  await handler(confirmClass)(ctx, { sessionId: confirmed.sessionId });
  tables.attendance.push({
    classSessionId: confirmed.sessionId,
    studentId: "student",
    status: "Present",
  });
  await assert.rejects(
    handler(cancelEnrollment)(ctx, args),
    /registrada pelo professor/,
  );
  assert.equal(
    (await handler(getSchedule)(ctx, { date: today }))[0].confirmed,
    true,
  );
});

test("admin attendance history counts present sessions once, scoped to the student's accessible academies", async (t) => {
  t.mock.method(Date, "now", () => clock);
  const { ctx, tables, friday } = fixture("admin-login");
  tables.teachers.push({
    _id: "admin",
    clerkUserId: "admin-login",
    userType: "Admin",
    gymIds: ["gym"],
  });
  tables.billingAccounts = [
    {
      gymId: "gym",
      status: "active",
      priceId: "price_test",
      paidThrough: clock + 86_400_000,
    },
  ];
  tables.students[0].gymIds.push("elsewhere");
  tables.classSessions.push(
    { ...friday, _id: "teacher-present" },
    { ...friday, _id: "canceled", status: "Cancelled" },
    { ...friday, _id: "future", sessionDate: "2026-11-27" },
  );
  tables.attendance.push({
    classSessionId: "teacher-present",
    studentId: "student",
    status: "Present",
  });
  tables.enrollments.push(
    ...[
      "monday",
      "teacher-present",
      "outside-scope",
      "canceled",
      "future",
      "missing",
    ].map((classSessionId) => ({
      classSessionId,
      studentId: "student",
      status: "Confirmed",
    })),
  );

  const history = await handler(getStudentAttendanceHistory)(ctx, {
    studentId: "student",
  });
  assert.equal(history.total, 2);
  assert.deepEqual(
    history.classes.map((entry: { sessionId: string }) => entry.sessionId),
    ["teacher-present", "monday"],
  );
  assert.equal(history.classes[0].title, "Fundamentos GI");
  assert.deepEqual(history.classes[0].units, ["Centro"]);
  assert.equal(history.classes[0].verified, true);
  assert.equal(history.classes[1].verified, false);
  const teacher = { ...ctx, auth: { getUserIdentity: async () => ({ subject: "teacher-login" }) } };
  assert.deepEqual(await handler(getStudentAttendanceHistory)(teacher, { studentId: "student" }), history);
  assert.deepEqual(
    await handler(getStudentAttendanceHistory)(ctx, {
      studentId: "other-student",
    }),
    {
      total: 0,
      classes: [],
    },
  );
  await assert.rejects(
    handler(getStudentAttendanceHistory)(fixture().ctx, {
      studentId: "student",
    }),
    /teacher or admin role required/,
  );
  tables.students[1].gymIds = ["elsewhere"];
  await assert.rejects(
    handler(getStudentAttendanceHistory)(teacher, { studentId: "other-student" }),
    /student belongs to another/,
  );
});

test("class history and notes are scoped to assigned teachers and academy admins", async (t) => {
  t.mock.method(Date, "now", () => clock);
  const { ctx, tables, friday } = fixture("teacher-login");
  tables.teachers.push(
    {
      _id: "other-teacher",
      clerkUserId: "substitute",
      name: "Ana Costa",
      gymIds: ["gym"],
      userType: "Normal",
    },
    {
      _id: "admin",
      clerkUserId: "admin-login",
      userType: "Admin",
      gymIds: ["gym"],
    },
    {
      _id: "outside-teacher",
      name: "Outro professor",
      gymIds: ["elsewhere"],
      userType: "Normal",
    },
  );
  tables.billingAccounts = [
    {
      gymId: "gym",
      status: "active",
      priceId: "price_test",
      paidThrough: clock + 86_400_000,
    },
  ];
  tables.classSessions.push(
    { ...friday, _id: "covered", teacherIds: ["other-teacher"] },
    { ...friday, _id: "future", startsAt: clock + 60_000 },
    { ...friday, _id: "cancelled", status: "Cancelled" },
  );
  tables.attendance.push({
    classSessionId: "monday",
    studentId: "other-student",
    status: "Present",
  });

  assert.equal((await handler(getStaffClasses)(ctx, {})).classes.length, 1);
  const history = await handler(getStaffClassHistory)(ctx, {
    classId: "class-intro",
  });
  assert.deepEqual(
    history.sessions.map((row: { _id: string }) => row._id),
    ["cancelled", "tuesday", "monday"],
  );
  assert.equal(history.canRecord, true);
  const session = await handler(getStaffSessionLog)(ctx, {
    sessionId: "monday",
  });
  assert.deepEqual(
    session.students.map((row: { status: string }) => row.status),
    ["Present", "Confirmed"],
  );

  await handler(saveStaffSessionLog)(ctx, {
    sessionId: "monday",
    notes: "  Revisamos a guarda.  ",
  });
  const updated = await handler(getStaffSessionLog)(ctx, {
    sessionId: "monday",
  });
  assert.equal(updated.leadTeacher.name, "Carlos Silva");
  assert.equal(updated.notes, "Revisamos a guarda.");
  await assert.rejects(
    handler(saveStaffSessionLog)(ctx, {
      sessionId: "covered",
      notes: "Aula de outro professor.",
    }),
    /não está disponível/,
  );

  const identity = (subject: string) => ({
    ...ctx,
    auth: { getUserIdentity: async () => ({ subject }) },
  });
  const admin = identity("admin-login");
  assert.equal(
    (await handler(getStaffClassHistory)(admin, { classId: "class-intro" }))
      .sessions.length,
    4,
  );
  await assert.rejects(
    handler(saveStaffSessionLog)(admin, {
      sessionId: "monday",
      ledByTeacherId: "outside-teacher",
      notes: "",
    }),
    /Selecione o professor/,
  );
  await handler(saveStaffSessionLog)(admin, {
    sessionId: "monday",
    ledByTeacherId: "other-teacher",
    notes: "",
  });
  assert.equal(
    (
      await handler(getStaffSessionLog)(identity("substitute"), {
        sessionId: "monday",
      })
    ).leadTeacher.name,
    "Ana Costa",
  );

  const student = identity("student-login");
  await assert.rejects(
    handler(getStaffClassHistory)(student, { classId: "class-intro" }),
    /teacher or admin/,
  );
  await assert.rejects(
    handler(getStaffSessionLog)(student, { sessionId: "monday" }),
    /teacher or admin/,
  );
  assert.equal(
    (await handler(getClassSessionById)(student, { classSessionId: "monday" }))
      .notes,
    undefined,
  );
});

test("assigned teachers can mark students from the session academy present without a confirmation", async (t) => {
  t.mock.method(Date, "now", () => clock);
  const { ctx, tables, friday } = fixture("teacher-login");
  tables.students.push({
    _id: "outside",
    name: "Paulo",
    gymIds: ["elsewhere"],
  });
  tables.classSessions.push(
    { ...friday, _id: "other-teacher", teacherIds: ["substitute"] },
    { ...friday, _id: "cancelled", status: "Cancelled" },
    { ...friday, _id: "future", startsAt: clock + 60_000 },
  );
  const getLog = () =>
    handler(getStaffSessionLog)(ctx, { sessionId: "monday" });
  const mark = (studentId: string, sessionId = "monday") =>
    handler(markStaffSessionPresence)(ctx, { studentId, sessionId });
  const markBatch = (studentIds: string[]) =>
    handler(markStaffSessionPresences)(ctx, {
      studentIds,
      sessionId: "monday",
    });

  assert.deepEqual((await getLog()).availableStudents, [
    { id: "other-student", name: "Ana", belt: "White", degree: 0 },
    { id: "student", name: "Igor Miguel", belt: "Brown", degree: 2 },
  ]);
  await assert.rejects(
    markBatch(["other-student", "outside"]),
    /alunos da academia/,
  );
  assert.equal(tables.attendance.length, 1);
  for (const sessionId of ["other-teacher", "cancelled", "future"]) {
    await assert.rejects(
      mark("other-student", sessionId),
      /não está disponível/,
    );
  }
  await assert.rejects(
    handler(markStaffSessionPresence)(
      {
        ...ctx,
        auth: { getUserIdentity: async () => ({ subject: "student-login" }) },
      },
      { sessionId: "monday", studentId: "student" },
    ),
    /teacher or admin/,
  );

  await mark("other-student");
  await mark("other-student");
  const marks = tables.attendance.filter(
    (row) => row.classSessionId === "monday",
  );
  assert.equal(marks.length, 1);
  assert.equal(marks[0].markedByTeacherId, "teacher");
  assert.equal(
    tables.enrollments.some((row) => row.studentId === "other-student"),
    false,
  );
  assert.deepEqual((await getLog()).students, [
    {
      id: "other-student",
      name: "Ana",
      picture: "",
      belt: "White",
      degree: 0,
      status: "Present", confirmedByStudent: false,
    },
    {
      id: "student",
      name: "Igor Miguel",
      picture: "",
      belt: "Brown",
      degree: 2,
      status: "Confirmed", confirmedByStudent: true,
    },
  ]);
  assert.deepEqual((await getLog()).availableStudents, [
    { id: "student", name: "Igor Miguel", belt: "Brown", degree: 2 },
  ]);
  await markBatch(["other-student", "student", "student"]);
  assert.equal(
    (await getLog()).students.filter(
      (row: { status: string }) => row.status === "Present",
    ).length,
    2,
  );
  await mark("student", "tuesday");
  assert.equal(tables.attendance[0].status, "Present");
  assert.equal(tables.attendance[0].markedByTeacherId, "teacher");
});

test("assigned staff can register a past recurring class without creating duplicate occurrences", async (t) => {
  t.mock.method(Date, "now", () => clock);
  const { ctx, tables } = fixture("teacher-login");
  const args = { classId: "class-intro", date: "2026-11-13" };
  const sessionId = await handler(recordClassDate)(ctx, args);
  assert.equal(await handler(recordClassDate)(ctx, args), sessionId);
  assert.equal(
    tables.classSessions.filter((row) => row.sessionDate === args.date).length,
    1,
  );
  const saved = await handler(getStaffSessionLog)(ctx, { sessionId });
  assert.equal(saved.leadTeacher.name, "Carlos Silva");
  assert.deepEqual(saved.students, []);
  assert.equal(saved.notes, "");
  await assert.rejects(
    handler(recordClassDate)(ctx, { ...args, date: "2026-11-27" }),
    /já realizada/,
  );
});

test("the session photo stays private and is replaced without losing notes", async (t) => {
  let now = clock;
  t.mock.method(Date, "now", () => now);
  const { ctx, tables } = fixture("teacher-login");
  const deleted: string[] = [];
  const services = {
    ...ctx,
    storage: { delete: async (id: string) => { deleted.push(id); } },
  };
  const sessionId = "monday";
  const photo = handler(resolveStaffSessionPhoto);
  const save = handler(saveStaffSessionPhoto);
  const log = () => handler(getStaffSessionLog)(services, { sessionId });
  const admin = { ...services, auth: { getUserIdentity: async () => ({ subject: "admin-login" }) } };
  tables.teachers.push({ _id: "admin", clerkUserId: "admin-login", gymIds: ["gym"], userType: "Admin" });
  tables.teachers.push({ _id: "other-admin", clerkUserId: "other-admin-login", gymIds: ["elsewhere"], userType: "Admin" });
  const decision = handler(resolvePhotoReport);
  const approve = () => decision(admin, { reportId: tables.photoReports.at(-1)._id, remove: false, blockUploader: false });
  await save(services, { sessionId, notes: "Primeiro registro", storageId: "photo-one" });
  assert.equal(await photo(services, { sessionId }), null);
  assert.equal((await log()).groupPhotoPending, true);
  await assert.rejects(decision({ ...admin, auth: { getUserIdentity: async () => ({ subject: "other-admin-login" }) } }, {
    reportId: tables.photoReports[0]._id, remove: false, blockUploader: false,
  }), /indisponível nesta academia/);
  await approve();
  assert.equal(await photo(services, { sessionId }), "photo-one");
  assert.equal((await log()).groupPhotoUpdatedAt, clock);

  const studentServices = {
    ...services,
    auth: { getUserIdentity: async () => ({ subject: "student-login" }) },
  };
  assert.equal(await photo(studentServices, { sessionId }), null);
  await assert.rejects(
    save(studentServices, { sessionId, notes: "", storageId: "unauthorized" }),
    /teacher or admin/,
  );
  assert.equal(await photo(services, { sessionId: "outside-scope" }), null);

  const photoBytes = new Uint8Array([255, 216, 255, 217]);
  const readPhoto = async (viewer: typeof services) =>
    handler(getStaffSessionPhoto)({
      runQuery: (_query: unknown, args: unknown) => photo(viewer, args),
      storage: { get: async () => new Blob([photoBytes]) },
    }, { sessionId });
  assert.deepEqual(new Uint8Array(await readPhoto(services)), photoBytes);
  assert.equal(await readPhoto(studentServices), null);

  await handler(saveStaffSessionLog)(services, { sessionId, notes: "Notas atualizadas" });
  assert.equal(await photo(services, { sessionId }), "photo-one");
  now++;
  await save(services, { sessionId, notes: (await log()).notes, storageId: "photo-two" });
  assert.equal(await photo(services, { sessionId }), null);
  await approve();
  assert.equal(await photo(services, { sessionId }), "photo-two");
  assert.equal((await log()).notes, "Notas atualizadas");
  assert.equal((await log()).groupPhotoUpdatedAt, now);
  assert.deepEqual(deleted, ["photo-one"]);
  await handler(reportStaffSessionPhoto)(services, { sessionId, expectedUploadedAt: now, reason: "Foto sem autorização." });
  assert.equal(await photo(services, { sessionId }), null);
  await decision(admin, { reportId: tables.photoReports.at(-1)._id, remove: true, blockUploader: true });
  assert.deepEqual(deleted, ["photo-one", "photo-two"]);
  await assert.rejects(log(), /bloqueado pela moderação/);
  assert.equal(tables.academyModerationBlocks[0].gymId, "gym");
});

test("class photos preserve notes, record the remover and expire independently", async t => {
  let now = clock;
  t.mock.method(Date, "now", () => now);
  const { ctx, tables } = fixture("teacher-login");
  const deleted: string[] = [];
  const services = { ...ctx, storage: { delete: async (id: string) => { deleted.push(id); } } };
  const save = handler(saveStaffSessionPhoto);
  const remove = handler(removeStaffSessionPhoto);
  const sessionId = "monday";
  await save(services, { sessionId, notes: "Treino", storageId: "manual" });
  await assert.rejects(remove(services, { sessionId, expectedUploadedAt: now - 1 }), /foi alterada/);
  const student = { ...services, auth: { getUserIdentity: async () => ({ subject: "student-login" }) } };
  await assert.rejects(remove(student, { sessionId, expectedUploadedAt: now }), /teacher or admin/);
  await remove(services, { sessionId, expectedUploadedAt: now });
  await remove(services, { sessionId, expectedUploadedAt: now });
  assert.equal(tables.classPhotoRemovalEvents[0].actorId, "teacher-login");
  assert.equal(tables.classSessionLogs[0].notes, "Treino");
  assert.equal(await handler(resolveStaffSessionPhoto)(services, { sessionId }), null);

  await save(services, { sessionId, notes: "Treino", storageId: "expired" });
  await save(services, { sessionId: "tuesday", notes: "", storageId: "fresh" });
  tables.classSessionLogs[1].groupPhotoUpdatedAt += 1;
  now += classPhotoRetentionDays * 86_400_000;
  assert.equal(await handler(resolveStaffSessionPhoto)(services, { sessionId }), null);
  assert.equal(await handler(expireClassPhotos)(services, {}), 1);
  assert.deepEqual(deleted, ["manual", "expired"]);
  assert.equal(tables.classPhotoRemovalEvents[1].reason, "expired");
  assert.equal(tables.classSessionLogs[0].groupPhotoStorageId, undefined);
  assert.equal(tables.classSessionLogs[1].groupPhotoStorageId, "fresh");
});

test("the staff calendar offers only available recurring dates and opens them without completing the session", async (t) => {
  t.mock.method(Date, "now", () => clock);
  const { ctx, tables, friday } = fixture("teacher-login");
  const classId = "class-intro";
  const calendar = (month: string) => handler(getStaffClassCalendar)(ctx, { classId, month });
  tables.classSessions.push({ ...friday, _id: "calendar-existing" });
  assert.deepEqual(await calendar("2026-11"), ["2026-11-13"]);
  assert.deepEqual(await calendar("2026-12"), []);

  tables.classSessions.push({
    ...friday,
    _id: "rescheduled",
    originalSessionDate: "2026-11-13",
    sessionDate: "2026-11-14",
  });
  assert.deepEqual(await calendar("2026-11"), []);
  tables.classSessions.pop();

  const args = { classId, date: "2026-11-13", prepareOnly: true };
  const sessionId = await handler(recordClassDate)(ctx, args);
  assert.equal(await handler(recordClassDate)(ctx, args), sessionId);
  const session = tables.classSessions.find(row => row._id === sessionId);
  assert.equal(session?.status, "Scheduled");
  assert.deepEqual(await calendar("2026-11"), []);
  await handler(saveStaffSessionLog)(ctx, { sessionId, notes: "Treino de guarda" });
  assert.equal(session?.status, "Completed");
});

test("teacher history and monthly totals count only completed sessions for the recorded lead in scope", async (t) => {
  t.mock.method(Date, "now", () => clock);
  const { ctx, tables, friday } = fixture("teacher-login");
  tables.teachers.push(
    {
      _id: "other-teacher",
      clerkUserId: "substitute",
      name: "Ana Costa",
      gymIds: ["gym"],
      userType: "Normal",
    },
    {
      _id: "admin",
      clerkUserId: "admin-login",
      userType: "Admin",
      gymIds: ["gym"],
    },
    {
      _id: "outside",
      clerkUserId: "outside-login",
      gymIds: ["elsewhere"],
      userType: "Normal",
    },
  );
  tables.billingAccounts = [
    {
      gymId: "gym",
      status: "active",
      priceId: "price_test",
      paidThrough: clock + 86_400_000,
    },
  ];
  tables.classSessions.push(
    {
      ...friday,
      _id: "previous-month",
      sessionDate: "2026-10-30",
      status: "Completed",
    },
    {
      ...friday,
      _id: "covered",
      teacherIds: ["teacher", "other-teacher"],
      status: "Completed",
    },
    { ...friday, _id: "cancelled", status: "Cancelled" },
    { ...friday, _id: "pending" },
    {
      ...friday,
      _id: "future",
      sessionDate: "2026-11-27",
      status: "Completed",
    },
    {
      ...friday,
      _id: "out-of-scope",
      gymIds: ["elsewhere"],
      status: "Completed",
    },
  );
  tables.classSessionLogs.push(
    ...[
      "monday",
      "previous-month",
      "cancelled",
      "pending",
      "future",
      "out-of-scope",
    ].map((sessionId) => ({ sessionId, ledByTeacherId: "teacher" })),
    { sessionId: "covered", ledByTeacherId: "other-teacher" },
  );
  const identity = (subject: string) => ({
    ...ctx,
    auth: { getUserIdentity: async () => ({ subject }) },
  });
  const teacherHistory = await handler(getTeacherClassHistory)(ctx, {});
  assert.deepEqual(
    teacherHistory.classes.map((item: { sessionId: string }) => item.sessionId),
    ["monday", "previous-month"],
  );
  assert.deepEqual(teacherHistory.classes[0].units, ["Centro"]);
  assert.deepEqual(teacherHistory.monthly, { month: "2026-11", classes: 1, minutes: 75 });
  assert.equal(
    await handler(getTeacherClassHistory)(ctx, { teacherId: "other-teacher" }),
    null,
  );
  await assert.rejects(
    handler(getMonthlyTeachingCounts)(ctx, { month: "2026-11" }),
    /admin role required/,
  );
  await assert.rejects(
    handler(getTeacherClassHistory)(identity("student-login"), {}),
    /teacher or admin role/,
  );

  const admin = identity("admin-login");
  assert.equal(
    await handler(getTeacherClassHistory)(admin, { teacherId: "outside" }),
    null,
  );
  assert.equal(
    (
      await handler(getTeacherClassHistory)(admin, {
        teacherId: "other-teacher",
      })
    ).classes[0].sessionId,
    "covered",
  );
  assert.deepEqual(
    new Map(
      (
        await handler(getMonthlyTeachingCounts)(admin, { month: "2026-11" })
      ).map((row: { teacherId: string; total: number }) => [
        row.teacherId,
        row.total,
      ]),
    ),
    new Map([
      ["teacher", 1],
      ["other-teacher", 1],
    ]),
  );
  assert.deepEqual(
    await handler(getMonthlyTeachingCounts)(admin, { month: "2026-10" }),
    [{ teacherId: "teacher", total: 1 }],
  );
});


test("session details expose a student's own participation and only give authorized staff a minimal roster", async () => {
  const {ctx, tables} = fixture();
  tables.students[1].email = "private@example.com";
  tables.students[1].phone = "21999999999";
  tables.students[1].dateOfBirth = "2017-01-20";
  tables.students[1].plan = { type: "Mensal", isActive: true };
  tables.enrollments.push({
    _id: "enroll-ana", classSessionId: "monday", studentId: "other-student", status: "Confirmed",
  });
  tables.teachers.push(
    { _id: "unassigned", clerkUserId: "unassigned-login", gymIds: ["gym"], userType: "Normal" },
    { _id: "admin", clerkUserId: "admin-login", gymIds: ["gym"], userType: "Admin" },
    { _id: "outsider", clerkUserId: "outside-login", gymIds: ["elsewhere"], userType: "Normal" },
  );
  const login = (subject: string) => ({...ctx, auth: {getUserIdentity: async () => ({subject})}});
  const detail = (subject: string, classSessionId = "monday") =>
    handler(getClassSessionDetail)(login(subject), {classSessionId});

  const student = await detail("student-login");
  assert.deepEqual(student.enrolledStudents, []);
  assert.equal(student.currentUserEnrollment, "Confirmed");
  assert.equal((await detail("student-login", "tuesday")).currentUserAttendance, "Absent");
  assert.equal(student.canManageRoster, false);
  assert.deepEqual((await detail("unassigned-login")).enrolledStudents, []);
  await assert.rejects(detail("outside-login"), /academy access required/);
  await assert.rejects(handler(getSessionRoster)(login("student-login"), {classSessionId: "monday"}), /teacher assigned/);

  for (const subject of ["teacher-login", "admin-login"]) {
    const staff = await detail(subject);
    assert.deepEqual(staff.enrolledStudents[1], {
      id: "enroll-ana", name: "Ana", enrollment: "Confirmed", attendance: null,
    });
    assert.equal(staff.canManageRoster, true);
    const roster = await handler(getSessionRoster)(login(subject), {classSessionId: "monday"});
    assert.deepEqual(roster[1].student, {name: "Ana"});
  }
});

test("an expired academy blocks staff and students while preserving sign-in and academy selection", async (t) => {
  t.mock.method(Date, "now", () => clock);
  const {ctx, tables} = fixture();
  tables.billingAccounts[0].paidThrough = clock - 1;
  const teacher = { ...ctx, auth: {getUserIdentity: async () => ({subject: "teacher-login"})} };
  assert.equal((await handler(getOnboardingStatus)(ctx, {})).academySubscriptionInactive, true);
  assert.equal((await handler(getOnboardingStatus)(teacher, {})).academySubscriptionInactive, true);
  await assert.rejects(handler(getOverview)(ctx, {refreshDay: today}), /SUBSCRIPTION_REQUIRED/);
  await assert.rejects(handler(getMyEnrollmentForSession)(ctx, {classSessionId: "monday"}), /SUBSCRIPTION_REQUIRED/);
  await assert.rejects(handler(getStaffClasses)(teacher, {}), /SUBSCRIPTION_REQUIRED/);
  await assert.rejects(handler(markStaffSessionPresence)(teacher, {
    sessionId: "monday", studentId: "other-student",
  }), /SUBSCRIPTION_REQUIRED/);
  tables.billingAccounts[0].paidThrough = clock + 1;
  assert.equal((await handler(getOnboardingStatus)(ctx, {})).academySubscriptionInactive, undefined);
  assert.equal((await handler(getOverview)(ctx, {refreshDay: today})).profile.name, "Igor Miguel");
});

test("staff can correct an attendance mark while keeping the student's confirmation", async (t) => {
  t.mock.method(Date, "now", () => clock);
  const {ctx, tables} = fixture("teacher-login");
  const correct = (studentId: string, status: string) =>
    handler(correctStaffSessionAttendance)(ctx, {sessionId: "monday", studentId, status});
  const log = () => handler(getStaffSessionLog)(ctx, {sessionId: "monday"});
  const status = (result: any) => result.students.find((student: any) => student.id === "student")?.status;
  await correct("student", "Present");
  const updated = await log();
  assert.equal(status(updated), "Present");
  assert.equal(updated.students.find((student: any) => student.id === "student").confirmedByStudent, true);
  assert.equal(updated.session.date, "2026-11-16");
  assert.equal(updated.session.status, "Completed");
  await correct("student", "Absent");
  assert.equal(status(await log()), "Absent");
  await correct("student", "Unmarked");
  assert.equal(status(await log()), "Confirmed");
  assert.equal(tables.enrollments[0].status, "Confirmed");
  tables.students.push({_id: "outside", gymIds: ["elsewhere"]});
  await assert.rejects(correct("outside", "Absent"), /alunos da academia/);
});

test("rescheduling preserves confirmations and gives the substitute access to the new occurrence", async (t) => {
  let now = clock;
  t.mock.method(Date, "now", () => now);
  const { ctx, tables, friday } = fixture("teacher-login");
  const classId = "class-intro";
  const original = "2026-11-27";
  const destination = "2026-11-28";
  tables.teachers.push({
    _id: "substitute", name: "Ana Costa", clerkUserId: "substitute-login", gymIds: ["gym"],
  });
  tables.classSessions.push({
    ...friday, _id: "upcoming", sessionDate: original,
    startsAt: Date.parse(original + "T10:00:00Z"),
    endsAt: Date.parse(original + "T11:15:00Z"), updatedAt: now - 1,
  });
  tables.enrollments.push({
    _id: "upcoming-enrollment", classSessionId: "upcoming", studentId: "student", status: "Confirmed",
  });
  const login = (subject: string) => ({ ...ctx, auth: { getUserIdentity: async () => ({ subject }) } });
  const student = login("student-login");
  const substitute = login("substitute-login");
  const getOccurrence = (date: string) =>
    handler(getStaffScheduleOccurrence)(ctx, { classId, date });
  const occurrence = await getOccurrence(original);
  const args = {
    classId, date: original, sessionId: occurrence.sessionId, revision: occurrence.revision,
    change: { type: "update", date: destination, startTime: "18:30", substituteTeacherId: "substitute" },
  };

  assert.equal(await handler(changeStaffScheduleOccurrence)(ctx, args), "upcoming");
  await assert.rejects(handler(changeStaffScheduleOccurrence)(ctx, args), /não está disponível/);
  await assert.rejects(handler(changeStaffScheduleOccurrence)(substitute, args), /foi alterada/);
  assert.equal((await getOccurrence(original)).date, destination);
  assert.equal((await getOccurrence(original)).canEdit, false);
  assert.equal((await getOccurrence(destination)).sessionId, "upcoming");
  assert.equal((await handler(getStaffClasses)(substitute, {})).classes.length, 1);
  assert.deepEqual((await handler(getSchedule)(student, { date: original })), []);
  const [moved] = await handler(getSchedule)(student, { date: destination });
  assert.equal(moved.scheduleStatus, "Rescheduled");
  assert.equal(moved.startsAt, Date.parse(destination + "T21:30:00Z"));
  assert.equal(moved.endsAt - moved.startsAt, 75 * 60_000);
  assert.equal(moved.confirmed, true);
  assert.deepEqual(moved.teachers, ["Ana Costa"]);
  const [next] = await handler(getSchedule)(student, { date: "2026-12-04" });
  assert.equal(next.sessionId, null);
  assert.deepEqual(next.teachers, ["Carlos Silva"]);
  assert.deepEqual(tables.classes[0].teacherIds, ["teacher"]);

  now = Date.parse(destination + "T23:00:00Z");
  await assert.rejects(handler(confirmClass)(student, { classId, date: original }), /não está disponível/);
  await assert.rejects(handler(recordClassDate)(ctx, { classId, date: original }), /foi reagendada/);
  await handler(saveStaffSessionLog)(substitute, { sessionId: "upcoming", notes: "Treino de guarda" });
  const history = await handler(getTeacherClassHistory)(substitute, {});
  assert.equal(history.classes[0].date, destination);
  assert.equal(history.classes[0].sessionId, "upcoming");
  assert.equal((await handler(getStaffSessionLog)(substitute, { sessionId: "upcoming" })).leadTeacher.name, "Ana Costa");
});

test("schedule changes require authorized staff and protect future recurring dates and past records", async (t) => {
  let now = clock;
  t.mock.method(Date, "now", () => now);
  const { ctx, tables } = fixture("teacher-login");
  const classId = "class-intro";
  const date = "2026-11-27";
  const args = { classId, date, sessionId: null, revision: null };
  const change = (input: unknown) => handler(changeStaffScheduleOccurrence)(ctx, { ...args, change: input });
  const login = (subject: string) => ({ ...ctx, auth: { getUserIdentity: async () => ({ subject }) } });
  const student = login("student-login");
  tables.teachers.push(
    { _id: "other", name: "Outro", clerkUserId: "other-teacher", gymIds: ["gym"] },
    { _id: "outside", name: "Fora", gymIds: ["elsewhere"] },
  );
  await assert.rejects(handler(changeStaffScheduleOccurrence)(student, { ...args, change: { type: "cancel" } }), /teacher or admin/);
  await assert.rejects(handler(changeStaffScheduleOccurrence)(login("other-teacher"), { ...args, change: { type: "cancel" } }), /não está disponível/);
  await assert.rejects(change({ type: "update", date: "2026-12-04", startTime: "08:00" }), /Já existe uma ocorrência/);
  await assert.rejects(change({ type: "update", date, startTime: "08:00", substituteTeacherId: "outside" }), /professor da academia/);
  await assert.rejects(change({ type: "update", date: today, startTime: "08:00" }), /horário futuros/);
  await assert.rejects(handler(changeStaffScheduleOccurrence)(ctx, {
    ...args, date: "2026-11-16", sessionId: "monday", change: { type: "cancel" },
  }), /ainda não começaram/);

  const cancelledSession = await change({ type: "cancel" });
  const [cancelled] = await handler(getSchedule)(student, { date });
  assert.equal(cancelled.sessionId, cancelledSession);
  assert.equal(cancelled.scheduleStatus, "Cancelled");
  assert.equal(cancelled.confirmed, false);
  assert.equal((await handler(getStaffScheduleOccurrence)(ctx, { classId, date })).canEdit, false);
  const [following] = await handler(getSchedule)(student, { date: "2026-12-04" });
  assert.equal(following.sessionId, null);
  assert.equal(following.scheduleStatus, null);
  now = Date.parse(date + "T23:00:00Z");
  const history = await handler(getStaffClassHistory)(ctx, { classId });
  assert.equal(history.sessions[0]._id, cancelledSession);
  assert.equal(history.sessions[0].status, "Cancelled");
  await assert.rejects(handler(confirmClass)(student, { sessionId: cancelledSession }), /não está disponível/);
  await assert.rejects(handler(recordClassDate)(ctx, { classId, date }), /Já existe um registro/);
});

test("class assignments and session records stay within each of two academies", async (t) => {
  t.mock.method(Date, "now", () => clock);
  const { ctx, tables, friday } = fixture("teacher-login");
  tables.teachers.push(
    { _id: "admin-a", clerkUserId: "admin-a", gymIds: ["gym"], userType: "Admin" },
    { _id: "admin-b", clerkUserId: "admin-b", gymIds: ["elsewhere"], userType: "Admin" },
    { _id: "teacher-b", clerkUserId: "teacher-b", gymIds: ["elsewhere"], userType: "Normal" },
  );
  tables.unities.push({ _id: "unit-b", gymId: "elsewhere", name: "Unidade B" });
  const login = (subject: string) => ({ ...ctx, auth: { getUserIdentity: async () => ({ subject }) } });
  const adminA = login("admin-a");
  const adminB = login("admin-b");
  const create = handler(createClass);
  const update = handler(updateClass);
  const template = {
    gymIds: ["gym"], teacherIds: ["teacher"], unityIds: ["unit"],
    duration: "60 min", startHour: "07:00", weekDays: ["Friday"],
    level: "Beginner", classType: "GI",
  };
  const classA = await create(adminA, template);
  const classB = await create(adminB, { ...template, gymIds: ["elsewhere"], teacherIds: ["teacher-b"], unityIds: ["unit-b"] });
  await assert.rejects(create(adminA, { ...template, unityIds: ["unit-b"] }), /unidades da academia/);
  await assert.rejects(update(adminA, { classId: classA, teacherIds: ["teacher-b"] }), /professores da academia/);
  await assert.rejects(update(adminA, { classId: classB, duration: "50 min" }), /Forbidden/);
  await update(adminB, { classId: classB, duration: "50 min" });

  const registered = await handler(recordClassDate)(ctx, { classId: classA, date: today });
  await handler(saveStaffSessionLog)(ctx, { sessionId: registered, notes: "Aula da academia A" });
  assert.equal((await handler(getStaffSessionLog)(ctx, { sessionId: registered })).notes, "Aula da academia A");
  assert.equal(await handler(getClassSessionById)(adminB, { classSessionId: registered }), null);
  const teacherB = login("teacher-b");
  const registeredB = await handler(recordClassDate)(teacherB, { classId: classB, date: today });
  await handler(saveStaffSessionLog)(teacherB, { sessionId: registeredB, notes: "Aula da academia B" });
  assert.equal((await handler(getStaffSessionLog)(teacherB, { sessionId: registeredB })).notes, "Aula da academia B");
  assert.equal(await handler(getClassSessionById)(adminA, { classSessionId: registeredB }), null);
  await assert.rejects(handler(getStaffSessionLog)(adminA, {sessionId:registeredB}), /não está disponível no histórico/);

  const summary = (viewer: typeof ctx, classId: string) =>
    handler(getStaffClassMonthSummary)(viewer, { classId, month: "2026-11" });
  const occurrences = (viewer: typeof ctx, classId: string) =>
    handler(getStaffUpcomingOccurrences)(viewer, { classId, refreshDay: today });
  assert.equal((await summary(ctx, classA))[0].teacherNames[0], "Carlos Silva");
  assert.deepEqual(await summary(adminA, classB), []);
  assert.deepEqual(await summary(adminB, classA), []);
  assert.deepEqual(await occurrences(teacherB, classA), []);
  assert.equal((await occurrences(ctx, classA))[0].date, "2026-11-27");

  tables.classSessions.push({ ...friday, classId: classB, _id: "historical-inconsistent-scope" });
  const historicalId = "historical-inconsistent-scope";
  assert.equal(await handler(getClassSessionById)(adminA, { classSessionId: historicalId }), null);
  await assert.rejects(handler(getSessionRoster)(adminA, { classSessionId: historicalId }), /another or unpaid academy/);
  await assert.rejects(handler(saveStaffSessionLog)(ctx, { sessionId: historicalId, notes: "" }), /não está disponível/);
  await assert.rejects(handler(confirmClass)(login("student-login"), { sessionId: historicalId }), /não está disponível/);
});

test("switching siblings keeps schedules, payments and attendance scoped to the selected child", async (t) => {
  t.mock.method(Date, "now", () => clock);
  const {ctx, tables} = fixture();
  tables.gyms = [{_id: "gym", name: "Academia"}];
  tables.academySelections = [];
  tables.students[0].guardianEmail = "parent@example.com";
  tables.students[1].guardianEmail = "parent@example.com";
  tables.students[1].clerkUserId = "student-login";
  tables.students[1].plan = { type: "Mensal", startDate: "2026-10-10", isActive: true };
  await handler(selectAcademy)(ctx, {gymId: "gym", studentId: "student"});
  const first = await handler(getOverview)(ctx, {refreshDay: today});
  assert.equal(first.profile.name, "Igor Miguel");
  assert.equal(first.payments.lastPayment, "2026-11-10");
  await handler(selectAcademy)(ctx, {gymId: "gym", studentId: "other-student"});
  const second = await handler(getOverview)(ctx, {refreshDay: today});
  assert.equal(second.profile.name, "Ana");
  assert.equal(second.payments.lastPayment, "2026-11-17");
  assert.equal(second.classes[0].studentId, "other-student");
  assert.equal(second.week.total, 0);
  await assert.rejects(handler(confirmClass)(ctx, {sessionId: "monday", studentId: "student"}), /perfil selecionado mudou/);
  await assert.rejects(handler(cancelEnrollment)(ctx, {classSessionId: "monday", studentId: "student"}), /perfil selecionado mudou/);
  await assert.rejects(handler(confirmClass)(ctx, {sessionId: "monday"}), /perfil selecionado mudou/);
  await handler(confirmClass)(ctx, {sessionId: "monday", studentId: "other-student"});
  assert.equal(tables.enrollments.at(-1)?.studentId, "other-student");
  assert.equal(tables.enrollments[0].status, "Confirmed");
  await handler(cancelEnrollment)(ctx, {classSessionId: "monday", studentId: "other-student"});
  assert.equal(tables.enrollments.at(-1)?.status, "Cancelled");
  assert.equal(tables.enrollments[0].status, "Confirmed");
});

test("staff home skips cancelled and moved dates and uses the assigned substitute", async (t) => {
  t.mock.method(Date, "now", () => Date.parse(today + "T09:00:00Z"));
  const { ctx, tables, friday } = fixture("teacher-login");
  const next = (viewer = ctx) =>
    handler(getTeacherNextToday)(viewer, { refreshMinute: 1 });
  assert.equal((await next()).classId, "class-intro");
  tables.classSessions.push({
    ...friday,
    _id: "today-cancelled",
    status: "Cancelled",
  });
  assert.equal(await next(), null);
  tables.classSessions.pop();
  tables.classSessions.push({
    ...friday,
    _id: "moved",
    sessionDate: "2026-11-21",
    originalSessionDate: today,
  });
  assert.equal(await next(), null);
  tables.classSessions.pop();
  tables.teachers.push({
    _id: "substitute",
    name: "Ana Costa",
    clerkUserId: "substitute-login",
    gymIds: ["gym"],
  });
  tables.classSessions.push({
    ...friday,
    _id: "covered",
    teacherIds: ["substitute"],
  });
  assert.equal(await next(), null);
  assert.equal(
    (
      await next({
        ...ctx,
        auth: {
          getUserIdentity: async () => ({ subject: "substitute-login" }),
        },
      })
    ).classId,
    "class-intro",
  );
});
