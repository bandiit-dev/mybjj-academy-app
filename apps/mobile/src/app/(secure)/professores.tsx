import { Stack } from "expo-router";
import { Access } from "@/lib/session";
import { Teachers } from "@/screens/academy";

export default function Route() {
  return (
    <Access admin>
      <Stack.Screen options={{ title: "Professores" }} />
      <Teachers />
    </Access>
  );
}
