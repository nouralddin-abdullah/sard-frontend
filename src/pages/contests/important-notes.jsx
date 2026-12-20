import "../../locale/info";
import RulesPage from "./rules/RulesPage";
import { RULE_PAGES } from "./rules/rules-content";

/** /contests/important-notes: the owner's text on the competitions' text template (rules/RulesPage.jsx). */
const ImportantNotesPage = () => <RulesPage page={RULE_PAGES.importantNotes} />;

export default ImportantNotesPage;
