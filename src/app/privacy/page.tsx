"use client";

import LegalShell, { LegalContact } from "@/components/LegalShell";
import { LAUNCH_DATE_EN, LAUNCH_DATE_ID } from "@/lib/launch";
import { usePrefs } from "@/lib/prefs";

export default function PrivacyPage() {
  const { L, lang } = usePrefs();

  return (
    <LegalShell
      title={L("Kebijakan Privasi", "Privacy Policy")}
      updated={lang === "en" ? LAUNCH_DATE_EN : LAUNCH_DATE_ID}
    >
      <h2>{L("Ringkasan", "Summary")}</h2>
      <p>
        {L(
          "WinnieCook adalah aplikasi perencana makan dan daftar belanja. Kami hanya meminta data yang dibutuhkan untuk menyimpan rencana menumu: tanpa email, tanpa nomor telepon, tanpa data pembayaran.",
          "WinnieCook is a meal planner and shopping list app. We only ask for the data needed to save your meal plans: no email, no phone number, no payment data."
        )}
      </p>

      <h2>{L("Data yang kami simpan", "Data we store")}</h2>
      <ul>
        <li>
          {L(
            "Username, nama panggilan, dan sandi akun (disimpan sebagai hash terenkripsi, tidak bisa dibaca siapa pun).",
            "Username, display name, and account password (stored as a salted hash — no one can read it)."
          )}
        </li>
        <li>
          {L(
            "Preferensi dapur: jumlah orang, budget, frekuensi makan, diet, alergi, alat dapur, dan bahan favorit.",
            "Kitchen preferences: people count, budget, meal frequency, diet, allergies, kitchen tools, and favorite ingredients."
          )}
        </li>
        <li>
          {L(
            "Rencana menu, stok dapur, riwayat belanja (item, total, waktu), dan centang daftar belanja.",
            "Meal plans, pantry stock, shopping history (items, totals, time), and shopping list checkmarks."
          )}
        </li>
        <li>
          {L(
            "Sesi login (cookie httpOnly) dan preferensi tampilan (bahasa, tema) yang disimpan di perangkatmu.",
            "Login session (httpOnly cookie) and display preferences (language, theme) stored on your device."
          )}
        </li>
      </ul>

      <h2>{L("Data yang tidak kami minta", "Data we do not ask for")}</h2>
      <p>
        {L(
          "Kami tidak meminta email, nomor telepon, alamat, lokasi GPS, kontak, foto, maupun data pembayaran.",
          "We do not ask for your email, phone number, address, GPS location, contacts, photos, or payment data."
        )}
      </p>

      <h2>{L("Cara kami memakai data", "How we use data")}</h2>
      <p>
        {L(
          "Data dipakai untuk menyusun menu mingguan sesuai budget dan preferensimu, menghitung daftar belanja, mengingat stok dapur, dan menampilkan riwayat belanja. Kami tidak memakai data untuk iklan dan tidak menjualnya.",
          "Data is used to build weekly menus that fit your budget and preferences, calculate shopping lists, remember pantry stock, and show shopping history. We do not use your data for advertising and do not sell it."
        )}
      </p>

      <h2>{L("Di mana data disimpan", "Where data lives")}</h2>
      <p>
        {L(
          "Data akun disimpan di database PostgreSQL yang dihosting Neon, dan aplikasi dijalankan di infrastruktur Vercel. Keduanya memproses data atas nama kami sebagai penyedia infrastruktur.",
          "Account data is stored in a PostgreSQL database hosted by Neon, and the app runs on Vercel infrastructure. Both process data on our behalf as infrastructure providers."
        )}
      </p>

      <h2>{L("Formulir bantuan pihak ketiga", "Third-party support form")}</h2>
      <p>
        {L(
          "Laporan bug dan masukan dikirim lewat Google Forms. Isi formulir tersebut diproses oleh Google sesuai kebijakan privasinya. Jika kamu mencantumkan kontak (mis. email atau nomor WA) di formulir, kami hanya memakainya untuk menindaklanjuti laporanmu. Jangan pernah mengirim sandi akun lewat formulir.",
          "Bug reports and feedback are submitted through Google Forms. Form contents are processed by Google under its privacy policy. If you include contact details (e.g., email or WhatsApp number) in the form, we only use them to follow up on your report. Never send your account password through the form."
        )}
      </p>

      <h2>{L("Berbagi data", "Data sharing")}</h2>
      <p>
        {L(
          "Kami tidak menjual atau menyewakan data pribadimu. Kami hanya membagikan data bila diwajibkan hukum yang berlaku atau untuk menjalankan layanan lewat penyedia infrastruktur yang disebut di atas.",
          "We do not sell or rent your personal data. We only share data when required by applicable law or to operate the service through the infrastructure providers mentioned above."
        )}
      </p>

      <h2>{L("Retensi & penghapusan", "Retention & deletion")}</h2>
      <p>
        {L(
          "Data disimpan selama akunmu aktif. Kamu bisa meminta penghapusan akun beserta seluruh datanya kapan saja; permintaan diproses maksimal 30 hari kerja.",
          "Data is kept while your account is active. You can request deletion of your account and all its data at any time; requests are processed within 30 business days."
        )}
      </p>

      <h2>{L("Hak kamu", "Your rights")}</h2>
      <p>
        {L(
          "Sesuai UU Perlindungan Data Pribadi (UU No. 27/2022), kamu berhak mengakses, memperbaiki, dan menghapus data pribadimu, serta menarik persetujuan. Sampaikan permintaan lewat",
          "Under Indonesia's Personal Data Protection Law (Law No. 27/2022), you have the right to access, correct, and delete your personal data, and to withdraw consent. Send requests to"
        )}{" "}
        <LegalContact />.
      </p>

      <h2>{L("Keamanan", "Security")}</h2>
      <p>
        {L(
          "Sandi disimpan sebagai hash dengan salt, koneksi memakai HTTPS, dan sesi memakai cookie httpOnly. Jangan bagikan sandi akunmu ke siapa pun, termasuk kepada kami.",
          "Passwords are stored as salted hashes, connections use HTTPS, and sessions use httpOnly cookies. Never share your account password with anyone, including us."
        )}
      </p>

      <h2>{L("Anak", "Children")}</h2>
      <p>
        {L(
          "Layanan ini ditujukan untuk pengguna berusia 17 tahun ke atas. Jika kamu lebih muda, gunakan WinnieCook dengan izin orang tua atau wali.",
          "This service is intended for users aged 17 and above. If you are younger, please use WinnieCook with permission from a parent or guardian."
        )}
      </p>

      <h2>{L("Perubahan kebijakan", "Policy changes")}</h2>
      <p>
        {L(
          "Jika kebijakan ini berubah, kami akan memperbarui tanggal di atas dan, untuk perubahan penting, memberi tahu lewat aplikasi.",
          "If this policy changes, we will update the date above and, for significant changes, notify you in the app."
        )}
      </p>

      <h2>{L("Kontak", "Contact")}</h2>
      <p>
        {L(
          "Pertanyaan tentang privasi bisa dikirim ke",
          "Privacy questions can be sent to"
        )}{" "}
        <LegalContact />.
      </p>
    </LegalShell>
  );
}
