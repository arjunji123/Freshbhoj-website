import Image from "next/image";

/** A still portrait of the 3D Bhoju, for buttons and chat bubbles. */
export default function BhojuAvatar({ size, className = "" }: { size: number; className?: string }) {
  return <Image src="/bhoju/avatar.png" alt="" width={size} height={size} className={`shrink-0 select-none ${className}`} />;
}
