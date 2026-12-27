import { AdminShiftHighInterest } from "@/components/admin/AdminShiftHighInterest";
import { ShiftAdminTabs } from "@/components/admin/ShiftAdminTabs";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";

export const dynamic = "force-dynamic";

export default function AdminShiftHighInterestPage() {
  return (
    <div className="space-y-4">
      <ShiftAdminTabs />
      <AdminPageHeader
        eyebrow="SHIFT"
        title="SHIFT High interest"
        description="Who left their contact on /shift/high, the form behind the QR on the SHIFT High slide. Newest first."
      />
      <AdminShiftHighInterest />
    </div>
  );
}
