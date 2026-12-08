import { View } from "react-native";
import { type Belt } from "@/lib/data";
import { appColors } from "./app-version";

const belts: Record<Belt, string> = {
  White: "#fafafa",
  GrayWhite: "#9ca3af",
  Gray: "#9ca3af",
  GrayBlack: "#9ca3af",
  YellowWhite: "#facc15",
  Yellow: "#facc15",
  YellowBlack: "#facc15",
  OrangeWhite: "#fb923c",
  Orange: "#fb923c",
  OrangeBlack: "#fb923c",
  GreenWhite: "#22c55e",
  Green: "#22c55e",
  GreenBlack: "#22c55e",
  Blue: "#2563eb",
  Purple: "#7c3aed",
  Brown: "#784a2d",
  Black: "#18181b",
  Coral: "#b91c1c",
  Red: "#dc2626",
};

export function BeltGraphic({
  belt,
  degree = 0,
  mini,
}: {
  belt: Belt;
  degree?: number;
  mini?: boolean;
}) {
  const stripeColor = belt.endsWith("White")
    ? "#fafafa"
    : belt.endsWith("Black")
      ? "#18181b"
      : undefined;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        height: mini ? 8 : 32,
        width: mini ? 24 : undefined,
        flexDirection: "row",
        borderRadius: 4,
        borderWidth: 1,
        borderColor: appColors.border,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          flex: 3,
          backgroundColor: belts[belt],
          justifyContent: "center",
        }}
      >
        {stripeColor && (
          <View
            style={{ height: mini ? 2 : 8, backgroundColor: stripeColor }}
          />
        )}
      </View>
      <View
        style={{
          flex: 1,
          flexDirection: "row",
          gap: 3,
          paddingHorizontal: mini ? 0 : 6,
          borderLeftWidth: 1,
          borderColor: appColors.border,
          backgroundColor: belt === "Black" ? "#b91c1c" : "#18181b",
        }}
      >
        {Array.from({ length: mini ? 0 : degree }, (_, index) => (
          <View
            key={index}
            style={{
              width: Math.min(5, 32 / degree),
              backgroundColor: "#f4f4f5",
            }}
          />
        ))}
      </View>
    </View>
  );
}
