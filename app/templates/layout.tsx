import Link from "next/link";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-x-clip">
      <header>
        <div className="wrap flex items-center justify-between">
          <Link className="brand" href="/">
            Wishora
          </Link>
          <Link href="/templates">All templates</Link>
          <Link href="/studio">Studio →</Link>
        </div>
      </header>
      <main className="wrap py-12">{children}</main>
    </div>
  );
}
