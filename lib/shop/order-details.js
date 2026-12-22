import { FormLegend,FieldMark } from "../forms/labels";
import { ActionForm } from "../forms/feedback";
import { deliveryMethods,orderStatuses,price } from "./model";

const next={new:"confirmed",confirmed:"shipped",shipped:"paid"};
export function OrderDetails({order,status,action}) {
  return <section className="card">
    <h2>Պատվեր {order.number}</h2>
    <p>{orderStatuses[status]} · {deliveryMethods[order.method]}</p>
    {order.address && <p>{order.address}</p>}
    {order.message && <p>{order.message}</p>}
    <ul>{order.items.map((item,index)=><li key={index}>{[item.name,item.size,item.color].filter(Boolean).join(" · ")}
      {" × "}{item.qty} · {price(item.price*item.qty)}</li>)}</ul>
    <p><strong>Ընդամենը՝ {price(order.total)}</strong></p>
    {next[status] && <ActionForm action={action} className="cabinet-form"><FormLegend/>
      <label><span className="field-caption">Պատվերի կարգավիճակ<FieldMark required/></span><select required name="status">
        <option value={next[status]}>{orderStatuses[next[status]]}</option>
        <option value="cancelled">{orderStatuses.cancelled}</option>
      </select></label>
      <button className="button secondary">Պահպանել կարգավիճակը</button>
    </ActionForm>}
  </section>;
}
