"use client";
import { exampleMessage } from "../examples";
import { clearFormErrors,showFormErrors } from "../forms/feedback";
import { FieldMark,FormLegend,FieldHint } from "../forms/labels";

import { useEffect,useId,useRef,useState,useSyncExternalStore } from "react";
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
  return <><label className="shop-field"><span className="field-caption">Որոնել ապրանք<FieldMark/></span><input type="search" onChange={search}/></label>
    <div ref={grid}>{children}</div>{empty && <p role="status">Որոնմամբ ապրանք չի գտնվել։</p>}</>;
}

function cart() {
  const items=read(cartKey,[]);
  return Array.isArray(items)?items:[];
}
const cartKey="siteon-shop-cart";
const cartEvent="siteon-cart-change";

function save(items) {
  localStorage.setItem(cartKey,JSON.stringify(items));
  window.dispatchEvent(new Event(cartEvent));
}

function subscribeCart(update) {
  window.addEventListener(cartEvent,update);
  window.addEventListener("storage",update);
  window.addEventListener("pageshow",update);
  return ()=>{
    window.removeEventListener(cartEvent,update);
    window.removeEventListener("storage",update);
    window.removeEventListener("pageshow",update);
  };
}

function itemCount() {
  return cart().reduce((sum,item)=>sum+(Number.isInteger(item?.qty) && item.qty>0?item.qty:0),0);
}

export function CartCount() {
  const count=useSyncExternalStore(subscribeCart,itemCount,()=>0);
  return <span className="shop-cart-count">{count}</span>;
}

export function ProductGallery({photos}) {
  const track=useRef(null);
  const [index,setIndex]=useState(0);
  if (!photos.length) return null;
  return <div className="shop-gallery">
    <div ref={track} className="shop-gallery-track" onScroll={event=>{
      const {scrollLeft,clientWidth}=event.currentTarget;
      if (clientWidth) setIndex(Math.round(scrollLeft/clientWidth));
    }}>{photos.map(({path,slide})=><div className="shop-gallery-slide" key={path}>{slide}</div>)}</div>
    {photos.length>1 && <div className="shop-thumbnails">{photos.map(({path,thumbnail},i)=><button key={path}
      type="button" aria-label={"Լուսանկար "+(i+1)} aria-pressed={index===i}
      onClick={()=>track.current.scrollTo({left:i*track.current.clientWidth})}>{thumbnail}</button>)}</div>}
  </div>;
}

export function AddProduct({product}) {
  const formId=useId();
  const timer=useRef(null);
  const [qty,setQty]=useState(1);
  const [notice,setNotice]=useState("");
  const [added,setAdded]=useState(false);
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  function add(event) {
    event.preventDefault();
    const form=event.currentTarget;
    clearFormErrors(form);
    setNotice("");
    const values=new FormData(form);
    const size=String(values.get("size") || ""),color=String(values.get("color") || "");
    const errors={};
    if (product.sizes.length && !product.sizes.includes(size)) errors.size="Ընտրեք չափսը։";
    if (product.colors.length && !product.colors.includes(color)) errors.color="Ընտրեք գույնը։";
    if (Object.keys(errors).length) {
      showFormErrors(form,errors);
      return;
    }
    const id=JSON.stringify([product.slug,size,color]);
    const items=cart(), match=items.find(item=>item.id===id);
    if ((!match && items.length>=20) || (match?.qty || 0)+qty>99) {
      setNotice("Զամբյուղի սահմանաչափը լրացել է։");
      return;
    }
    try {
      save(match?items.map(item=>item.id===id?{...item,qty:item.qty+qty}:item)
        : [...items,{id,slug:product.slug,name:product.name,price:product.price,size,color,qty}]);
    } catch {
      setNotice("Չհաջողվեց պահպանել զամբյուղը։");
      return;
    }
    setNotice("");
    setAdded(true);
    clearTimeout(timer.current);
    timer.current=setTimeout(()=>setAdded(false),6500);
  }
  return <>
    <form id={formId} className="shop-form shop-buy" noValidate onSubmit={add}><FormLegend/>
      {[["size","Չափս",product.sizes],["color","Գույն",product.colors]].map(([key,label,options])=>options.length>0 &&
        <fieldset key={key} className="shop-options"><legend>{label}<FieldMark required/></legend>
          {options.map(value=><label key={value}><input type="radio" name={key} value={value} required/><span>{value}</span></label>)}
        </fieldset>)}
      <div className="shop-stepper"><span>Քանակ</span><div>
        <button type="button" aria-label="Նվազեցնել քանակը" disabled={qty===1} onClick={()=>setQty(qty-1)}>−</button>
        <output aria-label="Քանակ">{qty}</output>
        <button type="button" aria-label="Ավելացնել քանակը" disabled={qty===99} onClick={()=>setQty(qty+1)}>+</button>
      </div></div>
      <button className="tenant-button">Ավելացնել զամբյուղ</button>
      {notice && <p role="alert">{notice}</p>}
    </form>
    <div className="shop-sticky-buy"><strong>{price(product.price)}</strong>
      <button className="tenant-button" type="submit" form={formId}>Ավելացնել զամբյուղ</button></div>
    {added && <div className="shop-toast"><span role="status">Ավելացվեց զամբյուղ</span>
      <a href="/shop/cart">Դիտել զամբյուղը</a>
      <button type="button" aria-label="Փակել ծանուցումը" onClick={()=>setAdded(false)}>×</button>
    </div>}
  </>;
}

