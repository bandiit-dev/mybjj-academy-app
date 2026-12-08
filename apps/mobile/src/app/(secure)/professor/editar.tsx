import { Stack, useLocalSearchParams } from "expo-router";
import type { Id } from "@/lib/data";
import { Access } from "@/lib/session";
import { TeacherEditor } from "@/screens/academy";

export default function Route() {
  const { id } = useLocalSearchParams<{ id?: Id<"teachers"> }>();
  return (
    <Access admin>
      <Stack.Screen options={{ title: "Cadastro do professor" }} />
      <TeacherEditor id={id} />
    </Access>
  );
}
