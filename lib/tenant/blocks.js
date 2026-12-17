import Image from "next/image";
import { hasPlaceholder } from "../editor/fields";
import { BookingForm, ContactLink } from "./interaction";
import { assetUrl, blocksOf, clean, contactLinks, itemsOf } from "./content";
import { workingHoursText } from "./hours";
import { tenantPage,tenantPageLabels,tenantPath } from "./pages";
import "./tenant.css";

const themes = new Set(["beauty","dental","restaurant","auto","education"]);

function Photo({ image, workspace, hero = false }) {
  const src = assetUrl(workspace, image);
  if (!src) return null;
  return <Image src={src} alt={clean(image.alt)} width={hero ? 960 : 640} height={hero ? 640 : 480}
    sizes={hero ? "(max-width: 720px) 100vw, 550px" : "(max-width: 560px) 100vw, (max-width: 900px) 50vw, 360px"}
    preload={hero} className="tenant-photo" />;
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

function Header({ content, fallback, primary = false, preview = false, rich = false }) {
  const title = clean(content.title) || fallback;
  const Heading = primary ? "h1" : "h2";
  return <>{title && <Heading><Text value={title} preview={preview}/></Heading>}
    {clean(content.text) && (rich ? content.text.trim().split(/\n\s*\n/).map((paragraph,i)=>
      <p key={i} className="tenant-rich"><Text value={paragraph} preview={preview} bold/></p>) :
      <p><Text value={content.text} preview={preview}/></p>)}</>;
}

function PageLink({target,onPageChange,children,...props}) {
  if (onPageChange && target?.id) return <button type="button" {...props} onClick={()=>onPageChange(target.id)}>{children}</button>;
  return <a {...props} href={target?tenantPath(target):props.href || "#tenant-content"}>{children}</a>;
}

function Block({ block, workspace, booking, primary, preview, more, contactAddress, onPageChange, contactPage }) {
  const {type,content:c,id} = block;
  const normal = { id, className:`tenant-section tenant-block-${type}` };
  switch (type) {
    case "hero":
      return <section id={id} className={"tenant-hero"+(assetUrl(workspace,c.image)?" tenant-hero-image":"")}><div><Header preview={preview} content={c} primary={primary} />
        <PageLink className="tenant-button" target={contactPage} href={booking || "#tenant-content"} onPageChange={onPageChange}><Text value={clean(c.cta) || "Մանրամասներ"} preview={preview}/></PageLink>
      </div><Photo image={c.image} workspace={workspace} hero /></section>;
    case "services": {
      const items=itemsOf(c).filter(item=>clean(typeof item==="string" ? item : item?.name)).slice(0,more?4:undefined);
      return <section {...normal}><Header preview={preview} content={c} fallback="Ծառայություններ"/>{items.length > 0 &&
        <ul className="tenant-grid">{items.map((item,i)=><li key={i}><h3><Text value={typeof item==="string"?item:item.name} preview={preview}/></h3>
          {!more && <Photo image={item.image} workspace={workspace}/>}
          {clean(item.description) && <p><Text value={item.description} preview={preview}/></p>}
          {clean(item.duration) && <p><Text value={item.duration} preview={preview}/></p>}
          {clean(item.price) && <strong><Text value={item.price} preview={preview}/>{/^\d[\d ,.]*$/.test(item.price)?" ֏":""}</strong>}</li>)}</ul>}{more && <PageLink className="tenant-button" target={more} onPageChange={onPageChange}>Բոլոր ծառայությունները ↗</PageLink>}</section>;
    }
    case "about": {
      const teaser=clean(c.text).split(/\n\s*\n/)[0].slice(0,240);
      const team=itemsOf(c,"team").filter(person=>person.verified===true && clean(person.name) && clean(person.role)
        && !hasPlaceholder(person.name) && !hasPlaceholder(person.role));
      return <section {...normal}><Header preview={preview} content={more?{...c,text:teaser}:c} fallback="Մեր մասին" rich/>
        {more?<PageLink className="tenant-button" target={more} onPageChange={onPageChange}>Իմանալ ավելին ↗</PageLink>:<>
          <Photo image={c.image} workspace={workspace}/>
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
      return <section {...normal}><Header preview={preview} content={c} fallback="Լուսանկարներ"/><div className="tenant-grid">
        {images.map((image,i)=><Photo key={i} image={image} workspace={workspace}/>)}</div></section>;
    }
    case "testimonials": {
      const reviews=itemsOf(c).filter(item=>item?.verified === true && clean(item.name) && clean(item.quote) && /^https?:\/\/[A-Za-z0-9][^\s]*$/.test(clean(item.source)));
      if (!reviews.length) return null;
      return <section {...normal}><Header preview={preview} content={c} fallback="Կարծիքներ"/><div className="tenant-grid">{reviews.map((item,i)=>
        <blockquote key={i}><p><Text value={item.quote} preview={preview}/></p>
          <cite><Text value={item.name} preview={preview}/></cite> · <a href={item.source} rel="nofollow noopener">Աղբյուր</a></blockquote>)}</div></section>;
    }
    case "faq": {
      const questions=itemsOf(c).filter(item=>clean(item?.question) && clean(item?.answer));
      if (!questions.length) return null;
      return <section {...normal}><Header preview={preview} content={c} fallback="Հարցեր և պատասխաններ"/>{questions.map((item,i)=>
        <details key={i}><summary><Text value={item.question} preview={preview}/></summary><p><Text value={item.answer} preview={preview}/></p></details>)}</section>;
    }
    case "map": {
      const address=clean(contactAddress) || clean(c.address);
      if (!address) return null;
      const url="https://maps.google.com/maps?q="+encodeURIComponent(address)+"&output=embed";
      return <section {...normal}><Header preview={preview} content={c} fallback="Ինչպես գտնել մեզ"/><p><Text value={address} preview={preview}/></p>
        {preview ? <div className="tenant-map-preview">Google Maps</div> :
          <iframe title="Հասցեն Google Maps-ում" src={url} loading="lazy" referrerPolicy="strict-origin-when-cross-origin"/>}</section>;
    }
    case "booking":
      return <section {...normal}><Header preview={preview} content={c} fallback="Ամրագրում"/>
        <BookingForm {...booking} preview={preview}/></section>;
    case "contact":
    case "contacts": {
      const hours=workingHoursText(c.hours);
      return <section {...normal}><Header preview={preview} content={c} fallback="Կապ"/>
        {clean(c.address) && <p><Text value={c.address} preview={preview}/></p>}
        {clean(hours) && <p className="tenant-hours"><Text value={hours} preview={preview} preserve/></p>}
        {preview && [c.phone,c.email,c.telegram].filter(hasPlaceholder).map((value,i)=><p key={i}><Text value={value} preview/></p>)}
        <div className="tenant-links">{contactLinks(c).map(link=>
          <ContactLink key={link.href} link={link} preview={preview}/>)}</div></section>;
    }
    default:
      return null;
  }
}

function PageNavigation({site,page,onPageChange,label}) {
  const entries=Object.entries(tenantPageLabels).flatMap(([slug,title])=>{
    const target=tenantPage(site,page,slug);
    return target?[{slug,title,target}]:[];
  });
  if (entries.length<2) return null;
  return <nav className="tenant-navigation" aria-label={label}>{entries.map(({slug,title,target})=>
    <PageLink key={slug} target={target} onPageChange={onPageChange} aria-current={page.slug===slug?"page":undefined}>{title}</PageLink>)}</nav>;
}

export function TenantSite({ page, site, booking = {}, preview = false, onPageChange }) {
  const blocks=blocksOf(page);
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
  function render(block,more) {
    return <Block key={block.id} block={block} workspace={site.workspaceId} more={more} contactAddress={contact?.address} onPageChange={onPageChange} contactPage={contacts}
      booking={block.type==="hero"?bookingId && "#"+bookingId:booking} primary={block===hero} preview={preview}/>;
  }
  const isHome=page.slug==="";
  const teasers=isHome?[blocksOf(services,"services")[0],blocksOf(about,"about")[0]].filter(Boolean):[];
  const isContact=page.slug==="contact";
  const body=blocks.filter(block=>!isHome || block.type!=="hero");
  const contactColumns=isContact && body.some(block=>block.type==="booking") &&
    body.some(block=>["contact","contacts","map"].includes(block.type));
  return <div className="tenant" data-theme={theme} data-page={page.slug || "home"}>
    <header className="tenant-brand">
      <PageLink target={home} href={tenantPath({locale:page.locale})} onPageChange={onPageChange}>{logo ? <Image src={logo} alt={site.name} width={160} height={60} className="tenant-logo"/> : site.name}</PageLink>
      <PageNavigation site={site} page={page} onPageChange={onPageChange} label="Հիմնական ընտրացանկ"/>
    </header>
    <main id="tenant-content">
      {!hero && <section className="tenant-hero tenant-page-heading">
        <h1>{isHome?site.name:tenantPageLabels[page.slug] || page.title}</h1>
      </section>}
      {isHome && blocks.filter(block=>block.type==="hero").map(block=>render(block))}
      {teasers.map(block=>render(block,block.type==="services"?services:about))}
      {contactColumns?<div className="tenant-contact-layout">
        <div>{body.filter(block=>block.type==="booking").map(block=>render(block))}</div>
        <div>{body.filter(block=>block.type!=="booking").map(block=>render(block))}</div>
      </div>:body.map(block=>render(block))}
      {contacts && (isHome || page.slug==="services") && <section className="tenant-section tenant-booking-band">
        <h2>Ամրագրեք կամ կապվեք մեզ հետ</h2><PageLink className="tenant-button" target={contacts} onPageChange={onPageChange}>Կապ մեզ հետ ↗</PageLink>
      </section>}
    </main>
    <footer className="tenant-footer">
      {clean(footer?.text) && <p><Text value={footer.text} preview={preview}/></p>}
      <strong>{site.name}</strong>
      <PageNavigation site={site} page={page} onPageChange={onPageChange} label="Ստորին ընտրացանկ"/>
      {contact && page.slug!=="contact" && clean(contact.address) && <p><Text value={contact.address} preview={preview}/></p>}
      {contact && page.slug!=="contact" && clean(workingHoursText(contact.hours)) &&
        <p className="tenant-hours"><Text value={workingHoursText(contact.hours)} preview={preview} preserve/></p>}
      {contact && page.slug!=="contact" && <div className="tenant-links">{contactLinks(contact).map(link=>
        <ContactLink key={link.href} link={link} preview={preview}/>)}</div>}
      {site.flags?.powered_by === true && <a href="https://siteon.am">Պատրաստված է siteon.am-ում</a>}
    </footer>
  </div>;
}
