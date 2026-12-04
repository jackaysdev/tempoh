import { handle } from "@/lib/api";
import { getStore } from "@/lib/store";
import { parseLessonSettings } from "@/lib/validate";

export function PATCH(req: Request) {
  return handle(async () => (await getStore()).saveLessonSettings(parseLessonSettings(await req.json())));
}
