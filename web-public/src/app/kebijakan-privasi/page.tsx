import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LOCATION_CONTACT } from "@/data";

export const metadata: Metadata = {
  title: `Kebijakan Privasi — ${LOCATION_CONTACT.mosqueName}`,
  description:
    "Penjelasan penyimpanan data lokal browser (localStorage), penggunaan formulir layanan warga, dan konfirmasi WhatsApp di portal Masjid Jami Royal Campaka.",
  alternates: { canonical: "/kebijakan-privasi" },
  openGraph: {
    url: "/kebijakan-privasi",
    title: `Kebijakan Privasi — ${LOCATION_CONTACT.mosqueName}`,
  },
};

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-dvh bg-limestone px-4 py-16 text-forest sm:px-6 sm:py-24">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-forest/20 bg-paper px-4 py-2 text-xs font-semibold text-forest transition-colors hover:border-gold-ink hover:text-gold-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Beranda</span>
        </Link>

        <h1 className="typo-subbab mt-8 text-forest">
          <span className="typo-bab mb-2.5 block text-gold-ink sm:mb-3">
            Transparansi Data &amp; Privasi
          </span>
          Kebijakan Privasi Portal
        </h1>

        <div className="mt-8 space-y-6 border-t border-forest/15 pt-8">
          <section className="space-y-2">
            <h2 className="font-head text-xl font-semibold text-forest">
              1. Tanpa Pelacak Pihak Ketiga &amp; Cookie Iklan
            </h2>
            <p className="typo-isi text-muted-sage">
              Portal {LOCATION_CONTACT.mosqueName} tidak memasang cookie pelacakan iklan
              maupun skrip analitik pihak ketiga. Peta interaktif OpenStreetMap baru
              dimuat apabila Anda menekan tombol “Muat Peta OpenStreetMap”.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-head text-xl font-semibold text-forest">
              2. Penyimpanan Lokal di Perangkat Anda (<code>localStorage</code>)
            </h2>
            <p className="typo-isi text-muted-sage">
              Data yang Anda isikan pada formulir Peminjaman Aset atau Pendaftaran Kegiatan
              (nama, blok/alamat, nomor WhatsApp, usia/wali untuk TPA, serta keperluan)
              disimpan secara lokal di browser perangkat Anda pada kunci{" "}
              <code>mjrc-submissions</code> agar riwayat pengajuan mudah diakses kembali
              tanpa pengiriman ke server eksternal.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-head text-xl font-semibold text-forest">
              3. Penerusan ke WhatsApp Sekretariat
            </h2>
            <p className="typo-isi text-muted-sage">
              Saat Anda menekan tombol konfirmasi WhatsApp, ringkasan formulir disusun
              menjadi tautan langsung ke layanan WhatsApp resmi sekretariat DKM atas
              tindakan Anda sendiri. Portal otomatis menghormati preferensi aksesibilitas{" "}
              <code>prefers-reduced-motion</code> dari perangkat Anda.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-head text-xl font-semibold text-forest">
              4. Menghapus Riwayat &amp; Kontak Pengelola
            </h2>
            <p className="typo-isi text-muted-sage">
              Anda dapat menghapus seluruh riwayat pengajuan lokal kapan saja melalui
              tombol <strong>Hapus</strong> di dalam laci formulir. Untuk pertanyaan lebih
              lanjut, hubungi sekretariat melalui email{" "}
              <a
                href={`mailto:${LOCATION_CONTACT.email}`}
                className="font-semibold text-gold-ink underline"
              >
                {LOCATION_CONTACT.email}
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
