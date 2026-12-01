import { insertAcademyStudent } from "./lib/academyStudents";
import { v } from "convex/values";

import type { Id } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";
import {
  academyToday,
  addPlanMonths,
  periodAt,
  PLAN_MONTHS,
  type StudentPlan,
} from "./lib/studentPlans";
import { formatUnityAddress, toIsoDate, WEEK_DAYS, type Belt } from "./lib/validators";

function assertSeedSecret(secret: string) {
  const expected = process.env.SEED_SECRET;

  if (!expected) {
    throw new Error("SEED_SECRET is not configured");
  }

  if (secret !== expected) {
    throw new Error("Invalid seed secret");
  }
}

function addDays(baseDate: string, days: number): string {
  const d = new Date(`${baseDate}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function atUtc(dateIso: string, hour: number, minute: number): number {
  return new Date(`${dateIso}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00.000Z`).getTime();
}

export const seedDemoData = internalMutation({
  args: {
    secret: v.string(),
    adminClerkUserId: v.optional(v.string()),
    teacherClerkUserId: v.optional(v.string()),
    studentClerkUserId: v.optional(v.string())
  },
  handler: async (ctx, args) => {
    assertSeedSecret(args.secret);

    const now = Date.now();
    const adminClerkUserId = args.adminClerkUserId ?? "user_test_admin";
    const teacherClerkUserId = args.teacherClerkUserId ?? "user_test_teacher";
    const studentClerkUserId = args.studentClerkUserId ?? "user_test_student";

    const teamName = "MyBJJ Academy Team";
    const existingTeams = await ctx.db.query("teams").collect();
    const existingTeam = existingTeams.find((team) => team.name === teamName);
    const teamId =
      existingTeam?._id ??
      (await ctx.db.insert("teams", {
        name: teamName,
        leader: "Coach Alan",
        logo: "https://images.unsplash.com/photo-1517649763962-0c623066013b",
        history: "Seeded team for local development and acceptance tests.",
        founded: "2016-08-01",
        createdAt: now,
        updatedAt: now
      }));

    const gymCnpj = "12.345.678/0001-90";
    const existingGym = await ctx.db
      .query("gyms")
      .withIndex("by_cnpj", (q) => q.eq("cnpj", gymCnpj))
      .unique();

    const gymId =
      existingGym?._id ??
      (await ctx.db.insert("gyms", {
        name: "MyBJJ Academy HQ",
        cnpj: gymCnpj,
        phone: "+55 11 90000-0000",
        email: "hq@mybjjacademy.com.br",
        unityIds: [],
        founded: "2015-05-20",
        teamId,
        branding: {
          logoUrl: "https://images.unsplash.com/photo-1584483766114-2cea6facdf57",
          primaryColor: "#111827",
          secondaryColor: "#E5E7EB"
        },
        teacherIds: [],
        createdAt: now,
        updatedAt: now
      }));

    const existingUnities = await ctx.db
      .query("unities")
      .withIndex("by_gymId", (q) => q.eq("gymId", gymId))
      .collect();
    const unityId =
      existingUnities[0]?._id ??
      (await ctx.db.insert("unities", {
        address: "Av. Paulista, 1000 - Bela Vista, São Paulo - SP",
        gymId,
        createdAt: now,
        updatedAt: now
      }));

    const existingAdminTeacher = await ctx.db
      .query("teachers")
      .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", adminClerkUserId))
      .collect();
    const adminTeacherId =
      existingAdminTeacher.find((profile) => profile.gymIds.includes(gymId))?._id ??
      (await ctx.db.insert("teachers", {
        clerkUserId: adminClerkUserId,
        name: "Admin User",
        email: "admin@mybjjacademy.com.br",
        phone: "+55 11 98888-0001",
        belt: "Black",
        degree: 3,
        gymIds: [gymId],
        unityIds: [unityId],
        role: "Head Coach",
        picture: "",
        classType: "GI",
        classIds: [],
        userType: "Admin",
        createdAt: now,
        updatedAt: now
      }));

    const existingTeacher = await ctx.db
      .query("teachers")
      .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", teacherClerkUserId))
      .collect();
    const teacherId =
      existingTeacher.find((profile) => profile.gymIds.includes(gymId))?._id ??
      (await ctx.db.insert("teachers", {
        clerkUserId: teacherClerkUserId,
        name: "Professor Teste",
        email: "teacher@mybjjacademy.com.br",
        phone: "+55 11 98888-0002",
        belt: "Brown",
        degree: 2,
        gymIds: [gymId],
        unityIds: [unityId],
        role: "Instructor",
        picture: "",
        classType: "NOGI",
        classIds: [],
        userType: "Normal",
        createdAt: now,
        updatedAt: now
      }));

    const existingStudent = await ctx.db
      .query("students")
      .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", studentClerkUserId))
      .collect();
    const studentId =
      existingStudent.find((profile) => profile.gymIds.includes(gymId))?._id ??
      (await insertAcademyStudent(ctx, {
        clerkUserId: studentClerkUserId,
        name: "Aluno Teste",
        email: "student@mybjjacademy.com.br",
        phone: "+55 11 98888-0003",
        belt: "White",
        degree: 1,
        gymIds: [gymId],
        unityIds: [unityId],
        picture: "",
        userType: "Normal",
        createdAt: now,
        updatedAt: now
      }));

    const gym = await ctx.db.get(gymId);
    if (gym) {
      const nextTeacherIds = Array.from(new Set([...gym.teacherIds, adminTeacherId, teacherId]));
      const nextUnityIds = Array.from(new Set([...gym.unityIds, unityId]));
      await ctx.db.patch(gymId, {
        teamId,
        teacherIds: nextTeacherIds,
        unityIds: nextUnityIds,
        updatedAt: now
      });
    }

    const existingClasses = await ctx.db.query("classes").collect();
    const existingClass = existingClasses.find(
      (entry) =>
        entry.startHour === "07:00" &&
        entry.classType === "GI" &&
        entry.level === "Beginner" &&
        entry.teacherIds.includes(teacherId)
    );

    const classId =
      existingClass?._id ??
      (await ctx.db.insert("classes", {
        teacherIds: [teacherId],
        gymIds: [gymId],
        unityIds: [unityId],
        duration: "60 min",
        startHour: "07:00",
        level: "Beginner",
        classType: "GI",
        weekDays: ["Monday", "Wednesday", "Friday"],
        createdAt: now,
        updatedAt: now
      }));

    const teacherDoc = await ctx.db.get(teacherId);
    if (teacherDoc && !teacherDoc.classIds.includes(classId)) {
      await ctx.db.patch(teacherId, {
        classIds: [...teacherDoc.classIds, classId],
        updatedAt: now
      });
    }

    const today = toIsoDate();
    const sessionDates = [addDays(today, 1), addDays(today, 3)];

    const classSessionsForClass = await ctx.db
      .query("classSessions")
      .withIndex("by_classId", (q) => q.eq("classId", classId))
      .collect();

    const sessionIds: Id<"classSessions">[] = [];
    for (const sessionDate of sessionDates) {
      const existingSession = classSessionsForClass.find((entry) => entry.sessionDate === sessionDate);

      const sessionId =
        existingSession?._id ??
        (await ctx.db.insert("classSessions", {
          classId,
          sessionDate,
          startsAt: atUtc(sessionDate, 7, 0),
          endsAt: atUtc(sessionDate, 8, 0),
          teacherIds: [teacherId],
          gymIds: [gymId],
          unityIds: [unityId],
          status: "Scheduled",
          notes: "Seed demo session",
          createdAt: now,
          updatedAt: now
        }));

      sessionIds.push(sessionId);
    }

    const primarySessionId = sessionIds[0];
    const existingEnrollment = await ctx.db
      .query("enrollments")
      .withIndex("by_classSessionId_studentId", (q) =>
        q.eq("classSessionId", primarySessionId).eq("studentId", studentId)
      )
      .unique();

    if (!existingEnrollment) {
      await ctx.db.insert("enrollments", {
        classSessionId: primarySessionId,
        studentId,
        status: "Confirmed",
        confirmedAt: now,
        createdAt: now,
        updatedAt: now
      });
    }

    const existingAttendance = await ctx.db
      .query("attendance")
      .withIndex("by_classSessionId_studentId", (q) =>
        q.eq("classSessionId", primarySessionId).eq("studentId", studentId)
      )
      .unique();

    if (!existingAttendance) {
      await ctx.db.insert("attendance", {
        classSessionId: primarySessionId,
        studentId,
        status: "Present",
        markedByTeacherId: teacherId,
        markedAt: now,
        createdAt: now,
        updatedAt: now
      });
    }

    return {
      teamId,
      gymId,
      unityId,
      classId,
      sessionIds,
      users: {
        adminTeacherId,
        teacherId,
        studentId
      },
      clerkUserIds: {
        adminClerkUserId,
        teacherClerkUserId,
        studentClerkUserId
      }
    };
  }
});

const demoCnpj = "00.000.000/0000-00";
const demoEmail = "academia-demo@example.test";
const demoPrice = "price_mybjj_development_seed";
const firstNames = [
  "Beatriz",
  "Gabriel",
  "Marina",
  "Pedro",
  "Camila",
  "Rafael",
  "Isabela",
  "André",
  "Sofia",
  "Mateus",
  "Carolina",
  "Bruno",
];
const lastNames = ["Silva", "Almeida", "Pereira", "Lima", "Moreira"];
const ranks = [
  "White",
  "Blue",
  "White",
  "Purple",
  "Brown",
  "GrayWhite",
  "Yellow",
  "Green",
  "Black",
] as const satisfies readonly Belt[];
const classes = [
  {
    days: ["Monday", "Wednesday", "Friday"],
    time: "07:00",
    unit: 0,
    teacher: 0,
    level: "Beginner",
    modality: "GI",
  },
  {
    days: ["Monday", "Wednesday", "Friday"],
    time: "19:00",
    unit: 0,
    teacher: 1,
    level: "Advanced",
    modality: "NOGI",
  },
  {
    days: ["Tuesday", "Thursday"],
    time: "17:00",
    unit: 0,
    teacher: 2,
    level: "Beginner",
    modality: "GI",
  },
  {
    days: ["Monday", "Wednesday"],
    time: "18:00",
    unit: 1,
    teacher: 3,
    level: "Beginner",
    modality: "GI",
  },
  {
    days: ["Tuesday", "Thursday"],
    time: "20:00",
    unit: 1,
    teacher: 3,
    level: "Advanced",
    modality: "NOGI",
  },
  {
    days: ["Saturday"],
    time: "10:00",
    unit: 1,
    teacher: 1,
    level: "Advanced",
    modality: "GI",
  },
  {
    days: ["Tuesday", "Thursday"],
    time: "19:00",
    unit: 2,
    teacher: 4,
    level: "Beginner",
    modality: "NOGI",
  },
  {
    days: ["Monday", "Wednesday", "Saturday"],
    time: "11:00",
    unit: 2,
    teacher: 4,
    level: "Advanced",
    modality: "GI",
  },
] as const;

export const seedDevelopmentData = internalMutation({
  args: {
    secret: v.string(),
    developmentUrl: v.string(),
    admin: v.object({ id: v.string(), email: v.string() }),
    guardian: v.object({ id: v.string(), email: v.string() }),
    student: v.object({ id: v.string(), email: v.string() }),
  },
  handler: async (
    ctx,
    { secret, developmentUrl, admin, guardian, student },
  ) => {
    assertSeedSecret(secret);
    if (process.env.CONVEX_CLOUD_URL !== developmentUrl) {
      throw new Error(
        "O seed precisa ser executado no deployment de desenvolvimento configurado.",
      );
    }
    const emails = [admin.email, guardian.email, student.email];
    if (
      new Set([admin.id, guardian.id, student.id]).size !== 3 ||
      new Set(emails).size !== 3 ||
      emails.some((email) => !email.endsWith("+clerk_test@example.com"))
    ) {
      throw new Error("Use três contas de teste distintas do Clerk.");
    }

    const now = Date.now();
    const today = academyToday(now);
    const paidThrough = now + 365 * 86_400_000;
    const existing = await ctx.db
      .query("gyms")
      .withIndex("by_cnpj", (q) => q.eq("cnpj", demoCnpj))
      .unique();
    if (existing) {
      const billing = await ctx.db
        .query("billingAccounts")
        .withIndex("by_gymId", (q) => q.eq("gymId", existing._id))
        .unique();
      const ownsProfile = async (
        account: typeof guardian,
        dependent: boolean,
      ) =>
        (
          await ctx.db
            .query("students")
            .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", account.id))
            .collect()
        ).some(
          (profile) =>
            profile.gymIds.includes(existing._id) &&
            (dependent
              ? profile.guardianEmail === account.email
              : !profile.guardianEmail && profile.email === account.email),
        );
      if (
        existing.email !== demoEmail ||
        billing?.priceId !== demoPrice ||
        billing.ownerClerkUserId !== admin.id ||
        !(await ownsProfile(guardian, true)) ||
        !(await ownsProfile(guardian, false)) ||
        !(await ownsProfile(student, false))
      ) {
        throw new Error(
          "Já existe uma academia com os identificadores do seed, mas os vínculos de teste são diferentes.",
        );
      }
      await ctx.db.patch(billing._id, {
        paidThrough,
        currentPeriodEnd: paidThrough,
        updatedAt: now,
      });
      return { gymId: existing._id, reused: true };
    }

    const stamp = { createdAt: now, updatedAt: now };
    const gymId = await ctx.db.insert("gyms", {
      name: "Academia Tatame Demo",
      cnpj: demoCnpj,
      email: demoEmail,
      phone: "",
      founded: "2016-08-01",
      teamId: null,
      teamName: "Equipe Tatame Demo",
      unityIds: [],
      teacherIds: [],
      studentPaymentDueDay: 5,
      studentPaymentRemindersEnabled: false,
      branding: { primaryColor: "#18181b", secondaryColor: "#71717a" },
      ...stamp,
    });
    const unitIds = await Promise.all(
      ["Centro", "Tijuca", "Barra"].map((name, index) => {
        const addressDetails = {
          street: "Rua de Demonstração",
          number: String(100 + index * 20),
          complement: "",
          district: name,
          city: "Rio de Janeiro",
          state: "RJ",
          postalCode: "20000-000",
        };
        return ctx.db.insert("unities", {
          gymId,
          name,
          addressDetails,
          address: formatUnityAddress(addressDetails),
          ...stamp,
        });
      }),
    );
    const instructors = [
      "Paulo Demo",
      "Renata Azevedo",
      "Felipe Costa",
      "Larissa Souza",
      "Diego Carvalho",
    ];
    const teacherIds = await Promise.all(
      instructors.map((name, index) =>
        ctx.db.insert("teachers", {
          clerkUserId:
            index === 0 ? admin.id : `seed_tatame_demo_teacher_${index}`,
          name,
          email: index === 0 ? admin.email : `professor${index}@example.test`,
          phone: "",
          belt: index < 3 ? "Black" : "Brown",
          degree: index % 3,
          gymIds: [gymId],
          unityIds: [unitIds[index < 3 ? 0 : index - 2]],
          role: index === 0 ? "Proprietário" : "Professor",
          picture: "",
          classType: "GI_NOGI",
          classIds: [],
          userType: index === 0 ? "Admin" : "Normal",
          ...stamp,
        }),
      ),
    );
    await ctx.db.patch(gymId, { unityIds: unitIds, teacherIds });
    await ctx.db.insert("billingAccounts", {
      ownerClerkUserId: admin.id,
      gymId,
      priceId: demoPrice,
      status: "active",
      plan: "full",
      paidThrough,
      currentPeriodEnd: paidThrough,
      checkoutAttempt: 0,
      cancelAtPeriodEnd: false,
      stripeSyncedAt: 0,
      lastEventCreated: 0,
      ...stamp,
    });

    const year = Number(today.slice(0, 4));
    const household = [
      "Mariana Ribeiro",
      "Ana Ribeiro",
      "Lucas Ribeiro",
      "Júlia Ribeiro",
    ];
    const names = [
      ...household,
      "Caio Martins",
      ...lastNames.flatMap((last) =>
        firstNames.map((first) => `${first} ${last}`),
      ),
    ];
    const students = await Promise.all(
      names.map(async (name, index) => {
        const child = index >= 1 && index <= 3;
        const independent = index === 4;
        const account =
          index <= 3 ? guardian : independent ? student : undefined;
        const belt: Belt = child
          ? (["GrayWhite", "YellowWhite", "Orange"] as const)[index - 1]
          : independent
            ? "Blue"
            : ranks[index % ranks.length];
        const degree = index <= 4 ? 1 : index % 4;
        const academyChild =
          child || ["GrayWhite", "Yellow", "Green"].includes(belt);
        const age = child
          ? [0, 7, 10, 13][index]
          : academyChild
            ? 13
            : 20 + (index % 23);
        const beltStartedOn = addPlanMonths(
          today,
          -(index === 4 ? 22 : 3 + (index % 22)),
        );
        const degreeAwardedOn = degree ? addPlanMonths(today, -1) : undefined;
        const plan: StudentPlan = {
          type:
            index <= 4 || index % 5 < 3
              ? "Mensal"
              : index % 5 === 3
                ? "Semestral"
                : "Anual",
          startDate: addPlanMonths(`${today.slice(0, 7)}-01`, -12),
          isActive: index < 5 || index % 11 !== 0,
        };
        const id = await insertAcademyStudent(ctx, {
          name,
          email: child ? "" : (account?.email ?? `aluno${index}@example.test`),
          phone: "",
          clerkUserId: account?.id,
          guardianEmail: child ? guardian.email : undefined,
          dateOfBirth: `${year - age}-04-15`,
          belt,
          degree,
          beltStartedOn,
          degreeAwardedOn,
          gymIds: [gymId],
          unityIds: [unitIds[index <= 4 ? 0 : index % unitIds.length]],
          plan,
          picture: "",
          userType: "Normal",
          ...stamp,
        });
        if (degreeAwardedOn) {
          await ctx.db.insert("studentGraduations", {
            studentId: id,
            previousBelt: belt,
            previousDegree: degree - 1,
            belt,
            degree,
            recordedAt: atUtc(degreeAwardedOn, 22, 0),
            effectiveOn: degreeAwardedOn,
            recordedBy: admin.id,
            recordedByName: instructors[0],
          });
        }
        const periodCount = 12 / PLAN_MONTHS[plan.type];
        for (let n = 0; n <= periodCount; n++) {
          if (
            (index + n) % 4 === 0 ||
            (n === periodCount && today.slice(-2) < "05" && index % 2 === 0)
          )
            continue;
          const period = periodAt(plan, n);
          const paidOn = addDays(period.periodStart, 3);
          await ctx.db.insert("studentPayments", {
            studentId: id,
            ...period,
            paid: true,
            paidOn: paidOn < today ? paidOn : today,
            notes: "",
            recordedBy: admin.id,
            ...stamp,
          });
        }
        return {
          id,
          unitId: unitIds[index <= 4 ? 0 : index % unitIds.length],
          active: plan.isActive,
        };
      }),
    );

    let sessions = 0;
    let attendance = 0;
    for (const [index, template] of classes.entries()) {
      const teacherId = teacherIds[template.teacher];
      const unityId = unitIds[template.unit];
      const scope = {
        teacherIds: [teacherId],
        gymIds: [gymId],
        unityIds: [unityId],
      };
      const weekDays = [...template.days];
      const classId = await ctx.db.insert("classes", {
        ...scope,
        weekDays,
        startHour: template.time,
        duration: "60 min",
        level: template.level,
        classType: template.modality,
        ...stamp,
      });
      const instructor = await ctx.db.get(teacherId);
      if (instructor)
        await ctx.db.patch(teacherId, {
          classIds: [...instructor.classIds, classId],
        });
      const roster = students.filter(
        (person) => person.active && person.unitId === unityId,
      );
      for (let offset = -35; offset <= 14; offset++) {
        const sessionDate = addDays(today, offset);
        const weekday =
          WEEK_DAYS[new Date(`${sessionDate}T00:00:00Z`).getUTCDay()];
        if (!weekDays.some((day) => day === weekday)) continue;
        const startsAt = Date.parse(`${sessionDate}T${template.time}:00-03:00`);
        const endsAt = startsAt + 60 * 60_000;
        const cancelled =
          (index === 1 && sessions % 7 === 0) ||
          (index === 6 && offset > 0 && offset < 5);
        const completed = !cancelled && endsAt < now;
        const notes = completed
          ? [
              "Revisão de raspagens.",
              "Passagem de guarda e rolas.",
              "Fundamentos e treino posicional.",
            ][index % 3]
          : undefined;
        const sessionId = await ctx.db.insert("classSessions", {
          ...scope,
          classId,
          sessionDate,
          startsAt,
          endsAt,
          notes,
          status: cancelled
            ? "Cancelled"
            : completed
              ? "Completed"
              : "Scheduled",
          ...stamp,
        });
        sessions++;
        if (completed) {
          await ctx.db.insert("classSessionLogs", {
            sessionId,
            ledByTeacherId: teacherId,
            notes: notes ?? "",
            updatedAt: endsAt,
          });
        }
        if (cancelled) continue;
        for (const [position, person] of roster.entries()) {
          if (position >= 5 && (position + offset + index) % 4 !== 0) continue;
          if (!completed && offset > 4) continue;
          const confirmedAt = Math.min(now, startsAt - 60 * 60_000);
          await ctx.db.insert("enrollments", {
            classSessionId: sessionId,
            studentId: person.id,
            status: "Confirmed",
            confirmedAt,
            createdAt: confirmedAt,
            updatedAt: confirmedAt,
          });
          if (completed && (position + index + offset) % 6 !== 0) {
            await ctx.db.insert("attendance", {
              classSessionId: sessionId,
              studentId: person.id,
              status:
                (position + index + offset) % 7 === 0 ? "Absent" : "Present",
              markedByTeacherId: teacherId,
              markedAt: endsAt,
              createdAt: endsAt,
              updatedAt: endsAt,
            });
            attendance++;
          }
        }
      }
    }
    return {
      gymId,
      students: students.length,
      teachers: teacherIds.length,
      units: unitIds.length,
      classes: classes.length,
      sessions,
      attendance,
    };
  },
});
