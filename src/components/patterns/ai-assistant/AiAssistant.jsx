import Image from "next/image";
import Link from "next/link";
import "./AiAssistant.css";

// The AI review assistant at the top of the review queue (BEM block: .ai-assistant): a glowing,
// spinning orb on the left, a speech bubble with what the AI check found, and a note under it.
//   message  what the assistant says, e.g. "Olivia's passport has a finding for staff to review."
//   href     optional: makes the bubble a link (e.g. to the document with the finding)
//   status   the small line under the orb, e.g. "2 files not checked yet"
//   note     optional small line under the bubble
// The orb's spin, glow and float and the globe turn live in AiAssistant.css; they stop when
// the device asks for reduced motion.
export function AiAssistant({ message, href, status, note }) {
    return (
        <section className="ai-assistant" aria-label="AI review assistant">
            <div className="ai-assistant__avatar">
                <span className="ai-assistant__orb" aria-hidden>
                    <span className="ai-assistant__ring" />
                    {/* The blue circle turns like a globe: two FlowOui marks (public/logo-mark-white.svg)
                        sit on opposite sides of it and slide across the front in turn */}
                    <span className="ai-assistant__globe">
                        <Image
                            src="/logo-mark-white.svg"
                            alt=""
                            width={47}
                            height={51}
                            className="ai-assistant__icon"
                        />
                        <Image
                            src="/logo-mark-white.svg"
                            alt=""
                            width={47}
                            height={51}
                            className="ai-assistant__icon ai-assistant__icon--far"
                        />
                    </span>
                </span>
                <p className="ai-assistant__name">AI review assistant</p>
                {status && <p className="ai-assistant__status">{status}</p>}
            </div>

            <div className="ai-assistant__body">
                <div className="ai-assistant__bubble">
                    <Image
                        src="/overview/memo-tail.svg"
                        alt=""
                        width={45}
                        height={41}
                        className="ai-assistant__tail"
                    />
                    {href ? (
                        <Link href={href} className="ai-assistant__message">
                            {message}
                        </Link>
                    ) : (
                        <p className="ai-assistant__message">{message}</p>
                    )}
                </div>
                {note && <p className="ai-assistant__note">{note}</p>}
            </div>
        </section>
    );
}
