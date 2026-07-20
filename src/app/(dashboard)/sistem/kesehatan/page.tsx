import Link from "next/link";
import { Activity, Building2, ScrollText, Database } from "lucide-react";
import { AppRole } from "@/generated/prisma/client";
import { requirePageRole } from "@/shared/lib/authz";
import { Card, CardContent } from "@bpsprovkaltara/design-system";
import { PageHeader } from "@bpsprovkaltara/design-system";

const LINKS = [
  {
    href: "/pegawai/status-data",
    icon: Activity,
    title: "Status Data Kepegawaian",
    desc: "Kesiapan data per modul: Master, ABK, PAK, Mutasi/TB, Akun.",
  },
  {
    href: "/unit-kerja",
    icon: Building2,
    title: "Unit Kerja & Kepala",
    desc: "Kelola hierarki satker dan penetapan kepala unit kerja.",
  },
  {
    href: "/sistem/audit",
    icon: ScrollText,
    title: "Log Audit",
    desc: "Jejak perubahan seluruh entitas aplikasi.",
  },
  {
    href: "/sistem/pengguna",
    icon: Database,
    title: "Kelola Pengguna",
    desc: "Akun aplikasi dan peran yang dimilikinya.",
  },
];

export default async function KesehatanSistemPage() {
  await requirePageRole([AppRole.SUPER_ADMIN]);

  return (
    <div className="space-y-6">
      <PageHeader
          titleClassName="font-display"
        title="Kesehatan Sistem"
        description="Pusat pemantauan data dan master data aplikasi."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        {LINKS.map(({ href, icon: Icon, title, desc }) => (
          <Link key={href} href={href}>
            <Card className="transition-colors hover:border-primary/50">
              <CardContent className="flex items-start gap-3 p-5">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="size-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {title}
                  </p>
                  <p className="text-xs text-muted-foreground">{desc}</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
