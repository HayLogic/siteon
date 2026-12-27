import { exampleStart } from "../examples";
import Image from "next/image";
import { ArrowUpRight, Clock3, Menu, Sparkles } from "lucide-react";
import { hasPlaceholder } from "../editor/fields";
import { BookingForm, ContactLinks } from "./interaction";
import { assetUrl, blocksOf, clean, contactLinks, itemsOf } from "./content";
import { workingHoursText } from "./hours";
import { languageAlternates,tenantPage,tenantPageLabels,tenantPath } from "./pages";
import "./tenant.css";
import "./editorial.css";
import { ShopContent,ShopFeatured } from "../shop/public";
import { CartCount } from "../shop/storefront";
import "../shop/shop.css";
import { tenantFaq } from "./guide";
import { tenantMap } from "./map";
import { switchLabels,tenantUi } from "./languages";
import { themeStyle } from "./theme";

const themes = new Set(["beauty","dental","restaurant","auto","education","shop","tourism"]);

function Photo({ image, workspace, hero = false, fullBleed = false }) {
  const src = assetUrl(workspace, image);
  if (!src) return null;
  return <Image src={src} alt={clean(image.alt)} width={hero ? 960 : 640} height={hero ? 640 : 480}
    sizes={fullBleed ? "100vw" : hero ? "(max-width: 720px) 100vw, 550px" : "(max-width: 560px) 100vw, (max-width: 900px) 50vw, 360px"}
    preload={hero} fetchPriority={hero?"high":undefined} className="tenant-photo" />;
}

function Text({value,preview,bold=false,preserve=false}) {
  const text=preserve ? value : clean(value);
  const parts=bold?text.split(/(\*\*[^*]+\*\*)/g):[text];
  return parts.map((part,index)=>{
    const strong=bold && part.startsWith("**") && part.endsWith("**");
    const body=strong?part.slice(2,-2):part;
    const display=preview?body.split(/(\[[^\[\]\r\n]+\])/g).map((token,i)=>
      i%2===1?<mark key={i}>{token}</mark>:token):body;
    return strong?<strong key={index}>{display}</strong>:<span key={index}>{display}</span>;
  });
}

function eyebrowText(value) {
  return clean(value).split("·").map(part=>{
    const text=part.trim();
    const normalized=text.replace(/[A-Za-z]+/g,word=>word.toUpperCase());
    if (!/[Ա-Ֆ]/.test(normalized) || /[ա-ֆև]/.test(normalized)) return normalized;
    return normalized.replace(/[Ա-Ֆ]+/g,(word,index)=>index===0
      ? word[0]+word.slice(1).toLocaleLowerCase("hy") : word.toLocaleLowerCase("hy"));
  }).join(" · ");
}

function Header({ content, fallback, primary = false, preview = false, rich = false, editorial = false }) {
  const title = clean(content.title) || fallback;
  const Heading = primary ? "h1" : "h2";
  return <>{editorial && clean(content.eyebrow) && <p className="tenant-eyebrow"><Text value={eyebrowText(content.eyebrow)} preview={preview}/></p>}
    {title && <Heading><span className="tenant-title-main"><Text value={title} preview={preview}/></span>{editorial && primary && clean(content.titleAccent) &&
      <span className="tenant-title-accent"><Text value={content.titleAccent} preview={preview}/></span>}</Heading>}
    {clean(content.text) && (rich ? content.text.trim().split(/\n\s*\n/).map((paragraph,i)=>
      <p key={i} className="tenant-rich"><Text value={paragraph} preview={preview} bold/></p>) :
      <p><Text value={content.text} preview={preview}/></p>)}</>;
}

function Arrow() {return <ArrowUpRight size={18} strokeWidth={1.6} aria-hidden="true"/>;}

function PageLink({target,onPageChange,anchor="",children,...props}) {
  if (onPageChange && target?.id) return <button type="button" {...props} onClick={()=>onPageChange(target.id)}>{children}</button>;
  return <a {...props} href={(target?tenantPath(target):props.href || "#tenant-content")+anchor}>{children}</a>;
}

