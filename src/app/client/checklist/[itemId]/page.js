import { notFound } from "next/navigation";
import { BackLink } from "@/components/layouts/back-link/BackLink";
import { ChecklistItemDetail } from "@/components/patterns/checklist-item/ChecklistItemDetail";
import { CHECKLIST_ITEMS } from "@/data/checklist-items";
import { ROUTES } from "@/lib/routes";
import "./checklist-item-page.css";

// One checklist document, from one dynamic route: /client/checklist/[itemId]
export default async function ChecklistItemPage({ params }) {
    const { itemId } = await params;
    if (!CHECKLIST_ITEMS.some((item) => item.id === itemId)) notFound(); // unknown document → 404

    return (
        <div className="checklist-item-page">
            <BackLink href={ROUTES.client.checklist}>
                Document checklist
            </BackLink>
            <ChecklistItemDetail itemId={itemId} />
        </div>
    );
}
