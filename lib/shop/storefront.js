"use client";

import { useEffect,useRef,useState } from "react";
import { deliveryMethods,price,productPath } from "./model";
import Turnstile from "../turnstile-widget";

function read(key,fallback) {
  try {return JSON.parse(localStorage.getItem(key)) ?? fallback;} catch {return fallback;}
}

export function CatalogFilter({children}) {
  const grid=useRef(null);
  const [empty,setEmpty]=useState(false);
  function search(event) {
    const value=event.target.value.trim().toLocaleLowerCase("hy");
    let count=0;
    for (const card of grid.current.querySelectorAll("[data-shop-product]")) {
      card.hidden=!card.dataset.shopProduct.toLocaleLowerCase("hy").includes(value);
      if (!card.hidden) count++;
    }
    setEmpty(!count);
  }
  return <><label className="shop-field">Որոնել ապրանք<input type="search" onChange={search}/></label>
    <div ref={grid}>{children}</div>{empty && <p role="status">Որոնմամբ ապրանք չի գտնվել։</p>}</>;
}

function cart() {
  const items=read("siteon-shop-cart",[]);
  return Array.isArray(items)?items:[];
}
function save(items) {localStorage.setItem("siteon-shop-cart",JSON.stringify(items));}

export function AddProduct({product}) {
  const [notice,setNotice]=useState("");
  function add(event) {
    event.preventDefault();
    const values=new FormData(event.currentTarget);
    const size=String(values.get("size") || ""),color=String(values.get("color") || "");
    const id=JSON.stringify([product.slug,size,color]);
    const items=cart(), match=items.find(item=>item.id===id);
    if ((!match && items.length>=20) || match?.qty>=99) {
      setNotice("Զամբյուղի սահմանաչափը լրացել է։");
      return;
    }
    save(match?items.map(item=>item.id===id?{...item,qty:item.qty+1}:item)
      : [...items,{id,slug:product.slug,name:product.name,price:product.price,size,color,qty:1}]);
    setNotice("Ավելացվել է զամբյուղում։");
  }
  return <form className="shop-form" onSubmit={add}>
    {[[ "size","Չափս",product.sizes],["color","Գույն",product.colors]].map(([key,label,options])=>options.length>0 &&
      <label className="shop-field" key={key}>{label}<select name={key} required>
        <option value="">Ընտրել</option>{options.map(value=><option key={value}>{value}</option>)}
      </select></label>)}
    <button className="tenant-button">Ավելացնել զամբյուղում</button>
    {notice && <p role="status">{notice} <a href="/shop/cart">Բացել զամբյուղը ↗</a></p>}
  </form>;
}

