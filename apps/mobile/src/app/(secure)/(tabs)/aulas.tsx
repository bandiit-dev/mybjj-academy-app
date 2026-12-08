import { useLocalSearchParams } from "expo-router";
import { Classes } from "@/screens/classes";
import { StudentSchedule } from "@/screens/student";
import { useProfile } from "@/lib/session";

export default function Aulas() {
  const profile = useProfile();
  const { dia } = useLocalSearchParams<{ dia?: string }>();
  const date = dia && /^\d{4}-\d{2}-\d{2}$/.test(dia) ? dia : undefined;
  return profile.profileType === "student" && !profile.isAdmin ? (
    <StudentSchedule key={date} initialDate={date} />
  ) : (
    <Classes />
  );
}
