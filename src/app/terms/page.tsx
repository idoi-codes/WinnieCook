"use client";

import LegalShell, { LegalContact } from "@/components/LegalShell";
import { LAUNCH_DATE_EN, LAUNCH_DATE_ID } from "@/lib/launch";
import { usePrefs } from "@/lib/prefs";

export default function TermsPage() {
  const { L, lang } = usePrefs();

  return (
    <LegalShell
      title={L("Syarat & Ketentuan", "Terms of Service")}
      updated={lang === "en" ? LAUNCH_DATE_EN : LAUNCH_DATE_ID}
    >
      <h2>{L("Layanan", "The service")}</h2>
      <p>
        {L(
          "WinnieCook membantu menyusun rencana makan mingguan, daftar belanja, dan estimasi biaya sesuai budget yang kamu tentukan. Layanan dapat berubah, ditambah, atau dihentikan sebagian/seluruhnya dari waktu ke waktu.",
          "WinnieCook helps you plan weekly meals, build shopping lists, and estimate grocery costs against a budget you set. The service may change, gain features, or be partially or fully discontinued over time."
        )}
      </p>

      <h2>{L("Akun", "Your account")}</h2>
      <p>
        {L(
          "Kamu bertanggung jawab menjaga kerahasiaan sandi dan aktivitas yang terjadi di akunmu. Beri tahu kami jika mencurigai penyalahgunaan akun.",
          "You are responsible for keeping your password confidential and for activity under your account. Let us know if you suspect account misuse."
        )}
      </p>

      <h2>{L("Estimasi harga & informasi resep", "Price estimates & recipe information")}</h2>
      <p>
        {L(
          "Harga bahan adalah estimasi dan bisa berbeda dengan harga di toko. Resep serta foto berasal dari sumber berlisensi yang dikreditkan di aplikasi; kami tidak menjamin akurasi gizi, waktu masak, atau kecocokan untuk kondisi kesehatan tertentu. Selalu periksa label bahan, terutama untuk alergi.",
          "Ingredient prices are estimates and may differ from store prices. Recipes and photos come from licensed sources credited in the app; we do not guarantee nutritional accuracy, cooking times, or suitability for specific health conditions. Always check ingredient labels, especially for allergies."
        )}
      </p>

      <h2>{L("Penggunaan yang dilarang", "Prohibited use")}</h2>
      <ul>
        <li>
          {L(
            "Mengakses layanan dengan cara otomatis yang membebani sistem atau mengambil data secara massal.",
            "Accessing the service in automated ways that overload the system or mass-extract data."
          )}
        </li>
        <li>
          {L(
            "Mencoba masuk ke akun orang lain atau mengakali pembatasan keamanan.",
            "Attempting to access other people's accounts or bypass security restrictions."
          )}
        </li>
        <li>
          {L(
            "Menggunakan layanan untuk konten melanggar hukum atau merugikan pihak lain.",
            "Using the service for unlawful content or to harm others."
          )}
        </li>
      </ul>

      <h2>{L("Hak kekayaan intelektual", "Intellectual property")}</h2>
      <p>
        {L(
          "Nama, logo, dan tampilan WinnieCook dilindungi hukum. Foto makanan memakai lisensi dari sumber aslinya, dengan kredit di halaman CREDITS aplikasi. Kamu tidak boleh menjual ulang atau mendistribusikan ulang layanan tanpa izin tertulis.",
          "The WinnieCook name, logo, and interface are protected by law. Food photos are used under their original licenses, credited in the app's CREDITS page. You may not resell or redistribute the service without written permission."
        )}
      </p>

      <h2>{L("Batasan tanggung jawab", "Limitation of liability")}</h2>
      <p>
        {L(
          "Layanan disediakan “sebagaimana adanya”. Sejauh diizinkan hukum, kami tidak bertanggung jawab atas kerugian tidak langsung, termasuk keputusan belanja atau risiko alergi yang timbul dari penggunaan aplikasi. Selalu gunakan penilaianmu sendiri, terutama terkait keamanan pangan dan alergi.",
          "The service is provided \"as is\". To the extent permitted by law, we are not liable for indirect losses, including shopping decisions or allergy risks arising from use of the app. Always use your own judgment, especially regarding food safety and allergies."
        )}
      </p>

      <h2>{L("Perubahan ketentuan", "Changes to these terms")}</h2>
      <p>
        {L(
          "Kami dapat memperbarui ketentuan ini sewaktu-waktu. Perubahan penting akan diberitahukan lewat aplikasi. Melanjutkan pemakaian setelah perubahan berarti kamu menyetujui ketentuan yang baru.",
          "We may update these terms from time to time. Significant changes will be announced in the app. Continuing to use the service after changes means you accept the updated terms."
        )}
      </p>

      <h2>{L("Hukum yang berlaku", "Governing law")}</h2>
      <p>
        {L(
          "Ketentuan ini diatur oleh hukum Republik Indonesia.",
          "These terms are governed by the laws of the Republic of Indonesia."
        )}
      </p>

      <h2>{L("Kontak", "Contact")}</h2>
      <p>
        {L("Pertanyaan tentang ketentuan ini bisa dikirim ke", "Questions about these terms can be sent to")}{" "}
        <LegalContact />.
      </p>
    </LegalShell>
  );
}
