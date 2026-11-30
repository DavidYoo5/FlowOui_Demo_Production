import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/layouts/back-link/BackLink";
import { PageHeader } from "@/components/layouts/page-header/PageHeader";
import { AssignCaseForm } from "@/components/patterns/case-form/AssignCaseForm";
import { RcicApproval } from "@/components/patterns/case-form/RcicApproval";
import { CustomCard } from "@/components/patterns/custom-card/CustomCard";
import { CustomTable } from "@/components/patterns/data-table/CustomTable";
import { DocumentReview } from "@/components/patterns/document-review/DocumentReview";
import { StepAnswers } from "@/components/patterns/intake-review/IntakeAnswers";
import { FactList } from "@/components/patterns/fact-list/FactList";
import { Avatar } from "@/components/ui/Avatar";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { StatusPill } from "@/components/ui/StatusPill";
import { TextLink } from "@/components/ui/TextLink";
import { DownloadButton } from "@/components/ui/DownloadButton";
import { INTAKE_CATEGORIES } from "@/data/intake-steps";
import { CHECKLIST_STATUS } from "@/lib/checklist";
import { getCategoryProgress, getCategorySteps } from "@/lib/intake";
import { formatDate, formatDay } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { requireRole } from "@/lib/session";
import { getClient, listMemos } from "@/lib/staff-data";
import { listStaff } from "@/lib/review-queue";
import { cn } from "@/lib/utils";
import "@/components/patterns/review/Review.css";

export const metadata = { title: "Client · FlowOui Staff" };

// The filter tabs under the client's name. Each is a link (?tab=memos), so the chosen tab
// survives a refresh and needs no state.
const TABS = [
    { id: "details", label: "Case & contact details" },
    { id: "memos", label: "Memos" },
    { id: "documents", label: "Documents" },
    { id: "intake", label: "Intake answers" },
];

const DOCUMENT_COLUMNS = [
    { key: "label", header: "Requirement", width: "22%" },
    { key: "status", header: "Status", width: "16%" },
    { key: "uploaded", header: "Uploaded", width: "14%" },
    { key: "review", header: "File and review" },
];

