"use client";

import dynamic from "next/dynamic";

export const BhojuStage = dynamic(() => import("./bhoju_stage"), {
  ssr: false,
  loading: () => <div className="w-full h-full flex items-center justify-center bg-[#07261B] text-[#A7F3D0] font-bold">Waking up Bhoju…</div>,
});
