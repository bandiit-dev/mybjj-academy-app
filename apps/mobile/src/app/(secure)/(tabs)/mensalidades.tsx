import { Access } from "@/lib/session";
import { Payments } from "@/screens/home";

export default function Route() {
  return (
    <Access admin>
      <Payments />
    </Access>
  );
}
