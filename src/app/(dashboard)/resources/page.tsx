import { ResourceEditorPanel } from "@/components/resources/resource-editor-panel";
import { ResourcesCatalog } from "@/components/resources/resources-catalog";
import { requireSession } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

export default async function ResourcesPage() {
  const session = await requireSession();
  const canAuthor =
    session.user.role === "ADMIN" || session.user.role === "PROFESSIONAL";

  return (
    <div className="space-y-4">
      <ResourcesCatalog />
      {canAuthor ? <ResourceEditorPanel /> : null}
    </div>
  );
}
