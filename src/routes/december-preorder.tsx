import { decemberOffering } from "@/lib/products";
import { getCatalog } from "@/lib/offering.functions";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { SiteLayout } from "@/components/site/Layout";
import { ArrowRight } from "lucide-react";
import { getPreorderSettings } from "@/lib/preorders.functions";

export const Route = createFileRoute("/december-preorder")({
  loader: () => getCatalog(),
  head: () => ({
    meta: [
      { title: "December Pre-Order Sales · Dignity Agro Farms" },
      { name: "description", content: "Preorder your Christmas chicken now with Dignity Agro Farms." },
      { property: "og:title", content: "December Pre-Order Sales · Dignity Agro Farms" },
      { property: "og:image", content: "https://dignityagrofarms.com/assets/live-broiler.jpg" },
      { property: "og:url", content: "https://dignityagrofarms.com/december-preorder" },
    ],
    links: [{ rel: "canonical", href: "/december-preorder" }],
  }),
  component: FlyerLandingPage,
});

function FlyerLandingPage() {
  const offering = decemberOffering(Route.useLoaderData());
  const navigate = useNavigate();
  const getPreorderSettingsFn = useServerFn(getPreorderSettings);
  const preorderSettingsQuery = useQuery({
    queryKey: ["preorder-settings"],
    queryFn: () => getPreorderSettingsFn(),
    staleTime: 15000,
  });
  const preorderActive = preorderSettingsQuery.data ? preorderSettingsQuery.data.isActive : true;

  if (!preorderActive) {
    return (
      <SiteLayout>
        <div className="bg-white min-h-[calc(100vh-80px)] py-16">
          <div className="mx-auto max-w-2xl px-4 text-center sm:px-6 lg:px-8 space-y-6">
            <div className="inline-flex rounded-full bg-amber-100 px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-800">
              Campaign Closed
            </div>
            <h1 className="text-3xl font-bold text-[#0F3D24] sm:text-4xl font-display">
              December Pre-Order Reservations Have Ended
            </h1>
            <p className="text-base text-[#0F3D24]/75">
              Thank you to everyone who reserved slots! You can still place a standard farm-fresh order for immediate delivery or track your existing December Pre-Order reservation below.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                to="/order"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#3F8F3F] px-7 py-4 text-sm font-bold text-white shadow-md hover:bg-[#347834] transition"
              >
                Place Standard Order <ArrowRight size={18} />
              </Link>
              <Link
                to="/track-order"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0F3D24] px-7 py-4 text-sm font-bold text-white shadow-md hover:bg-[#165232] transition"
              >
                Track Existing Pre-Order
              </Link>
            </div>
          </div>
        </div>
      </SiteLayout>
    );
  }

  return (
    <SiteLayout>
      <div className="bg-white min-h-[calc(100vh-80px)] py-12">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
          <img
            src="/assets/live-broiler.jpg"
            alt="Live broiler chicken"
            className="mx-auto mb-8 w-full max-w-lg rounded-3xl"
          />
          <h1 className="mb-4 text-3xl font-bold text-[#0F3D24]">{offering.label}</h1>
          <p className="mb-4 text-xl">₦{offering.price.toLocaleString("en-NG")} per bird</p>
          <p className="mb-8 text-lg text-[#0F3D24]/80">Pay small small, secure your slots, and enjoy free delivery within Owerri Municipal.</p>

          <button
            onClick={() => navigate({ to: "/order", search: { mode: "december" } })}
            className="inline-flex items-center justify-center gap-3 rounded-full bg-red-600 px-8 py-5 text-lg font-bold uppercase tracking-widest text-white shadow-lg transition hover:bg-red-500 hover:shadow-red-500/25 hover:-translate-y-1"
          >
            Order Now <ArrowRight size={24} />
          </button>

          <p className="mt-6 text-sm text-[#0F3D24]/60">By clicking Order Now, you will be redirected to the main order page.</p>
          <p className="mt-2 text-xs text-[#0F3D24]/60">
            By proceeding, you agree to our <Link to="/order-policy" className="font-semibold underline hover:text-[#3F8F3F]">Order Policy</Link>.
          </p>
        </div>
      </div>
    </SiteLayout>
  );
}
