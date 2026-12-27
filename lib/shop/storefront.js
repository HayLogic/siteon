"use client";
import { exampleMessage } from "../examples";
import { clearFormErrors,showFormErrors } from "../forms/feedback";
import { TenantMark,TenantLegend,localizedErrors,tenantValidity } from "../tenant/form-locale";
import { tenantUi } from "../tenant/languages";
import { tenantPath } from "../tenant/pages";

import { useEffect,useId,useRef,useState,useSyncExternalStore } from "react";
import { deliveryMethods,price,productPath } from "./model";
import Turnstile from "../turnstile-widget";

function read(key,fallback) {
  try {return JSON.parse(localStorage.getItem(key)) ?? fallback;} catch {return fallback;}
}

export function CatalogFilter({children,locale}) {
  const ui=tenantUi(locale);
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
  return <><label className="shop-field"><span className="field-caption">{ui.search}<TenantMark locale={locale}/></span><input type="search" onChange={search}/></label>
    <div ref={grid}>{children}</div>{empty && <p role="status">{ui.noResults}</p>}</>;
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

export function ProductGallery({photos,locale}) {
  const ui=tenantUi(locale);
  const track=useRef(null);
  const [index,setIndex]=useState(0);
  if (!photos.length) return null;
  return <div className="shop-gallery">
    <div ref={track} className="shop-gallery-track" onScroll={event=>{
      const {scrollLeft,clientWidth}=event.currentTarget;
      if (clientWidth) setIndex(Math.round(scrollLeft/clientWidth));
    }}>{photos.map(({path,slide})=><div className="shop-gallery-slide" key={path}>{slide}</div>)}</div>
    {photos.length>1 && <div className="shop-thumbnails">{photos.map(({path,thumbnail},i)=><button key={path}
      type="button" aria-label={ui.item+" "+(i+1)} aria-pressed={index===i}
      onClick={()=>track.current.scrollTo({left:i*track.current.clientWidth})}>{thumbnail}</button>)}</div>}
  </div>;
}

export function AddProduct({product,locale}) {
  const ui=tenantUi(locale);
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
    if (product.sizes.length && !product.sizes.includes(size)) errors.size=ui.chooseSize;
    if (product.colors.length && !product.colors.includes(color)) errors.color=ui.chooseColor;
    if (Object.keys(errors).length) {
      showFormErrors(form,errors);
      return;
    }
    const id=JSON.stringify([product.slug,size,color]);
    const items=cart(), match=items.find(item=>item.id===id);
    if ((!match && items.length>=20) || (match?.qty || 0)+qty>99) {
      setNotice(ui.cartLimit);
      return;
    }
    try {
      save(match?items.map(item=>item.id===id?{...item,qty:item.qty+qty}:item)
        : [...items,{id,slug:product.slug,name:product.name,price:product.price,size,color,qty}]);
    } catch {
      setNotice(ui.cartFailed);
      return;
    }
    setNotice("");
    setAdded(true);
    clearTimeout(timer.current);
    timer.current=setTimeout(()=>setAdded(false),6500);
  }
  return <>
    <form id={formId} className="shop-form shop-buy" noValidate onSubmit={add}><TenantLegend locale={locale}/>
      {[["size",ui.size,product.sizes,product.translatedSizes],["color",ui.color,product.colors,product.translatedColors]].map(([key,label,options,translations])=>options.length>0 &&
        <fieldset key={key} className="shop-options"><legend>{label}<TenantMark locale={locale} required/></legend>
          {options.map((value,i)=><label key={value}><input type="radio" name={key} value={value} required/><span>{translations?.[i] || value}</span></label>)}
        </fieldset>)}
      <div className="shop-stepper"><span>{ui.qty}</span><div>
        <button type="button" aria-label={ui.minus} disabled={qty===1} onClick={()=>setQty(qty-1)}>−</button>
        <output aria-label={ui.qty}>{qty}</output>
        <button type="button" aria-label={ui.plus} disabled={qty===99} onClick={()=>setQty(qty+1)}>+</button>
      </div></div>
      <button className="tenant-button">{ui.add}</button>
      {notice && <p role="alert">{notice}</p>}
    </form>
    <div className="shop-sticky-buy"><strong>{price(product.price)}</strong>
      <button className="tenant-button" type="submit" form={formId}>{ui.add}</button></div>
    {added && <div className="shop-toast"><span role="status">{ui.added}</span>
      <a href={tenantPath({slug:"shop/cart",locale})}>{ui.viewCart}</a>
      <button type="button" aria-label={ui.close} onClick={()=>setAdded(false)}>×</button>
    </div>}
  </>;
}

