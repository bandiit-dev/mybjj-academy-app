import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { colors } from "@/components/ui";
import { useProfile } from "@/lib/session";

export default function TabsLayout() {
  const profile = useProfile();
  const student = !profile.isAdmin && profile.profileType === "student";
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Início",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home-outline" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="aulas"
        options={{
          title: "Aulas",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="calendar-outline" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="conta"
        options={{
          title: student ? "Perfil" : "Mais",
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name={student ? "person-outline" : "grid-outline"}
              color={color}
              size={size}
            />
          ),
        }}
      />
    </Tabs>
  );
}
