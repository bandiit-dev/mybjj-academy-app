import { Tabs } from "expo-router";
import { AppTabs } from "@/components/app-version";
import { useProfile } from "@/lib/session";

export default function TabsLayout() {
  const profile = useProfile();
  const student = !profile.isAdmin && profile.profileType === "student";
  return (
    <Tabs
      tabBar={({ state, navigation }) => (
        <AppTabs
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
          active={
            state.index === 1 ? "/aulas" : state.index === 2 ? "/conta" : "/"
          }
        />
      )}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Início", headerShown: false }}
      />
      <Tabs.Screen
        name="aulas"
        options={{ title: "Aulas", headerShown: false }}
      />
      <Tabs.Screen
        name="conta"
        options={{ title: student ? "Perfil" : "Mais", headerShown: false }}
      />
    </Tabs>
  );
}
