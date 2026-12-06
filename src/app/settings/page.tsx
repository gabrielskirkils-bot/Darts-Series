import { permanentRedirect } from "next/navigation";

/** Organizer settings moved to Me → League (design 2026-12-06 player hub). */
export default function SettingsPage() {
  permanentRedirect("/me/league");
}
