import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

export default function WelcomePage() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-[#EAF4EF] via-[#F4F8F6] to-[#F6F9F7] px-5 py-8 dark:from-[#0B1510] dark:via-[#0B110E] dark:to-[#0B110E]">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-between">
        <div>
          <header className="mb-8">
            <BrandLogo size="md" />
          </header>

          <h1 className="text-[32px] font-bold leading-[1.15] tracking-tight text-slate-900 dark:text-white">
            Take Control
            <br />
            of Your Finances
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
            Track daily expenses, set monthly budgets, and manage household
            finances together with your partner.
          </p>
        </div>

        {/* Clean illustration card matching reference welcome screen */}
        <div className="my-6 overflow-hidden rounded-[28px] bg-gradient-to-b from-[#DCEEE5] via-[#E9F1EB] to-[#F3E5D0] p-5 shadow-card dark:from-[#12271D] dark:via-[#152B21] dark:to-[#1E2620]">
          <svg
            viewBox="0 0 360 250"
            className="h-auto w-full"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            {/* Soft warm sunrise sky */}
            <circle cx="258" cy="76" r="46" fill="#FDE68A" fillOpacity="0.65" />
            <circle cx="258" cy="76" r="28" fill="#FCD34D" fillOpacity="0.7" />
            {/* Distant skyline silhouettes */}
            <rect x="210" y="102" width="18" height="68" rx="3" fill="#B7D1C5" fillOpacity="0.7" />
            <rect x="234" y="88" width="22" height="82" rx="3" fill="#9FC2B2" fillOpacity="0.75" />
            <rect x="262" y="110" width="16" height="60" rx="3" fill="#B7D1C5" fillOpacity="0.7" />
            <rect x="284" y="96" width="24" height="74" rx="3" fill="#A6C8B8" fillOpacity="0.7" />

            {/* Clean floating balance preview card */}
            <rect x="28" y="34" width="176" height="104" rx="20" fill="#0B5D3E" />
            <circle cx="176" cy="58" r="34" fill="#168459" fillOpacity="0.55" />
            <text x="44" y="60" fill="#D7EFE3" fontSize="11" fontWeight="500">
              Monthly Balance
            </text>
            <text x="44" y="88" fill="#FFFFFF" fontSize="22" fontWeight="700">
              ₹42,580
            </text>
            <rect x="44" y="104" width="96" height="20" rx="10" fill="#FFFFFF" fillOpacity="0.16" />
            <text x="54" y="117" fill="#E6F4EE" fontSize="9.5" fontWeight="600">
              Within Budget
            </text>

            {/* Balcony / terrace foreground */}
            <rect x="16" y="168" width="328" height="64" rx="20" fill="#FFFFFF" fillOpacity="0.9" />
            <rect x="34" y="184" width="38" height="38" rx="12" fill="#FFF1E6" />
            <circle cx="53" cy="203" r="9" fill="#EA580C" fillOpacity="0.85" />
            <rect x="84" y="190" width="92" height="10" rx="5" fill="#1E293B" fillOpacity="0.85" />
            <rect x="84" y="207" width="58" height="8" rx="4" fill="#94A3B8" fillOpacity="0.6" />
            <text x="272" y="207" fill="#0B5D3E" fontSize="15" fontWeight="700">
              -₹450
            </text>
          </svg>
        </div>

        <div className="space-y-4">
          <Link
            href="/register"
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0B5D3E] px-6 py-4 text-base font-semibold text-white shadow-sm transition hover:bg-[#094B33] active:scale-[0.99]"
          >
            <span>Get Started</span>
            <ArrowRight className="h-5 w-5" />
          </Link>

          <p className="text-center text-sm text-slate-600 dark:text-slate-400">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-[#0B5D3E] hover:underline dark:text-emerald-400"
            >
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