export function ShopCart({siteKey,catalog,example=false,exampleUrl}) {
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
    const checkout=event.currentTarget;
    if (example) {setNotice("example");checkout.reset();return;}
    clearFormErrors(checkout);
    const form=new FormData(checkout);
    const token=form.get("cf-turnstile-response");
    if (!token) {showFormErrors(checkout,{verification:"Ավարտեք անվտանգության ստուգումը։"});return;}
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
        if (result.errors) showFormErrors(checkout,result.errors);
        else if (result.message==="captcha") showFormErrors(checkout,{verification:"Կրկնեք անվտանգության ստուգումը։"});
        else setNotice(result.message==="limited"?"Չափազանց շատ հարցումներ։ Փորձեք ավելի ուշ։":
          "Չհաջողվեց ուղարկել։ Ստուգեք ապրանքների առկայությունն ու ընտրանքները։");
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
      <label className="shop-field"><span className="field-caption">Քանակ · {item.name}<FieldMark/></span><input type="number" min="1" max="99" value={item.qty}
        onChange={event=>{const qty=Number(event.target.value);if (Number.isInteger(qty) && qty>=1 && qty<=99) replace(items.map(row=>row.id===item.id?{...row,qty}:row));}}/></label>
      <button type="button" onClick={()=>replace(items.filter(row=>row.id!==item.id))}>Հեռացնել</button>
    </li>)}</ul>
    <p><strong>Ընդամենը՝ {price(items.reduce((total,item)=>total+item.price*item.qty,0))}</strong></p>
    <form className="shop-form" onSubmit={submit}><FormLegend/>
      <label className="shop-field"><span className="field-caption">Անուն<FieldMark required/></span><input name="name" autoComplete="name" maxLength={120} required/></label>
      <label className="shop-field"><span className="field-caption">Հեռախոս<FieldMark required/></span><input name="phone" type="tel" autoComplete="tel" maxLength={30} required/><FieldHint format="phone"/></label>
      <label className="shop-field"><span className="field-caption">Ստացման եղանակ<FieldMark required/></span><select name="method" required value={method} onChange={event=>setMethod(event.target.value)}>
        {Object.entries(deliveryMethods).map(([key,label])=><option value={key} key={key}>{label}</option>)}
      </select></label>
      {method==="delivery" && <label className="shop-field"><span className="field-caption">Առաքման հասցե<FieldMark required/></span><input name="address" autoComplete="street-address" maxLength={300} required/></label>}
      <label className="shop-field"><span className="field-caption">Մեկնաբանություն<FieldMark/></span><textarea name="comment" maxLength={1000}/></label>
      <label><input type="checkbox" name="consent" required/> Համաձայն եմ, որ իմ տվյալներն օգտագործվեն այս պատվերի համար։<FieldMark required/></label>
    <a href="/privacy" target="_blank" rel="noopener">Գաղտնիության ծանուցում</a>
      {siteKey && <Turnstile resetKey={attempt} siteKey={siteKey} action="siteon_shop"/>}
      <small data-error-slot="verification" tabIndex={-1} className="field-error" role="alert"/>
      {!siteKey && !example && <p>Պատվերների ընդունումը ժամանակավորապես անհասանելի է։</p>}
      <button disabled={pending || (!siteKey && !example)} className="tenant-button">Ուղարկել պատվերը</button>
      {notice && <p role="status">{notice==="example"?<>{exampleMessage} <a href={exampleUrl}>Ստանալ նման կայք →</a></>:notice}</p>}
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