function LocationMap({content={},location,preview,editorial,id,locale}) {
  const map=tenantMap(location);
  const ui=tenantUi(locale);
  if (!map) return null;
  return <section id={id} className="tenant-section tenant-location-map">
    <Header preview={preview} content={content} editorial={editorial} fallback={ui.map}/>
    {!preview && <iframe title={`${ui.mapTitle}: ${map.address}`} src={map.embed} loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"/>}
    <p>{map.address}</p>
    <div className="tenant-contact-links">
      <a className="tenant-button" href={map.open} target="_blank" rel="noopener noreferrer">{ui.openMap}</a>
      <a className="tenant-button" href={map.directions} target="_blank" rel="noopener noreferrer">{ui.directions}</a>
    </div>
  </section>;
}

function Block({ locale, industry, showContactPhone, block, workspace, booking, primary, preview, more, contactLocation, onPageChange, contactPage, editorial, bookingAnchor }) {
  const {type,content:c,id} = block;
  const ui=tenantUi(locale);
  const normal = { id, className:`tenant-section tenant-block-${type}` };
  switch (type) {
    case "hero":
      return <section id={id} className={"tenant-hero"+(assetUrl(workspace,c.image)?" tenant-hero-image":"")}><div className="tenant-hero-copy"><Header preview={preview} content={c} primary={primary} editorial={editorial} />
        <PageLink className="tenant-button" target={contactPage} anchor={contactPage && bookingAnchor?"#booking":""} href={booking || "#tenant-content"} onPageChange={onPageChange}><Text value={clean(c.cta) || ui.more} preview={preview}/>{editorial && <Arrow/>}</PageLink>
      </div><Photo image={c.image} workspace={workspace} hero fullBleed={editorial} /></section>;
    case "services": {
      const items=itemsOf(c).filter(item=>clean(typeof item==="string" ? item : item?.name)).slice(0,more?4:undefined);
      const hasPhotos=items.some(item=>assetUrl(workspace,item?.image));
      return <section {...normal}>
        <div className={editorial?"tenant-section-heading":undefined}>
          <div><Header preview={preview} content={c} editorial={editorial} fallback={ui.services}/></div>
          {editorial && more && <PageLink className="tenant-editorial-link" target={more} onPageChange={onPageChange}>{ui.allServices} <Arrow/></PageLink>}
        </div>
        {items.length>0 && <ul className={editorial && !hasPhotos?"tenant-price-list":"tenant-grid"}>
          {items.map((item,i)=><li key={i}>
            {clean(item.category) && <p className="tenant-eyebrow">{item.category}</p>}
            {editorial && <Photo image={item.image} workspace={workspace}/>}
            <div className={editorial?"tenant-service-caption":undefined}>
              <h3><Text value={typeof item==="string"?item:item.name} preview={preview}/></h3>
              {!editorial && !more && <Photo image={item.image} workspace={workspace}/>}
              {(!more || !editorial) && clean(item.description) && <p><Text value={item.description} preview={preview}/></p>}
              {(!more || !editorial) && clean(item.duration) && <p><Text value={item.duration} preview={preview}/></p>}
              {clean(item.price) && <strong>{industry==="tourism" && "Սկսած "}<Text value={item.price} preview={preview}/>{/^\d[\d ,.]*$/.test(item.price)?" ֏":""}</strong>}
            </div>
          </li>)}
        </ul>}
        {!editorial && more && <PageLink className="tenant-button" target={more} onPageChange={onPageChange}>{ui.allServices} ↗</PageLink>}
      </section>;
    }
    case "about": {
      const teaser=clean(c.text).split(/\n\s*\n/)[0].slice(0,240);
      const team=itemsOf(c,"team").filter(person=>person.verified===true && clean(person.name) && clean(person.role)
        && !hasPlaceholder(person.name) && !hasPlaceholder(person.role));
      const story=more?{...c,text:teaser}:c;
      return <section {...normal}>
        <div className={editorial && assetUrl(workspace,c.image)?"tenant-editorial-split":undefined}>
          {editorial && <Photo image={c.image} workspace={workspace}/>}
          <div>
            <Header preview={preview} content={story} fallback={ui.about} rich editorial={editorial}/>
            {editorial && clean(c.featureTitle) && <div className="tenant-feature-row"><Sparkles size={23} strokeWidth={1.4} aria-hidden="true"/>
              <div><h3><Text value={c.featureTitle} preview={preview}/></h3><p><Text value={c.featureText} preview={preview}/></p></div>
            </div>}
            {more && <PageLink className={editorial?"tenant-editorial-link":"tenant-button"} target={more} onPageChange={onPageChange}>
              {ui.readMore} {editorial?<Arrow/>:"↗"}
            </PageLink>}
          </div>
        </div>
        {!more && <>
          {!editorial && <Photo image={c.image} workspace={workspace}/>}
          {itemsOf(c,"photos").length>0 && <div className="tenant-grid">{itemsOf(c,"photos").map((image,index)=><Photo key={index} image={image} workspace={workspace}/>)}</div>}
          {itemsOf(c,"highlights").filter(item=>clean(item.title)).map((item,index)=>
            <div className="tenant-highlight" key={index}><h3><Text value={item.title} preview={preview}/></h3><p><Text value={item.text} preview={preview}/></p></div>)}
          {!!team.length && <ul className="tenant-grid">{team.map((person,index)=><li key={index}>
            <Photo image={person.image} workspace={workspace}/><h3><Text value={person.name} preview={preview}/></h3>
            <p><Text value={person.role} preview={preview}/></p></li>)}</ul>}
        </>}
      </section>;
    }
    case "gallery": {
      const images=itemsOf(c).filter(image=>assetUrl(workspace,image));
      if (!images.length) return null;
      return <section {...normal}><Header preview={preview} content={c} editorial={editorial} fallback={ui.gallery}/><div className={editorial?"tenant-gallery-grid":"tenant-grid"}>
        {images.map((image,i)=><Photo key={i} image={image} workspace={workspace}/>)}</div></section>;
    }
    case "testimonials": {
      const reviews=itemsOf(c).filter(item=>item?.verified === true && clean(item.name) && clean(item.quote) && /^https?:\/\/[A-Za-z0-9][^\s]*$/.test(clean(item.source)));
      if (!reviews.length) return null;
      return <section {...normal}><Header preview={preview} content={c} editorial={editorial} fallback={ui.reviews}/><div className="tenant-grid">{reviews.map((item,i)=>
        <blockquote key={i}><p><Text value={item.quote} preview={preview}/></p>
          <cite><Text value={item.name} preview={preview}/></cite> · <a href={item.source} rel="nofollow noopener">{ui.source}</a></blockquote>)}</div></section>;
    }
    case "quick_answer":
      return clean(c.text) && (preview || !hasPlaceholder(c.text))?<section {...normal} className="tenant-section tenant-quick-answer">
        <h2>{ui.quick}</h2><p><Text value={c.text} preview={preview}/></p></section>:null;
    case "faq": {
      const questions=itemsOf(c).filter(item=>clean(item?.question) && clean(item?.answer));
      if (!questions.length) return null;
      return <section {...normal}><Header preview={preview} content={c} editorial={editorial} fallback={ui.faq}/>{questions.map((item,i)=>
        <details key={i}><summary><Text value={item.question} preview={preview}/></summary><p><Text value={item.answer} preview={preview}/></p></details>)}</section>;
    }
    case "map":
      return <LocationMap content={c} location={contactLocation || c} preview={preview} editorial={editorial} id={id} locale={locale}/>;
    case "booking":
      return <section {...normal} id={bookingAnchor?"booking":id}><Header preview={preview} content={c} editorial={editorial} fallback={ui.booking}/>
        <BookingForm {...booking} preview={preview}/></section>;
    case "contact":
    case "contacts": {
      const hours=workingHoursText(c.hours);
      return <section {...normal}><Header preview={preview} content={c} editorial={editorial} fallback={ui.contact}/>
        {!showContactPhone && clean(c.address) && <p><Text value={c.address} preview={preview}/></p>}
        {clean(hours) && <p className="tenant-hours"><Text value={hours} preview={preview} preserve/></p>}
        {preview && [c.phone,c.email,c.telegram].filter(hasPlaceholder).map((value,i)=><p key={i}><Text value={value} preview/></p>)}
        <ContactLinks links={contactLinks(c,locale)} preview={preview} tracking={!booking.example} showPhone={showContactPhone}/></section>;
    }
    default:
      return null;
  }
}

function LanguageSwitcher({site,page,className=""}) {
  const entries=Object.entries(languageAlternates(site,page));
  if (entries.length<2) return null;
  const ui=tenantUi(page.locale);
  return <nav className={`tenant-languages ${className}`} aria-label={ui.language}>
    {entries.map(([locale,path])=><a key={locale} href={path} hrefLang={locale} lang={locale}
      aria-current={(page.locale || "hy")===locale?"page":undefined}>{switchLabels[locale]}</a>)}
  </nav>;
}

function tenantLabel(page,ui) {
  return clean(page.seo?.pageHeading) || ui[page.slug || "home"] || page.title;
}

function PageNavigation({site,page,onPageChange,label}) {
  const entries=Object.keys(tenantPageLabels).flatMap(slug=>{
    const target=tenantPage(site,page,slug);
    return target?[{slug,title:tenantLabel(target,tenantUi(page.locale)),target}]:[];
  });
  if (entries.length<2) return null;
  return <nav className="tenant-navigation" aria-label={label}>{entries.map(({slug,title,target})=>
    <PageLink key={slug} target={target} onPageChange={onPageChange} aria-current={(page.slug===slug || (slug==="shop" && page.slug.startsWith("shop/")))?"page":undefined}>{title}</PageLink>)}</nav>;
}

export function TenantSite({ page, site, booking = {}, notice, preview = false, onPageChange }) {
  const ui=tenantUi(page.locale);
  const path=slug=>tenantPath({slug,locale:page.locale});
  const blocks=blocksOf(page);
  const shop=site.industry==="shop";
  const catalogPage=tenantPage(site,page,"shop");
  const home=tenantPage(site,page,"");
  const contacts=tenantPage(site,page,"contact");
  const services=tenantPage(site,page,"services");
  const about=tenantPage(site,page,"about");
  const hero=blocks.find(b=>b.type==="hero" && clean(b.content.title));
  const bookingId=blocks.find(b=>b.type==="booking")?.id;
  const contact=(blocksOf(contacts || page,"contacts")[0] || blocksOf(contacts || page,"contact")[0])?.content;
  const footer=(blocksOf(page,"footer")[0] || blocksOf(home,"footer")[0])?.content;
  const theme=themes.has(site.theme?.key)?site.theme.key:"default";
  const logo=assetUrl(site.workspaceId,{path:site.logoPath});
  const editorial=themes.has(theme);
  const homeHero=blocksOf(home || page,"hero")[0]?.content;
  const bookingContent=blocksOf(contacts || page,"booking")[0]?.content;
  const hours=workingHoursText(contact?.hours);
  const links=contact?contactLinks(contact,page.locale):[];
  const address=clean(contact?.address);
  const contactBooking=blocksOf(contacts,"booking")[0];
  const bookingTarget=contactBooking?"#booking":"";
  const samePreviewContact=preview && contacts && page.slug===contacts.slug;
  function bookingLink(className) {
    if (shop) return <PageLink className={className} target={preview?catalogPage:undefined} href={path("shop/cart")} onPageChange={onPageChange}>{ui.cart} {!preview && <CartCount/>}</PageLink>;
    return <PageLink className={className} target={samePreviewContact?null:contacts}
      href={samePreviewContact?bookingTarget || "#tenant-content":undefined} anchor={samePreviewContact?"":bookingTarget}
      onPageChange={onPageChange}>{ui.book} <Arrow/></PageLink>;
  }
  function render(block,more) {
    return <Block key={block.id} block={block} locale={page.locale} industry={site.industry} showContactPhone={isContact} workspace={site.workspaceId} editorial={editorial} more={more} contactLocation={contact} onPageChange={onPageChange} contactPage={shop && block.type==="hero"?catalogPage:contacts}
      bookingAnchor={!shop && (block.type==="booking"?isContact && block.id===contactBooking?.id:Boolean(contactBooking))}
      booking={block.type==="hero"?bookingId && "#"+bookingId:booking} primary={block===hero} preview={preview}/>;
  }
  const isHome=page.slug==="";
  const teasers=isHome?[blocksOf(services,"services")[0],blocksOf(about,"about")[0]].filter(Boolean):[];
  const isContact=page.slug==="contact";
  const faq=tenantFaq(site,page,preview);
  const answer=blocks.find(block=>block.type==="quick_answer");
  const body=blocks.filter(block=>block.type!=="faq" && block.type!=="quick_answer" &&
    (!isHome || block.type!=="hero") && (!site.example || block.type!=="testimonials"));
  const contactColumns=!shop && isContact && body.some(block=>block.type==="booking") &&
    body.some(block=>["contact","contacts","map"].includes(block.type));
  return <div className="tenant" data-theme={theme} data-editorial={editorial || undefined} data-font={editorial?site.theme?.design?.font:undefined}
    style={editorial?themeStyle(theme,site.theme?.design):undefined} data-page={page.slug || "home"} data-example={site.example || undefined}>
    {site.example && <a className="tenant-example-banner" href={exampleStart(site.industry,true)}>
      Սա օրինակ կայք է · Ստանալ նման կայք անվճար →
    </a>}
    <header className="tenant-brand">
      <PageLink className="tenant-wordmark" target={home} href={tenantPath({locale:page.locale})} onPageChange={onPageChange}>
        {logo ? <><Image src={logo} alt={site.example?"":site.name} width={160} height={60} className="tenant-logo"/>{site.example && <span>{site.name}</span>}</> : <>
          <span>{site.name}</span>{editorial && clean(homeHero?.brandSubtitle) && <small>{homeHero.brandSubtitle}</small>}
        </>}
      </PageLink>
      {editorial && <details className="tenant-mobile-menu">
        <summary aria-label={ui.menu}><Menu size={24} aria-hidden="true"/></summary>
        <div className="tenant-mobile-panel">
          <PageNavigation site={site} page={page} onPageChange={onPageChange} label={ui.menu}/>
          <LanguageSwitcher site={site} page={page}/>
          {contacts && !shop && bookingLink("tenant-button tenant-menu-book")}
          <ContactLinks links={links} preview={preview} tracking={!site.example} iconsOnly/>
        </div>
      </details>}
      <PageNavigation site={site} page={page} onPageChange={onPageChange} label={ui.menu}/>
      {editorial && contacts && bookingLink("tenant-button tenant-header-book")}
      <LanguageSwitcher site={site} page={page} className="tenant-desktop-languages"/>
      <ContactLinks links={links} preview={preview} tracking={!site.example} iconsOnly className="tenant-header-contacts"/>
    </header>
    {editorial && contacts && !preview && !shop && <div className="tenant-mobile-book-bar">{bookingLink("tenant-button tenant-mobile-book")}</div>}
    <main id="tenant-content">
      {!hero && !page.product && <section className="tenant-hero tenant-page-heading">
        <h1>{isHome?site.name:tenantLabel(page,ui)}</h1>
      </section>}
      {notice}
      {isHome && blocks.filter(block=>block.type==="hero").map(block=>render(block))}
      {answer && render(answer)}
      {shop && isHome && <ShopFeatured locale={page.locale} site={site} preview={preview} onPageChange={onPageChange} target={catalogPage}/>}
      {shop && (page.slug==="shop" || page.slug.startsWith("shop/")) && <ShopContent site={site} page={page} locale={page.locale} siteKey={booking.siteKey} example={site.example} exampleUrl={site.example?exampleStart(site.industry,true):undefined} deliveryNote={bookingContent?.text} links={links} preview={preview}/>}
      {teasers.map(block=>render(block,block.type==="services"?services:about))}
      {contactColumns?<div className="tenant-contact-layout">
        <div>{body.filter(block=>block.type==="booking").map(block=>render(block))}</div>
        <div>{body.filter(block=>block.type!=="booking").map(block=>render(block))}</div>
      </div>:body.map(block=>shop && !site.example && block.type==="booking"
        ? <section key={block.id} className="tenant-section shop-section"><Header content={block.content} preview={preview} editorial fallback={ui.fulfilment}/></section>
        : render(block))}
      {faq && render(faq)}
      {isContact && !body.some(block=>block.type==="map") && <LocationMap location={contact} preview={preview} editorial={editorial} locale={page.locale}/>}
      {contacts && (isHome || page.slug==="services") && <section className="tenant-section tenant-booking-band">
        {editorial ? <>
          <Clock3 size={30} strokeWidth={1.4} aria-hidden="true"/>
          {clean(bookingContent?.eyebrow) && <p className="tenant-eyebrow"><Text value={eyebrowText(bookingContent.eyebrow)} preview={preview}/></p>}
          <h2><Text value={clean(bookingContent?.bandTitle) || (shop?ui.order:ui.bookingBand)} preview={preview}/></h2>
          {clean(bookingContent?.bandText) && <p><Text value={bookingContent.bandText} preview={preview}/></p>}
          {shop?<PageLink className="tenant-button" target={catalogPage} onPageChange={onPageChange}>{ui.catalog} <Arrow/></PageLink>:bookingLink("tenant-button")}
          {clean(bookingContent?.location || contact?.address) && <small><Text value={bookingContent?.location || contact.address} preview={preview}/></small>}
        </>:<><h2>{ui.bookingBand}</h2><PageLink className="tenant-button" target={contacts} onPageChange={onPageChange}>{ui.contact} ↗</PageLink></>}
      </section>}
    </main>
    {editorial ? <footer className="tenant-footer tenant-editorial-footer">
      <div className="tenant-footer-columns">
        <div><PageLink className="tenant-wordmark" target={home} onPageChange={onPageChange}>
          {logo?<Image src={logo} alt={site.name} width={160} height={60} className="tenant-logo"/>:site.name}
        </PageLink>{clean(footer?.text) && <p><Text value={footer.text} preview={preview}/></p>}</div>
        <div><h2>{ui.pages}</h2><PageNavigation site={site} page={page} onPageChange={onPageChange} label={ui.menu}/></div>
        {(address || links.length>0) && <div className="tenant-footer-contact"><h2>{ui.contact}</h2>
          {address && <p><Text value={address} preview={preview}/></p>}
          <ContactLinks links={links} preview={preview} tracking={!site.example}/>
        </div>}
        {clean(hours) && <div><h2>{ui.hours}</h2><p className="tenant-hours"><Text value={hours} preview={preview} preserve/></p></div>}
      </div>
      {site.flags?.powered_by === true && <a className="tenant-siteon-badge" href="https://siteon.am">{ui.powered}</a>}
      {!preview && <a className="tenant-privacy-link" href={path("privacy")}>{ui.privacy}</a>}
    </footer>:<footer className="tenant-footer">
      {clean(footer?.text) && <p><Text value={footer.text} preview={preview}/></p>}
      <strong>{site.name}</strong>
      <PageNavigation site={site} page={page} onPageChange={onPageChange} label={ui.menu}/>
      {contact && page.slug!=="contact" && clean(contact.address) && <p><Text value={contact.address} preview={preview}/></p>}
      {contact && page.slug!=="contact" && clean(workingHoursText(contact.hours)) &&
        <p className="tenant-hours"><Text value={workingHoursText(contact.hours)} preview={preview} preserve/></p>}
      <ContactLinks links={links} preview={preview} tracking={!site.example}/>
      {site.flags?.powered_by === true && <a href="https://siteon.am">{ui.powered}</a>}
      {!preview && <a className="tenant-privacy-link" href={path("privacy")}>{ui.privacy}</a>}
    </footer>}
  </div>;
}
