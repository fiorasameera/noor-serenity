import { zodResolver } from "@hookform/resolvers/zod";
import {
  getRedirectResult,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
} from "firebase/auth";
import { Eye, EyeOff, LockKeyhole, ShieldCheck, Tv, WalletCards } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Navigate } from "react-router";
import { z } from "zod";
import { FormField, inputClassName } from "../components/FormControls";
import { BlurFade } from "../components/motion/PageTransition";
import { LoadingState, StatusBanner } from "../components/StateViews";
import { ThemeToggle } from "../components/ThemeToggle";
import { auth, googleProvider } from "../lib/firebase";
import { isPopupCancelledError, toFriendlyError } from "../lib/friendlyError";
import { useSessionStore } from "../store/useSessionStore";

const loginSchema = z.object({
  email: z.string().trim().email("Masukkan alamat email yang valid."),
  password: z.string().min(6, "Kata sandi minimal 6 karakter."),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { authReady, user } = useSessionStore();
  const [banner, setBanner] = useState<{ kind: "error" | "success" | "info"; message: string } | null>(null);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const prefersReduced = useReducedMotion();

  const {
    register,
    handleSubmit,
    getValues,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  useEffect(() => {
    document.title = "Masuk Portal DKM | Digital Signage Masjid";
  }, []);

  useEffect(() => {
    let active = true;
    getRedirectResult(auth).catch((err) => {
      if (!active || isPopupCancelledError(err)) return;
      setBanner({
        kind: "error",
        message: toFriendlyError(err, "Gagal masuk menggunakan Akun Google."),
      });
    });
    return () => {
      active = false;
    };
  }, []);

  if (!authReady) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-neutral px-4">
        <div className="w-full max-w-md">
          <LoadingState label="Memeriksa sesi masuk pengurus..." />
        </div>
      </div>
    );
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  async function onEmailSubmit(values: LoginValues) {
    setBanner(null);
    try {
      await signInWithEmailAndPassword(auth, values.email, values.password);
    } catch (err) {
      setBanner({
        kind: "error",
        message: toFriendlyError(err, "Gagal masuk dengan email dan kata sandi."),
      });
    }
  }

  async function onGoogleSignIn() {
    setBanner(null);
    setGoogleBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      if (isPopupCancelledError(err)) {
        return;
      }
      const rawCode =
        err && typeof err === "object" && "code" in err ? String((err as { code?: string }).code) : "";
      if (rawCode === "auth/popup-blocked" || rawCode === "auth/operation-not-supported-in-this-environment") {
        await signInWithRedirect(auth, googleProvider).catch((redirectErr) => {
          setBanner({
            kind: "error",
            message: toFriendlyError(redirectErr, "Gagal mengalihkan login Google."),
          });
        });
        return;
      }
      setBanner({
        kind: "error",
        message: toFriendlyError(err, "Gagal masuk menggunakan Akun Google."),
      });
    } finally {
      setGoogleBusy(false);
    }
  }

  async function onForgotPassword() {
    setBanner(null);
    const email = getValues("email").trim();
    if (!email || !z.string().email().safeParse(email).success) {
      setBanner({
        kind: "info",
        message: "Isi alamat email pada kolom Email terlebih dahulu untuk mengirim tautan atur ulang kata sandi.",
      });
      setFocus("email");
      return;
    }
    setResetBusy(true);
    try {
      await sendPasswordResetEmail(auth, email);
      setBanner({
        kind: "success",
        message: `Tautan atur ulang kata sandi telah dikirim ke ${email}. Periksa kotak masuk atau folder spam.`,
      });
    } catch (err) {
      setBanner({
        kind: "error",
        message: toFriendlyError(err, "Gagal mengirim email pemulihan kata sandi."),
      });
    } finally {
      setResetBusy(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col justify-center bg-neutral px-4 py-8 sm:py-12">
      <div className="mx-auto mb-3.5 flex w-full max-w-md items-center justify-between lg:max-w-5xl">
        <span className="inline-flex items-center gap-2 text-xs font-bold tracking-wider text-primary uppercase">
          <span className="h-2 w-2 rounded-full bg-tertiary" aria-hidden="true" />
          Noor Serenity Portal
        </span>
        <ThemeToggle />
      </div>

      <BlurFade className="mx-auto w-full max-w-md overflow-hidden rounded-2xl border border-outline/22 bg-surface shadow-[0_14px_40px_-16px_rgba(11,59,43,0.18)] lg:grid lg:max-w-5xl lg:grid-cols-[1.05fr_1fr]">
        {/* Left Deep Mosque Emerald Panel */}
        <div className="relative flex flex-col justify-between overflow-hidden bg-[#0B3B2B] text-[#FAF6EE]">
          <div className="relative h-40 w-full overflow-hidden lg:h-52">
            <img
              src="/images/login-courtyard-hero.webp"
              alt="Serambi Masjid Royal Campaka saat fajar"
              width={1280}
              height={720}
              fetchPriority="high"
              className="h-full w-full object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-[#071D15]/20 via-[#0B3B2B]/45 to-[#0B3B2B]"
            />
          </div>

          <div className="relative flex flex-1 flex-col justify-between px-6 pt-3 pb-7 lg:px-8 lg:pb-8">
            <img
              src="/images/header-mihrab-pattern.webp"
              alt=""
              width={1200}
              height={514}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-12"
            />

            <div className="relative z-10 space-y-5">
              <div className="flex items-center gap-3.5">
                <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl border border-[#D9B45B]/55 bg-[#FFFDF8] p-1.5 shadow-sm">
                  <img
                    src="/logo-dkm.png"
                    alt="Logo Masjid Royal Campaka"
                    width={44}
                    height={44}
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold tracking-wider text-[#D9B45B] uppercase">
                    Sistem Manajemen Masjid
                  </p>
                  <h1 className="text-xl font-bold leading-tight text-[#FAF6EE] lg:text-2xl">
                    Portal Admin DKM
                  </h1>
                  <p className="text-xs text-[#DCE9E1] lg:text-sm">Masjid Royal Campaka, Purwakarta</p>
                </div>
              </div>

              <div className="hidden h-px bg-gradient-to-r from-[#D9B45B]/60 via-[#D9B45B]/20 to-transparent lg:block" aria-hidden="true" />

              <div className="hidden space-y-3.5 lg:block">
                <p className="text-sm leading-relaxed text-[#FAF6EE]/90">
                  Pusat kendali layar Digital Signage Android TV ruang sholat utama dan pencatatan buku kas mingguan jamaah secara realtime.
                </p>
                <ul className="space-y-2.5 text-xs leading-relaxed text-[#DCE9E1]">
                  <li className="flex items-start gap-3 rounded-xl border border-[#D9B45B]/20 bg-[#12503B]/80 px-3.5 py-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-[#0B3B2B] text-[#D9B45B]">
                      <Tv className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <strong className="block text-sm text-[#FAF6EE]">Signage TV 10-Kaki</strong>
                      Atur koreksi jadwal sholat, audio Tarhim, siaga malam, mutiara hadits, teks berjalan, petugas Jumat, dan poster kajian.
                    </div>
                  </li>
                  <li className="flex items-start gap-3 rounded-xl border border-[#D9B45B]/20 bg-[#12503B]/80 px-3.5 py-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-[#0B3B2B] text-[#D9B45B]">
                      <WalletCards className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <strong className="block text-sm text-[#FAF6EE]">Buku Kas & Laporan Jamaah</strong>
                      Catat mutasi infaq masuk/keluar, pantau saldo mingguan di TV, dan unduh kartu laporan PNG untuk grup WhatsApp.
                    </div>
                  </li>
                </ul>
              </div>
            </div>

            <div className="relative z-10 mt-6 hidden items-center gap-2 border-t border-[#D9B45B]/20 pt-4 text-xs leading-relaxed text-[#DCE9E1] lg:flex">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#D9B45B]" aria-hidden="true" />
              <span>Hanya email pengurus DKM yang telah diundang oleh Superadmin yang dapat mengakses data masjid.</span>
            </div>
          </div>
        </div>

        {/* Right Auth Panel */}
        <div className="flex flex-col justify-between space-y-5 p-6 sm:p-8 lg:p-10">
          <div className="space-y-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-[6px] border border-primary/20 bg-secondary-container px-2.5 py-0.5 text-[11px] font-bold text-on-secondary-container">
                <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
                Akses Terotorisasi
              </div>
              <h2 className="text-xl font-bold tracking-tight text-on-surface sm:text-2xl">
                Masuk Akun Pengurus
              </h2>
              <p className="text-sm leading-relaxed text-on-surface-variant">
                Masuk menggunakan akun pengurus DKM yang telah didaftarkan untuk mengelola jadwal TV signage dan buku kas masjid.
              </p>
            </div>

            {banner ? <StatusBanner kind={banner.kind} message={banner.message} /> : null}

            <button
              type="button"
              disabled={googleBusy || isSubmitting}
              onClick={() => void onGoogleSignIn()}
              className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-outline/35 bg-surface-container/45 px-4 py-2.5 text-sm font-bold text-on-surface shadow-2xs transition-colors hover:border-outline/55 hover:bg-surface-container disabled:opacity-60"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.2-1 2.3-2 3v2.5h3.2c1.9-1.7 3.1-4.3 3.1-7.3Z"
                />
                <path
                  fill="#34A853"
                  d="M12 22c2.7 0 5-.9 6.7-2.5l-3.2-2.5c-.9.6-2.1 1-3.5 1-2.7 0-4.9-1.8-5.7-4.2H3v2.6C4.7 19.8 8.1 22 12 22Z"
                />
                <path
                  fill="#FBBC05"
                  d="M6.3 13.8c-.2-.6-.3-1.2-.3-1.8s.1-1.2.3-1.8V7.6H3C2.4 8.9 2 10.4 2 12s.4 3.1 1 4.4l3.3-2.6Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 6c1.5 0 2.8.5 3.9 1.5l2.9-2.9C17 2.9 14.7 2 12 2 8.1 2 4.7 4.2 3 7.6l3.3 2.6C7.1 7.8 9.3 6 12 6Z"
                />
              </svg>
              <span>{googleBusy ? "Menghubungkan ke Google..." : "Masuk dengan Akun Google"}</span>
            </button>

            <div className="flex items-center gap-3 text-xs font-semibold text-on-surface-variant">
              <span className="h-px flex-1 bg-outline/22" />
              <span>atau gunakan email</span>
              <span className="h-px flex-1 bg-outline/22" />
            </div>

            <form onSubmit={handleSubmit(onEmailSubmit)} noValidate className="space-y-4">
              <FormField id="login-email" label="Alamat Email" error={errors.email?.message}>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="email@contoh.com"
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "login-email-error" : undefined}
                  className={inputClassName}
                  {...register("email")}
                />
              </FormField>

              <FormField
                id="login-password"
                label="Kata Sandi"
                error={errors.password?.message}
              >
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Minimal 6 karakter"
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={errors.password ? "login-password-error" : undefined}
                    className={`${inputClassName} pr-12`}
                    {...register("password")}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Sembunyikan sandi" : "Tampilkan sandi"}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute top-1/2 right-1 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-[10px] text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </FormField>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={resetBusy}
                  onClick={() => void onForgotPassword()}
                  className="inline-flex min-h-11 items-center px-2 text-xs font-bold text-primary underline underline-offset-4 hover:text-primary-hover"
                >
                  {resetBusy ? "Mengirim tautan..." : "Lupa kata sandi?"}
                </button>
              </div>

              <div className="pt-1">
                <motion.button
                  type="submit"
                  disabled={isSubmitting || googleBusy}
                  whileTap={prefersReduced ? undefined : { scale: 0.98 }}
                  className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-6 py-2.5 text-sm font-bold text-on-primary shadow-[0_2px_8px_rgba(20,90,65,0.28)] transition-colors hover:bg-primary-hover disabled:opacity-60"
                >
                  {isSubmitting ? "Memeriksa..." : "Masuk ke Portal"}
                </motion.button>
              </div>
            </form>
          </div>

          <p className="border-t border-outline/18 pt-4 text-center text-xs leading-relaxed text-on-surface-variant">
            Belum terdaftar sebagai pengurus? Hubungi Superadmin DKM masjid Anda untuk dibuatkan undangan akun.
          </p>
        </div>
      </BlurFade>
    </main>
  );
}
