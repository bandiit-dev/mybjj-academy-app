import { Stack } from "expo-router";
import { Access } from "@/lib/session";
import { Payments } from "@/screens/home";

export default function Route() {
  return (
    <Access admin>
      <Stack.Screen options={{ title: "Mensalidades" }} />
      <Payments />
    </Access>
  );
}
