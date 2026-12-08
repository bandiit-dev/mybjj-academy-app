import { Image, StyleSheet, View, useWindowDimensions } from "react-native";

const pattern = require("../../assets/splash/pattern.png");
const logo = require("../../assets/splash/logo.png");

export function LaunchScreen({ onLayout }: { onLayout: () => void }) {
  const { width } = useWindowDimensions();
  const artworkWidth = Math.min((width * 392) / 390, 490);

  return (
    <View style={styles.screen} onLayout={onLayout} testID="launch-screen">
      <Image source={pattern} resizeMode="stretch" style={styles.pattern} />
      <View
        accessibilityRole="image"
        accessibilityLabel="My BJJ Academy"
        style={[
          styles.logoFrame,
          { width: artworkWidth, height: artworkWidth / 4 },
        ]}
      >
        <Image
          source={logo}
          resizeMode="stretch"
          style={{
            width: artworkWidth,
            height: artworkWidth,
            top: -(artworkWidth / 4) * 1.3226,
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  pattern: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
    opacity: 0.3,
  },
  logoFrame: { overflow: "hidden" },
});
