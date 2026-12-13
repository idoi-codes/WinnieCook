export const FEEDBACK_FORM_URL = (
  process.env.NEXT_PUBLIC_FEEDBACK_FORM_URL ?? ""
).trim();

export const CONTACT_EMAIL =
  (process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "").trim() ||
  "winnieopscompany@gmail.com";

export function gmailComposeUrl({
  subject,
  body,
}: {
  subject?: string;
  body?: string;
} = {}): string {
  const params = new URLSearchParams({ view: "cm", fs: "1", to: CONTACT_EMAIL });
  if (subject) params.set("su", subject);
  if (body) params.set("body", body);
  return `https://mail.google.com/mail/?${params.toString()}`;
}

const FEEDBACK_BODY = [
  "Halo tim WinnieCook,",
  "",
  "Apa yang terjadi:",
  "",
  "",
  "Langkah untuk mengulang:",
  "",
  "",
  "Perangkat/browser:",
].join("\n");

export const FEEDBACK_URL =
  FEEDBACK_FORM_URL ||
  gmailComposeUrl({
    subject: "Laporan bug WinnieCook",
    body: FEEDBACK_BODY,
  });

export const FEEDBACK_IS_FORM = Boolean(FEEDBACK_FORM_URL);

export const LAUNCH_DATE_ID = "14 Desember 2026";
export const LAUNCH_DATE_EN = "December 14, 2026";
