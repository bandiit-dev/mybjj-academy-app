import { Tabs } from "expo-router";
import { AppTabs, appTabRoute } from "@/components/app-version";
import { useProfile } from "@/lib/session";

export default function TabsLayout() {
  const profile = useProfile();
  const student = !profile.isAdmin && profile.profileType === "student";
  return (
    <Tabs
      backBehavior="history"
      screenOptions={{ headerShown: false }}
      tabBar={({ state, navigation }) => (
        <AppTabs
          admin={profile.isAdmin}
          student={student}
          onNavigate={(route) => {
            const name = route === "/" ? "index" : route.slice(1);
            const tab = state.routes.find((item) => item.name === name);
            if (!tab) return;
            const event = navigation.emit({
              type: "tabPress",
              target: tab.key,
              canPreventDefault: true,
            });
            if (
              !event.defaultPrevented &&
              state.routes[state.index].key !== tab.key
            )
              navigation.navigate(tab.name);
          }}
          active={appTabRoute(state.routes[state.index].name)}
        />
      )}
    >
      <Tabs.Screen name="index" options={{ title: "Início" }} />
      <Tabs.Screen name="aulas" options={{ title: "Aulas" }} />
      <Tabs.Protected guard={profile.isAdmin}>
        <Tabs.Screen name="professores" options={{ title: "Professores" }} />
        <Tabs.Screen name="mensalidades" options={{ title: "Mensalidades" }} />
      </Tabs.Protected>
      <Tabs.Screen
        name="conta"
        options={{ title: student ? "Perfil" : "Mais" }}
      />
    </Tabs>
  );
}