export function ShopCart({siteKey,catalog,locale,example=false,exampleUrl}) {
  const ui=tenantUi(locale);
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
      return [{...item,price:product.price,name:product.name,displaySize:product.translatedSizes?.[product.sizes.indexOf(item.size)] || item.size,
        displayColor:product.translatedColors?.[product.colors.indexOf(item.color)] || item.color}];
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
    const invalid=tenantValidity(checkout,locale);
    if (Object.keys(invalid).length) {showFormErrors(checkout,invalid);return;}
    const form=new FormData(checkout);
    const token=form.get("cf-turnstile-response");
    if (!token) {showFormErrors(checkout,{verification:ui.verify});return;}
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
        if (result.errors) showFormErrors(checkout,localizedErrors(result.errors,locale));
        else if (result.message==="captcha") showFormErrors(checkout,{verification:ui.verify});
        else setNotice(result.message==="limited"?ui.limited:
          ui.orderFailed);
        return;
      }
      sessionStorage.setItem("siteon-shop-confirmation",result.number);
      save([]);
      window.location.assign(tenantPath({slug:"shop/confirmation",locale}));
    } catch {setNotice(ui.orderFailed);}
    finally {setPending(false);setAttempt(count=>count+1);}
  }
  if (!items) return null;
  if (!items.length) return <p>{ui.emptyCart} <a href={tenantPath({slug:"shop",locale})}>{ui.catalog} ↗</a></p>;
  return <div className="shop-cart">
    <ul>{items.map(item=><li key={item.id}>
      <a href={tenantPath({slug:productPath(item.slug),locale})}>{item.name}</a> {[item.displaySize,item.displayColor].filter(Boolean).join(" · ")}
      <p>{price(item.price)} × {item.qty}</p>
      <label className="shop-field"><span className="field-caption">{ui.qty} · {item.name}<TenantMark locale={locale}/></span><input type="number" min="1" max="99" value={item.qty}
        onChange={event=>{const qty=Number(event.target.value);if (Number.isInteger(qty) && qty>=1 && qty<=99) replace(items.map(row=>row.id===item.id?{...row,qty}:row));}}/></label>
      <button type="button" onClick={()=>replace(items.filter(row=>row.id!==item.id))}>{ui.remove}</button>
    </li>)}</ul>
    <p><strong>{ui.total} · {price(items.reduce((total,item)=>total+item.price*item.qty,0))}</strong></p>
    <form className="shop-form" noValidate={locale!=="hy"} onSubmit={submit}><TenantLegend locale={locale}/>
      <label className="shop-field"><span className="field-caption">{ui.name}<TenantMark locale={locale} required/></span><input name="name" autoComplete="name" maxLength={120} required/></label>
      <label className="shop-field"><span className="field-caption">{ui.phone}<TenantMark locale={locale} required/></span><input name="phone" type="tel" autoComplete="tel" maxLength={30} required/><small className="field-hint">+37477123456</small></label>
      <label className="shop-field"><span className="field-caption">{ui.deliveryMethod}<TenantMark locale={locale} required/></span><select name="method" required value={method} onChange={event=>setMethod(event.target.value)}>
        {Object.keys(deliveryMethods).map(key=><option value={key} key={key}>{ui[key]}</option>)}
      </select></label>
      {method==="delivery" && <label className="shop-field"><span className="field-caption">{ui.address}<TenantMark locale={locale} required/></span><input name="address" autoComplete="street-address" maxLength={300} required/></label>}
      <label className="shop-field"><span className="field-caption">{ui.comment}<TenantMark locale={locale}/></span><textarea name="comment" maxLength={1000}/></label>
      <label><input type="checkbox" name="consent" required/> {ui.orderConsent}<TenantMark locale={locale} required/></label>
    <a href={tenantPath({slug:"privacy",locale})} target="_blank" rel="noopener">{ui.privacy}</a>
      {siteKey && <Turnstile language={locale==="hy"?undefined:locale} resetKey={attempt} siteKey={siteKey} action="siteon_shop"/>}
      <small data-error-slot="verification" tabIndex={-1} className="field-error" role="alert"/>
      {!siteKey && !example && <p>{ui.unavailable}</p>}
      <button disabled={pending || (!siteKey && !example)} className="tenant-button">{ui.order}</button>
      {notice && <p role="status">{notice==="example"?<>{exampleMessage} <a href={exampleUrl}>Ստանալ նման կայք →</a></>:notice}</p>}
    </form>
  </div>;
}

export function ShopConfirmation({locale}) {
  const ui=tenantUi(locale);
  const [number,setNumber]=useState(null);
  useEffect(()=>{setNumber(sessionStorage.getItem("siteon-shop-confirmation") || "");},[]);
  if (number===null) return null;
  return number?<><p>{ui.orderNumber} · <strong>{number}</strong></p><p>{ui.orderCallback}</p></>:
    <p>{ui.noConfirmation} <a href={tenantPath({slug:"shop",locale})}>{ui.backShop} ↗</a></p>;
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
