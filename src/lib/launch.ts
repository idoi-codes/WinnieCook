export const FEEDBACK_FORM_URL = (
  process.env.NEXT_PUBLIC_FEEDBACK_FORM_URL ?? ""
).trim();

export const CONTACT_EMAIL =
  (process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "").trim() ||
  "winnieopscompany@gmail.com";

export const FEEDBACK_MAILTO = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
  "Laporan bug WinnieCook"
)}`;

export const FEEDBACK_URL = FEEDBACK_FORM_URL || FEEDBACK_MAILTO;

export const FEEDBACK_IS_FORM = Boolean(FEEDBACK_FORM_URL);

export const LAUNCH_DATE_ID = "14 Desember 2026";
export const LAUNCH_DATE_EN = "December 14, 2026";
