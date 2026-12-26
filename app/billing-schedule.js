import { date } from "../lib/admin-format";
import { billingPeriod } from "../lib/billing-period";

export default function BillingSchedule({ subscription }) {
  const period = billingPeriod(subscription);
  return <>
    {subscription.postpaid && <p>Վճարման օրը՝ ամսի {subscription.billing_anchor_day}-ը</p>}
    {period && <p>Ընթացիկ սպասարկման շրջանը՝ {period.label}</p>}
    <p>{subscription.postpaid ? "Հաջորդ հաշվի ամսաթիվը" : "Հաջորդ գանձումը"}՝ {date(subscription.next_charge_at)}</p>
  </>;
}
