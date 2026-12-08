import { Stack, useLocalSearchParams } from "expo-router";
import type { Id } from "@/lib/data";
import { Access } from "@/lib/session";
import { StudentEditor } from "@/screens/students";

export default function Route() {
  const { id } = useLocalSearchParams<{ id?: Id<"students"> }>();
  return (
    <Access admin>
      <Stack.Screen options={{ title: "Cadastro do aluno" }} />
      <StudentEditor id={id} />
    </Access>
  );
}
