import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Menu, X } from "lucide-react";
import logo from "@/assets/logo.png";
import { getPreorderSettings } from "@/lib/preorders.functions";

const nav = [
  { to: "/", label: "Home" },
  { to: "/about", label: "About" },
  { to: "/products", label: "Products" },
  { to: "/flash-sale", label: "Flash Sale" },
  { to: "/for-partners", label: "For Partners" },
  { to: "/order", label: "Order Now" },
  { to: "/blog", label: "Blog" },
  { to: "/track-order", label: "Track" },
  { to: "/contact", label: "Contact" },
] as const;

export function Header() {
  const onOrderPage = useRouterState({ select: state => state.location.pathname.replace(/\/$/, "") === "/order" });
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const getPreorderSettingsFn = useServerFn(getPreorderSettings);
  const preorderSettingsQuery = useQuery({
    queryKey: ["preorder-settings"],
    queryFn: () => getPreorderSettingsFn(),
    refetchInterval: 30000,
    staleTime: 15000,
  });
  const preorderActive = preorderSettingsQuery.data ? preorderSettingsQuery.data.isActive : true;
  const visibleNav = nav.filter((item) => preorderActive || item.to !== "/flash-sale");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsAdmin(!!localStorage.getItem("daf_admin_passcode"));
    }
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="sticky top-0 z-40">
      {preorderActive && !onOrderPage && (
        <div className="bg-[#3F8F3F] px-2 sm:px-4 py-2 text-center text-[11px] sm:text-xs font-medium text-white shadow-inner flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2">
          <span><strong>Broiler Flash Sale</strong> is open!</span>
          <Link to="/order" search={{ mode: "flash-sale" }} className="inline-block bg-white/20 hover:bg-white/30 text-white rounded-full px-3 py-1 text-[10px] sm:text-xs font-bold transition">
            Learn More &rarr;
          </Link>
        </div>
      )}
      <div
        className={`transition-all duration-500 ${
          scrolled
            ? "bg-[#0F3D24]/85 shadow-[0_4px_30px_rgba(0,0,0,0.1)] backdrop-blur-md border-b border-white/10 py-2"
            : "bg-[#0F3D24] py-3"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2">
          <img src={logo} alt="Dignity Agro Farms" className="h-11 w-11 rounded-full object-cover ring-2 ring-[#3F8F3F]/60" />
          <div className="hidden sm:block leading-tight">
            <div className="font-display text-lg font-semibold text-white">Dignity</div>
            <div className="text-[10px] uppercase tracking-widest text-[#a8e6a8]">Agro Farms Ltd</div>
          </div>
        </Link>

        <nav className="hidden xl:flex items-center gap-0.5">
          {visibleNav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.to === "/" }}
              className="rounded-full px-3 py-1.5 text-[13px] font-semibold text-white/90 transition-all duration-300 hover:bg-white/10 hover:text-white"
              activeProps={{ className: "!bg-[#3F8F3F] !text-white shadow-md shadow-[#3F8F3F]/30" }}
            >
              {n.label}
            </Link>
          ))}
          {isAdmin && (
            <Link
              to="/admin/admin-orders"
              className="rounded-full px-3 py-1.5 text-[13px] font-semibold text-white/90 transition-all duration-300 hover:bg-white/10 hover:text-white"
              activeProps={{ className: "!bg-[#3F8F3F] !text-white shadow-md shadow-[#3F8F3F]/30" }}
            >
              Admin Panel
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            to="/order"
            className="hidden sm:inline-flex items-center rounded-full bg-[#3F8F3F] px-4 py-2 text-[13px] font-semibold text-white shadow-md transition hover:bg-[#4ea94e] hover:shadow-lg xl:px-5 xl:py-2.5 xl:text-sm"
          >
            Order Now
          </Link>
          <button
            className="xl:hidden text-white p-2"
            onClick={() => setOpen(!open)}
            aria-label="Menu"
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="xl:hidden border-t border-white/10 bg-[#0F3D24] px-4 py-3 pb-safe-area transition-all animate-in slide-in-from-top-2">
          <nav className="flex flex-col gap-1 pb-8 sm:pb-3">
            {visibleNav.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                onClick={() => setOpen(false)}
                className="rounded-lg px-4 py-3 text-sm font-semibold text-white hover:bg-white/15"
                activeProps={{ className: "!bg-[#3F8F3F] !text-white" }}
              >
                {n.label}
              </Link>
            ))}
            {isAdmin && (
              <Link
                to="/admin/admin-orders"
                onClick={() => setOpen(false)}
                className="rounded-lg px-4 py-3 text-sm font-semibold text-white hover:bg-white/15"
                activeProps={{ className: "!bg-[#3F8F3F] !text-white" }}
              >
                Admin Panel
              </Link>
            )}
            <Link
              to="/order"
              onClick={() => setOpen(false)}
              className="mt-2 rounded-full bg-[#3F8F3F] px-5 py-3 text-center text-sm font-semibold text-white"
            >
              Order Now
            </Link>
          </nav>
        </div>
      )}
      </div>
    </header>
  );
}