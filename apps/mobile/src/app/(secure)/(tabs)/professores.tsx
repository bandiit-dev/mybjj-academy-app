import { Access } from "@/lib/session";
import { Teachers } from "@/screens/academy";

export default function Route() {
  return (
    <Access admin>
      <Teachers />
    </Access>
  );
}
