import { Stack } from "expo-router";
import { Access } from "@/lib/session";
import { Students } from "@/screens/students";

export default function Route() {
  return (
    <Access admin>
      <Stack.Screen options={{ headerShown: false }} />
      <Students />
    </Access>
  );
}
