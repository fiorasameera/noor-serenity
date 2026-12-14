import Link from "next/link";
import { MasjidEmblem } from "@/components/motion/IslamicPatternSvg";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-emerald-deep px-6 text-center text-limestone">
      <MasjidEmblem className="h-14 w-14" />
      <p className="typo-bab mt-6 text-gold-light">
        404 • Halaman Tidak Ditemukan
      </p>
      <h1 className="typo-subbab mt-2 text-limestone">
        Masjid Jami Royal Campaka
      </h1>
      <p className="typo-isi mt-3 max-w-md text-limestone/80">
        Tautan yang Anda tuju tidak tersedia. Silakan kembali ke halaman utama untuk melihat
        jadwal sholat, kajian, transparansi kas, dan layanan umat.
      </p>
      <Link
        href="/"
        className="mt-7 inline-flex min-h-11 items-center rounded-full bg-gold px-6 py-3 text-xs font-bold uppercase tracking-[0.16em] text-emerald-deep transition-colors hover:bg-gold-light"
      >
        Kembali ke Beranda
      </Link>
    </main>
  );
}
