import { Access } from "@/lib/session";
import { PhotoModeration } from "@/screens/photo-moderation";

export default function Page() {
  return <Access admin><PhotoModeration /></Access>;
}
