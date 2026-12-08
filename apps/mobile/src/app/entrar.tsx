import { AuthView } from "@clerk/expo/native";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Copy, Title, colors } from "@/components/ui";

export default function SignIn() {
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.intro}>
        <Title>My BJJ Academy</Title>
        <Copy>Use o e-mail cadastrado pela sua academia para entrar.</Copy>
      </View>
      <View style={styles.auth}>
        <AuthView mode="signInOrUp" isDismissible={false} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  intro: { padding: 20, gap: 6 },
  auth: { flex: 1 },
});