// One client for staff: assign the visa type and due date, read their intake, and open and
// review their documents. One group of cards at a time, picked with the tabs (?tab=).
export default async function StaffClientPage({ params, searchParams }) {
    const { clientId } = await params;
    const { tab: tabParam } = await searchParams;
    const tab = TABS.some((t) => t.id === tabParam) ? tabParam : "details";
    const { supabase, profile } = await requireRole("staff");
    const [client, memos, staff] = await Promise.all([
        getClient(supabase, clientId),
        listMemos(supabase, { clientId }),
        listStaff(supabase),
    ]);
    if (!client) notFound();

    // RCIC sign-off: shown once the intake is reviewed and every required document approved.
    const atRcicStep = ["rcic_review", "ready_for_packaging"].includes(
        client.stage.id,
    );
    const approver = staff[client.application?.rcic_approved_by];
    const approval = `Approved for packaging by ${approver?.full_name || "an RCIC"} on ${formatDay(client.application?.rcic_approved_at)}`;

    const contact = [
        ["Email", client.email],
        ["Phone", client.phone || "—"],
        ["Country of residence", client.country || "—"],
        ["City", client.city || "—"],
        ["Application number", client.application_ref ?? "—"],
        ["Joined", formatDate(client.created_at)],
    ];

    const documentRows = client.documents.map((doc) => ({
        id: doc.id,
        toReview: ["submitted", "under_review"].includes(doc.status),
        label: doc.label,
        status: (
            <StatusPill tone={CHECKLIST_STATUS[doc.status]?.tone}>
                {CHECKLIST_STATUS[doc.status]?.label ?? doc.status}
            </StatusPill>
        ),
        uploaded: formatDay(doc.uploadedAt),
        review: doc.documentId ? (
            <DocumentReview
                key={`${doc.documentId}-${doc.status}`}
                document={doc}
            />
        ) : (
            <span className="staff-page__muted">Not uploaded yet</span>
        ),
    }));

    return (
        <>
            <BackLink href={ROUTES.staff.clients}>Clients</BackLink>
            <div className="client-person client-person--header">
                <Avatar
                    src={client.avatar_url}
                    name={client.full_name}
                    size="lg"
                />
                <PageHeader
                    className="client-person__header"
                    eyebrow={client.application_ref}
                    title={client.full_name || client.email}
                    subtitle={
                        <StatusPill tone={client.stage.tone}>
                            {client.stage.label}
                        </StatusPill>
                    }
                />
            </div>
            <div className="staff-page">
                <nav aria-label="Client sections" className="review-tabs">
                    {TABS.map((t) => (
                        <Link
                            key={t.id}
                            href={`${ROUTES.staff.client(client.id)}?tab=${t.id}`}
                            scroll={false}
                            aria-current={tab === t.id ? "page" : undefined}
                            className={cn(
                                "review-tabs__tab",
                                tab === t.id && "review-tabs__tab--active",
                            )}
                        >
                            {t.label}
                        </Link>
                    ))}
                </nav>

                {tab === "details" && (
                    <>
                        {atRcicStep && (
                            <CustomCard title="RCIC review">
                                <RcicApproval
                                    clientId={client.id}
                                    ready={
                                        client.stage.id ===
                                        "ready_for_packaging"
                                    }
                                    canApprove={profile.job_title === "RCIC"}
                                    approval={approval}
                                />
                            </CustomCard>
                        )}
                        <div className="staff-page__columns">
                            <CustomCard title="Case details">
                                <p className="case-form__hint">
                                    The client sees the visa type and due date
                                    on their overview, intake and profile.
                                </p>
                                <AssignCaseForm
                                    client={client}
                                    staff={Object.values(staff)}
                                />
                            </CustomCard>

                            <CustomCard
                                title="Progress"
                                action={
                                    client.intakeSubmittedAt && (
                                        <TextLink
                                            href={ROUTES.staff.reviewIntake(
                                                client.id,
                                            )}
                                            size="sm"
                                        >
                                            Review intake
                                            <ArrowUpRight aria-hidden />
                                        </TextLink>
                                    )
                                }
                            >
                                <div>
                                    <div className="staff-page__meter-label">
                                        <span className="staff-page__muted">
                                            Intake
                                        </span>
                                        <strong>{client.intakePercent}%</strong>
                                    </div>
                                    <ProgressBar
                                        value={client.intakePercent}
                                        aria-label="Intake complete"
                                    />
                                </div>
                                <p className="staff-page__muted">
                                    {client.intakeSubmittedAt
                                        ? `Intake submitted ${formatDay(client.intakeSubmittedAt)}.`
                                        : client.lastActivityAt
                                          ? `Last saved ${formatDay(client.lastActivityAt)}.`
                                          : "Hasn't started the intake yet."}
                                </p>
                                <p className="staff-page__muted">
                                    {client.documentsUploaded} of{" "}
                                    {client.documentsTotal} documents uploaded
                                    {client.documentsToReview > 0 &&
                                        `, ${client.documentsToReview} waiting for your review`}
                                    .
                                </p>
                            </CustomCard>
                        </div>

                        <CustomCard title="Contact details">
                            <FactList facts={contact} />
                        </CustomCard>

                        <CustomCard
                            title="Case package"
                            action={
                                <DownloadButton
                                    href={ROUTES.staff.casePackage(client.id)}
                                >
                                    Download case package
                                </DownloadButton>
                            }
                        >
                            <p className="staff-page__muted">
                                A zip of the intake PDF with the case summary,
                                plus every approved document.
                            </p>
                        </CustomCard>
                    </>
                )}

                {/* The conversations themselves live on Updates & Memo, filtered to this client. */}
                {tab === "memos" && (
                    <CustomCard
                        title="Memos"
                        action={
                            <TextLink
                                href={`${ROUTES.staff.updates}?client=${client.id}`}
                                size="sm"
                            >
                                Open in Updates & Memo
                                <ArrowUpRight aria-hidden />
                            </TextLink>
                        }
                    >
                        {memos.length === 0 ? (
                            <p className="staff-page__muted">
                                No memos with this client yet. Start one from
                                Updates & Memo.
                            </p>
                        ) : (
                            <ul className="staff-page__list">
                                {memos.slice(0, 5).map((memo) => (
                                    <li
                                        key={memo.id}
                                        className="staff-page__list-item"
                                    >
                                        <TextLink
                                            href={`${ROUTES.staff.updates}?client=${client.id}#memo-${memo.id}`}
                                        >
                                            {memo.subject}
                                        </TextLink>
                                        <StatusPill
                                            tone={
                                                memo.waitingOnStaff
                                                    ? "warning"
                                                    : memo.staffUnread
                                                      ? "info"
                                                      : "neutral"
                                            }
                                        >
                                            {memo.waitingOnStaff
                                                ? "Waiting on you"
                                                : memo.staffUnread
                                                  ? "Unread"
                                                  : "Waiting on client"}
                                        </StatusPill>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </CustomCard>
                )}

                {tab === "documents" && (
                    <CustomCard title="Documents">
                        <CustomTable
                            columns={DOCUMENT_COLUMNS}
                            rows={documentRows}
                            emptyMessage="No documents required"
                            highlightRow={(row) => row.toReview}
                        />
                    </CustomCard>
                )}

                {tab === "intake" && (
                    <CustomCard title="Intake answers">
                        {INTAKE_CATEGORIES.map((category) => {
                            const { done, total } = getCategoryProgress(
                                category.id,
                                client.answers,
                            );
                            return (
                                <details
                                    key={category.id}
                                    className="staff-intake"
                                >
                                    <summary className="staff-intake__summary">
                                        <span>{category.label}</span>
                                        <span className="staff-page__muted">
                                            {done} of {total} complete
                                        </span>
                                    </summary>
                                    <div className="staff-intake__steps">
                                        {getCategorySteps(category.id).map(
                                            (step) => (
                                                <section
                                                    key={step.id}
                                                    className="intake-review__step"
                                                >
                                                    <h3 className="intake-review__step-title">
                                                        {step.title}
                                                    </h3>
                                                    <StepAnswers
                                                        step={step}
                                                        answer={
                                                            client.answers[
                                                                step.id
                                                            ]
                                                        }
                                                    />
                                                </section>
                                            ),
                                        )}
                                    </div>
                                </details>
                            );
                        })}
                    </CustomCard>
                )}
            </div>
        </>
    );
}
