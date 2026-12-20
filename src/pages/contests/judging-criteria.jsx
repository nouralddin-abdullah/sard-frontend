import "../../locale/info";
import RulesPage from "./rules/RulesPage";
import { RULE_PAGES } from "./rules/rules-content";

/** /contests/judging-criteria: the owner's text on the competitions' text template (rules/RulesPage.jsx). */
const JudgingCriteriaPage = () => <RulesPage page={RULE_PAGES.judgingCriteria} />;

export default JudgingCriteriaPage;
