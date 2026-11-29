"use client";

import dynamic from "next/dynamic";
import BhojuAvatar from "./bhoju_avatar";

export const BhojuStage = dynamic(() => import("./bhoju_stage"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center">
      <BhojuAvatar size={96} className="animate-float" />
    </div>
  ),
});
