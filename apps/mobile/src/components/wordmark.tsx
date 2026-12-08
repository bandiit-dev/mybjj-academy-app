import { Image, View, type StyleProp, type ViewStyle } from "react-native";

const wordmark = require("../../assets/splash/logo.png");

export function Wordmark({
  width,
  style,
}: {
  width: number;
  style?: StyleProp<ViewStyle>;
}) {
  const height = width / 4;
  return (
    <View style={[style, { width, height, overflow: "hidden" }]}>
      <Image
        accessibilityRole="image"
        accessibilityLabel="My BJJ Academy"
        source={wordmark}
        style={{ width, height: width, top: -height * 1.3226 }}
      />
    </View>
  );
}
