import Link from "next/link";
export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="grid min-h-dvh md:grid-cols-2">
      <div className="min-h-32 bg-[#fff7e9] bg-[url('/lake.webp')] bg-cover bg-center p-6 md:p-12">
        <Link className="brand rounded-full bg-[#fffdf8] px-5 py-1" href="/">
          Wishora
        </Link>
      </div>
      <div className="flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-sm">
          {children}
          <Link
            className="mt-10 block text-center text-sm underline underline-offset-4"
            href="/studio"
          >
            Open local Studio →
          </Link>
        </div>
      </div>
    </main>
  );
}
