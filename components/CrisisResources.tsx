import { CRISIS_LINES, EMERGENCY_NOTE } from "@/lib/resources";

interface CrisisResourcesProps {
  tone?: "dark" | "light";
  showEmergencyNote?: boolean;
  headingLevel?: "h3" | "h4";
}

/**
 * The single source of crisis contact details used on the landing page and in
 * the in-call support dialog. External links open in a new tab.
 */
export default function CrisisResources({
  tone = "dark",
  showEmergencyNote = true,
  headingLevel = "h3",
}: CrisisResourcesProps) {
  const Heading = headingLevel;
  return (
    <div className={`crisisBlock crisisBlock--${tone}`}>
      <ul className="crisisGrid">
        {CRISIS_LINES.map((line) => (
          <li key={line.id} className="crisisItem">
            <span className="crisisRegion">{line.region}</span>
            <Heading className="crisisName">{line.name}</Heading>
            <p className="crisisSummary">{line.summary}</p>
            <div className="crisisContacts">
              {line.contacts.map((contact) => {
                const external = contact.href.startsWith("http");
                return (
                  <a
                    key={contact.href}
                    className="crisisContact"
                    href={contact.href}
                    {...(external
                      ? { target: "_blank", rel: "noopener noreferrer" }
                      : {})}
                  >
                    {contact.label}
                  </a>
                );
              })}
            </div>
            {line.note ? <p className="crisisNote">{line.note}</p> : null}
          </li>
        ))}
      </ul>
      {showEmergencyNote ? (
        <p className="crisisEmergency">{EMERGENCY_NOTE}</p>
      ) : null}
    </div>
  );
}
