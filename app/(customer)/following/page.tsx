import type { Metadata } from "next";
import FollowingGrid from "../_account/FollowingGrid";
import { PageHeader } from "../_account/ui";

export const metadata: Metadata = { title: "Following" };

export default function FollowingPage() {
  return (
    <div className="fb-rise">
      <PageHeader title="Following" subtitle="Kitchens you follow. Unfollow any time." />
      <FollowingGrid />
    </div>
  );
}
