import { Stack } from "expo-router";
import { Access } from "@/lib/session";
import { TeacherHistory } from "@/screens/academy";

export default function Route() {
  return (
    <Access>
      <Stack.Screen options={{ headerShown: false }} />
      <TeacherHistory />
    </Access>
  );
}
