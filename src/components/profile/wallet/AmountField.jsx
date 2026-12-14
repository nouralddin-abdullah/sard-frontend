import { useTranslation } from "react-i18next";
import ChoiceChips from "../../../ui/ChoiceChips";
import TextField from "../../../ui/TextField";
import { formatNumber } from "../../../ui/format";
import { parsePoints } from "./wallet-format";

/**
 * How many points: a text field for digits (the phone's number pad; Arabic-Indic digits read too) and the ready
 * amounts as chips (a chip turns the field to it; one that is out of reach, `isDisabled`, is left out). `text` is
 * what she typed; `onChange(text)`.
 */
const AmountField = ({ label, helper, error, text, onChange, amounts, isDisabled = () => false }) => {
  const { t } = useTranslation();
  const points = parsePoints(text);
  const options = amounts.filter((amount) => !isDisabled(amount)).map((amount) => ({ value: amount, label: formatNumber(amount) }));
  return (
    <div className="flex flex-col gap-3">
      <TextField
        label={label}
        value={text}
        inputMode="numeric"
        autoComplete="off"
        helper={helper}
        error={error}
        onChange={(event) => onChange(event.target.value)}
      />
      {options.length > 0 && (
        <ChoiceChips
          label={t("wallet.quick")}
          value={options.some((option) => option.value === points) ? points : null}
          onChange={(amount) => onChange(String(amount))}
          options={options}
        />
      )}
    </div>
  );
};

export default AmountField;
