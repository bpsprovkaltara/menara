"use client";

import type { ReactNode } from "react";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@bpsprovkaltara/design-system";

/**
 * Thin client wrapper: receives server-rendered card sections as props and
 * arranges them into 3 tabs. Data fetching stays in page.tsx (server).
 * ponytail: no state beyond what Radix Tabs manages internally.
 */
export function DetailTabs({
  ringkasan,
  capaianAk,
  usulanSimulasi,
}: {
  ringkasan: ReactNode;
  capaianAk: ReactNode;
  usulanSimulasi: ReactNode;
}) {
  return (
    <Tabs defaultValue="ringkasan">
      <TabsList>
        <TabsTrigger value="ringkasan">Ringkasan</TabsTrigger>
        <TabsTrigger value="capaian-ak">Capaian AK</TabsTrigger>
        <TabsTrigger value="usulan-simulasi">Usulan &amp; Simulasi</TabsTrigger>
      </TabsList>
      <TabsContent value="ringkasan" className="space-y-4">
        {ringkasan}
      </TabsContent>
      <TabsContent value="capaian-ak" className="space-y-4">
        {capaianAk}
      </TabsContent>
      <TabsContent value="usulan-simulasi" className="space-y-4">
        {usulanSimulasi}
      </TabsContent>
    </Tabs>
  );
}
