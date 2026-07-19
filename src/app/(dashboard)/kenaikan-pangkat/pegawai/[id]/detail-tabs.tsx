"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Tabs,
  TabsList,
  TabsTrigger,
} from "@bpsprovkaltara/design-system";
import { swapContent } from "@/shared/lib/motion";

/**
 * Thin client wrapper: receives server-rendered card sections as props and
 * arranges them into 3 tabs. Data fetching stays in page.tsx (server).
 * Ganti tab → konten morph via motion (bukan jump instan).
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
  const [tab, setTab] = useState("ringkasan");
  const panels: Record<string, ReactNode> = {
    ringkasan,
    "capaian-ak": capaianAk,
    "usulan-simulasi": usulanSimulasi,
  };

  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList>
        <TabsTrigger value="ringkasan">Ringkasan</TabsTrigger>
        <TabsTrigger value="capaian-ak">Capaian AK</TabsTrigger>
        <TabsTrigger value="usulan-simulasi">Usulan &amp; Simulasi</TabsTrigger>
      </TabsList>
      <div className="mt-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            variants={swapContent}
            initial="initial"
            animate="animate"
            exit="exit"
            className="space-y-4"
          >
            {panels[tab]}
          </motion.div>
        </AnimatePresence>
      </div>
    </Tabs>
  );
}
