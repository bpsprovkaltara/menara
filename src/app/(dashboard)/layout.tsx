import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/infrastructure/auth";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <span className="font-semibold text-gray-900 text-lg">Menara HR</span>
          <Link
            href="/dashboard"
            className="text-sm text-gray-600 hover:text-gray-900"
          >
            Dashboard
          </Link>
          <Link
            href="/pegawai"
            className="text-sm text-gray-600 hover:text-gray-900"
          >
            Pegawai
          </Link>
          <Link
            href="/perencanaan"
            className="text-sm text-gray-600 hover:text-gray-900"
          >
            Perencanaan
          </Link>
          <Link
            href="/pak"
            className="text-sm text-gray-600 hover:text-gray-900"
          >
            PAK
          </Link>
          <Link
            href="/mutasi"
            className="text-sm text-gray-600 hover:text-gray-900"
          >
            Mutasi
          </Link>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-600">{session.user.name}</span>
          <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
            {session.user.role}
          </span>
          <form action="/api/auth/signout" method="POST">
            <button
              type="submit"
              className="text-sm text-red-600 hover:text-red-800"
            >
              Keluar
            </button>
          </form>
        </div>
      </nav>
      <main className="p-6">{children}</main>
    </div>
  );
}
