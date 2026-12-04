import { handle } from "@/lib/api";
import { getStore } from "@/lib/store";
import { parseLesson } from "@/lib/validate";

export function POST(req: Request) {
  return handle(async () => (await getStore()).createLesson(parseLesson(await req.json())));
}
