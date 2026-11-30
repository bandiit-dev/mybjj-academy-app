import { BELT_LABELS, type Belt } from "./validators";

// Sistema Geral de Graduação v3.3, junho de 2026, artigos 2 e 3.
// https://cbjj.com.br/graduation-system
const youthBelts = [
  "GrayWhite",
  "Gray",
  "GrayBlack",
  "YellowWhite",
  "Yellow",
  "YellowBlack",
  "OrangeWhite",
  "Orange",
  "OrangeBlack",
  "GreenWhite",
  "Green",
  "GreenBlack",
] as const satisfies readonly Belt[];

type BeltReference = {
  nextBeltLabel: string;
  minimumAge: number;
  minimumMonths: number;
};

function reference(
  belt: Belt,
  minimumAge: number,
  minimumMonths = 0,
): BeltReference {
  return { nextBeltLabel: BELT_LABELS[belt], minimumAge, minimumMonths };
}

function nextBeltReference(belt: Belt, age: number): BeltReference {
  const youthIndex = youthBelts.findIndex((item) => item === belt);
  if (belt === "White")
    return age < 16 ? reference("GrayWhite", 4) : reference("Blue", 16);
  if (youthIndex !== -1) {
    if (age >= 16 || belt === "GreenBlack") {
      return youthIndex >= 9
        ? { nextBeltLabel: "Azul ou Roxa", minimumAge: 16, minimumMonths: 0 }
        : reference("Blue", 16);
    }
    const next = youthIndex + 1;
    return reference(youthBelts[next], 4 + Math.floor(next / 3) * 3);
  }
  if (belt === "Blue") return reference("Purple", 16, age < 18 ? 0 : 24);
  if (belt === "Purple") return reference("Brown", 18, 18);
  if (belt === "Brown") return reference("Black", 19, 12);
  return {
    nextBeltLabel: "Vermelha e Preta",
    minimumAge: 49,
    minimumMonths: 31 * 12,
  };
}

function addCalendarMonths(value: string, months: number) {
  const [year, month, day] = value.split("-").map(Number);
  const lastDay = new Date(
    Date.UTC(year, month - 1 + months + 1, 0),
  ).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay)))
    .toISOString()
    .slice(0, 10);
}

export function ibjjfBeltProgress(
  belt: Belt,
  dateOfBirth: string | undefined,
  beltStartedOn: string | undefined,
  today: string,
) {
  if (belt === "Red") return { status: "final" } as const;
  // The existing Coral belt represents both red-and-black and red-and-white.
  if (belt === "Coral") return { status: "manual" } as const;
  if (!dateOfBirth) return { status: "missingBirthDate" } as const;

  const birthYear = Number(dateOfBirth.slice(0, 4));
  const age = Number(today.slice(0, 4)) - birthYear;
  const rule = nextBeltReference(belt, age);
  if (rule.minimumMonths > 0 && !beltStartedOn) {
    return { ...rule, status: "missingBeltDate" } as const;
  }

  // The federation uses the calendar year, rather than the birthday, for the age category.
  const ageDate = `${birthYear + rule.minimumAge}-01-01`;
  const timeDate =
    rule.minimumMonths && beltStartedOn
      ? addCalendarMonths(beltStartedOn, rule.minimumMonths)
      : undefined;
  if (!timeDate && ageDate <= today)
    return { ...rule, status: "noMinimum" } as const;

  const referenceDate = timeDate && timeDate > ageDate ? timeDate : ageDate;
  const daysRemaining = Math.max(
    0,
    (Date.parse(referenceDate) - Date.parse(today)) / 86_400_000,
  );
  return {
    ...rule,
    status: daysRemaining ? ("waiting" as const) : ("reached" as const),
    referenceDate,
    daysRemaining,
  };
}
