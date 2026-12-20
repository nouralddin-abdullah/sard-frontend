import "../../locale/info";
import RulesPage from "./rules/RulesPage";
import { RULE_PAGES } from "./rules/rules-content";

/** /contests/winning-rules: the owner's text on the competitions' text template (rules/RulesPage.jsx). */
const WinningRulesPage = () => <RulesPage page={RULE_PAGES.winningRules} />;

export default WinningRulesPage;
