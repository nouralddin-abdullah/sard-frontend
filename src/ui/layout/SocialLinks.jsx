import { useId } from "react";
import { SOCIAL_ACCOUNTS, SOCIAL_HEADING, SOCIAL_LINK_REL, SOCIAL_LINK_TARGET, socialLinkLabel } from "../../constants/social";
import IconButton from "../IconButton";
import { SOCIAL_MARKS } from "../brand/SocialMarks";

/**
 * The site footer's «تابعنا»: Sard's accounts (src/constants/social.js) as round icon links, the networks' own marks,
 * each named «سرد على …» (its aria-label and tooltip) and opened in a new tab (rel="me noopener"). The SEO worker's
 * footer has the same row as text links.
 */
const SocialLinks = ({ className }) => {
  const id = useId();
  return (
    <div className={className}>
      <p id={id} className="pb-2 text-title-sm text-on-surface">
        {SOCIAL_HEADING}
      </p>
      <ul aria-labelledby={id} className="flex flex-wrap gap-3">
        {SOCIAL_ACCOUNTS.map((account) => (
          <li key={account.key}>
            <IconButton
              icon={SOCIAL_MARKS[account.key]}
              label={socialLinkLabel(account)}
              variant="circle"
              href={account.url}
              target={SOCIAL_LINK_TARGET}
              rel={SOCIAL_LINK_REL}
            />
          </li>
        ))}
      </ul>
    </div>
  );
};

export default SocialLinks;