export function ShopCart({siteKey,catalog}) {
  const [items,setItems]=useState(null);
  const [method,setMethod]=useState("delivery");
  const [pending,setPending]=useState(false);
  const [notice,setNotice]=useState("");
  const [attempt,setAttempt]=useState(0);
  const requestId=useRef(null);
  useEffect(()=>{
    const products=new Map(catalog.map(product=>[product.slug,product]));
    const next=cart().flatMap(item=>{
      const product=products.get(item.slug);
      if (!product || product.status==="soldout" || (product.sizes.length?!product.sizes.includes(item.size):item.size)
        || (product.colors.length?!product.colors.includes(item.color):item.color)) return [];
      return [{...item,price:product.price}];
    });
    save(next);
    setItems(next);
  },[catalog]);
  function replace(next) {requestId.current=null;save(next);setItems(next);}
  async function submit(event) {
    event.preventDefault();
    if (pending || !items?.length) return;
    const form=new FormData(event.currentTarget);
    const token=form.get("cf-turnstile-response");
    if (!token) {setNotice("Ավարտեք անվտանգության ստուգումը։");return;}
    setPending(true);setNotice("");
    try {
      requestId.current ||= crypto.randomUUID();
      const query=new URLSearchParams(window.location.search);
      const stored=JSON.parse(sessionStorage.getItem("siteon-shop-utm") || "{}");
      const utm=Object.fromEntries(["utm_source","utm_medium","utm_campaign","utm_term","utm_content"]
        .flatMap(key=>query.get(key) || stored[key]?[[key,query.get(key) || stored[key]]]:[]));
      const response=await fetch("/_tenant/events",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        event:"shop_order",token,requestId:requestId.current,utm,
        details:{name:form.get("name"),phone:form.get("phone"),method,address:form.get("address"),comment:form.get("comment"),consent:form.has("consent")},
        items:items.map(({slug,qty,size,color,price})=>({slug,qty,size,color,quotedPrice:String(price)})),
      })});
      const result=await response.json();
      if (!response.ok) {
        setNotice(result.message==="limited"?"Չափազանց շատ հարցումներ։ Փորձեք ավելի ուշ։":
          result.message==="captcha"?"Կրկնեք անվտանգության ստուգումը։":"Չհաջողվեց ուղարկել։ Ստուգեք ապրանքների առկայությունն ու լրացված դաշտերը։");
        return;
      }
      sessionStorage.setItem("siteon-shop-confirmation",result.number);
      save([]);
      window.location.assign("/shop/confirmation");
    } catch {setNotice("Չհաջողվեց ուղարկել պատվերը։ Կրկին փորձեք։");}
    finally {setPending(false);setAttempt(count=>count+1);}
  }
  if (!items) return null;
  if (!items.length) return <p>Զամբյուղը դատարկ է։ <a href="/shop">Դիտել ապրանքները ↗</a></p>;
  return <div className="shop-cart">
    <ul>{items.map(item=><li key={item.id}>
      <a href={productPath(item.slug)}>{item.name}</a> {[item.size,item.color].filter(Boolean).join(" · ")}
      <p>{price(item.price)} × {item.qty}</p>
      <label className="shop-field">Քանակ · {item.name}<input type="number" min="1" max="99" value={item.qty}
        onChange={event=>{const qty=Number(event.target.value);if (Number.isInteger(qty) && qty>=1 && qty<=99) replace(items.map(row=>row.id===item.id?{...row,qty}:row));}}/></label>
      <button type="button" onClick={()=>replace(items.filter(row=>row.id!==item.id))}>Հեռացնել</button>
    </li>)}</ul>
    <p><strong>Ընդամենը՝ {price(items.reduce((total,item)=>total+item.price*item.qty,0))}</strong></p>
    <form className="shop-form" onSubmit={submit}>
      <label className="shop-field">Անուն<input name="name" autoComplete="name" maxLength={120} required/></label>
      <label className="shop-field">Հեռախոս<input name="phone" type="tel" autoComplete="tel" maxLength={30} required/></label>
      <label className="shop-field">Ստացման եղանակ<select value={method} onChange={event=>setMethod(event.target.value)}>
        {Object.entries(deliveryMethods).map(([key,label])=><option value={key} key={key}>{label}</option>)}
      </select></label>
      {method==="delivery" && <label className="shop-field">Առաքման հասցե<input name="address" autoComplete="street-address" maxLength={300} required/></label>}
      <label className="shop-field">Մեկնաբանություն<textarea name="comment" maxLength={1000}/></label>
      <label><input type="checkbox" name="consent" required/> Համաձայն եմ, որ իմ տվյալներն օգտագործվեն այս պատվերի համար։</label>
      {siteKey && <Turnstile resetKey={attempt} siteKey={siteKey} action="siteon_shop"/>}
      {!siteKey && <p>Պատվերների ընդունումը ժամանակավորապես անհասանելի է։</p>}
      <button disabled={pending || !siteKey} className="tenant-button">Ուղարկել պատվերը</button>
      {notice && <p role="alert">{notice}</p>}
    </form>
  </div>;
}

export function ShopConfirmation() {
  const [number,setNumber]=useState(null);
  useEffect(()=>{setNumber(sessionStorage.getItem("siteon-shop-confirmation") || "");},[]);
  if (number===null) return null;
  return number?<><p>Պատվերի համար՝ <strong>{number}</strong></p><p>Մենք կզանգահարենք պատվերը հաստատելու համար</p></>:
    <p>Այս դիտարկիչում պատվերի հաստատում չկա։ <a href="/shop">Վերադառնալ խանութ ↗</a></p>;
}

export function ShopTracking() {
  useEffect(()=>{
    const params=new URLSearchParams(location.search);
    const tracking=Object.fromEntries(["utm_source","utm_medium","utm_campaign","utm_term","utm_content"]
      .filter(key=>params.get(key)).map(key=>[key,params.get(key).slice(0,160)]));
    if (Object.keys(tracking).length) sessionStorage.setItem("siteon-shop-utm",JSON.stringify(tracking));
  },[]);
  return null;
}
