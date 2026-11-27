import { Megaphone } from "lucide-react";
import { PageHeader } from "@/components/layouts/page-header/PageHeader";
import { IntakeMemo } from "@/components/patterns/memo/IntakeMemo";
import { ChecklistProgressCard } from "@/components/patterns/progress-card/ChecklistProgressCard";
import { IntakeProgressCard } from "@/components/patterns/progress-card/IntakeProgressCard";
import { CustomCard } from "@/components/patterns/custom-card/CustomCard";
import {
    LatestNotifications,
    UnreadNotificationsDot,
} from "@/components/patterns/notice-status/LatestNotifications";
import { IntakeJourney } from "@/components/patterns/journey-stepper/IntakeJourney";
import { UserFirstName } from "@/components/patterns/user-name/UserFirstName";
import {
    ApplicationInfo,
    ApplicationLabel,
} from "@/components/patterns/application-info/ApplicationInfo";
import "./client-overview.css";

// Client Overview (BEM block: .client-overview).
// Notifications come from Updates & Memo; visa type and due date are set by staff (profiles table).
export default function ClientOverviewPage() {
    return (
        <>
            <PageHeader
                title={
                    <>
                        Welcome back, <UserFirstName />
                    </>
                }
                subtitle={<ApplicationLabel />}
            />

            {/* Cards stack 16px apart; below them, journey + info on the left, notifications on the right */}
            <div className="client-overview">
                <IntakeMemo />

                <IntakeProgressCard />
                <ChecklistProgressCard />

                <div className="client-overview__columns">
                    <div className="client-overview__column">
                        <CustomCard title="Your application journey">
                            <div className="client-overview__journey">
                                <IntakeJourney />
                            </div>
                        </CustomCard>
                        <CustomCard
                            title="Your application info"
                            className="client-overview__info-card"
                        >
                            <ApplicationInfo />
                        </CustomCard>
                    </div>
                    <CustomCard
                        title={
                            <>
                                Latest Notifications
                                <UnreadNotificationsDot />
                            </>
                        }
                        icon={<Megaphone />}
                        borderless
                    >
                        <LatestNotifications />
                    </CustomCard>
                </div>
            </div>
        </>
    );
}
