import { useId } from "react";
import { useTranslation } from "react-i18next";
import instapayLogo from "../../../assets/InstaPay_Logo.png";
import paypalLogo from "../../../assets/Paypal_2014_logo.webp";
import vodafoneLogo from "../../../assets/vodaphonecash.png";
import Radio from "../../../ui/Radio";
import { METHODS, currencyOf } from "./wallet-format";

const LOGOS = { VodafoneCash: vodafoneLogo, InstaPay: instapayLogo, PayPal: paypalLogo };

/**
 * The payment method, by the API's names (VodafoneCash, InstaPay, PayPal): a radio group (a fieldset and its legend;
 * the arrows move between them), each option a 56-tall row with the service's logo (its own mark, as before), its name
 * and the currency it is quoted in.
 */
const MethodPicker = ({ legend, value, onChange }) => {
  const { t } = useTranslation();
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-title-sm text-on-surface">{legend}</legend>
      <div className="flex flex-col gap-2">
        {METHODS.map((method) => (
          <Radio
            key={method}
            name={name}
            value={method}
            checked={value === method}
            onChange={() => onChange(method)}
            className="min-h-14 rounded-input bg-surface-container-high ps-4 pe-3"
            label={
              <span className="flex items-center gap-3">
                <img src={LOGOS[method]} alt="" width={32} height={32} className="size-8 shrink-0 object-contain" />
                <span className="flex min-w-0 flex-col">
                  <span className="text-title-sm">{t(`wallet.methods.${method}`)}</span>
                  <span className="text-body-sm text-on-surface-variant">{t(`wallet.currency.${currencyOf(method)}`)}</span>
                </span>
              </span>
            }
          />
        ))}
      </div>
    </fieldset>
  );
};

export default MethodPicker;
