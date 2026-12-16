import Image from "next/image";
import { weekdays,hasPlaceholder } from "../editor/fields";
import { BookingForm, ContactLink } from "./interaction";
import { assetUrl, blocksOf, clean, contactLinks, itemsOf } from "./content";
import "./tenant.css";

const themes = new Set(["beauty","dental","restaurant","auto","education"]);

function Photo({ image, workspace, hero = false }) {
  const src = assetUrl(workspace, image);
  if (!src) return null;
  return <Image src={src} alt={clean(image.alt)} width={hero ? 960 : 640} height={hero ? 640 : 480}
    sizes={hero ? "(max-width: 720px) 100vw, 550px" : "(max-width: 560px) 100vw, (max-width: 900px) 50vw, 360px"}
    preload={hero} className="tenant-photo" />;
}

function Text({value,preview,bold=false}) {
  const text=clean(value);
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

function Block({ block, workspace, booking, primary, preview }) {
  const {type,content:c,id} = block;
  const normal = { id, className:"tenant-section" };
  switch (type) {
    case "hero":
      return <section id={id} className={"tenant-hero"+(assetUrl(workspace,c.image)?" tenant-hero-image":"")}><div><Header preview={preview} content={c} primary={primary} />
        <a className="tenant-button" href={booking ? "#"+booking : "#tenant-content"}><Text value={clean(c.cta) || "Մանրամասներ"} preview={preview}/></a>
      </div><Photo image={c.image} workspace={workspace} hero /></section>;
    case "services": {
      const items=itemsOf(c).filter(item=>clean(typeof item==="string" ? item : item?.name));
      return <section {...normal}><Header preview={preview} content={c} fallback="Ծառայություններ"/>{items.length > 0 &&
        <ul className="tenant-grid">{items.map((item,i)=><li key={i}><h3><Text value={typeof item==="string"?item:item.name} preview={preview}/></h3>
          {clean(item.description) && <p><Text value={item.description} preview={preview}/></p>}
          {clean(item.duration) && <p><Text value={item.duration} preview={preview}/></p>}
          {clean(item.price) && <strong><Text value={item.price} preview={preview}/>{/^\d[\d ,.]*$/.test(item.price)?" ֏":""}</strong>}</li>)}</ul>}</section>;
    }
    case "about":
      return <section {...normal}><Header preview={preview} content={c} fallback="Մեր մասին" rich /><Photo image={c.image} workspace={workspace}/></section>;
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
      const address=clean(c.address);
      if (!address) return null;
      const url="https://maps.google.com/maps?q="+encodeURIComponent(address)+"&output=embed";
      return <section {...normal}><Header preview={preview} content={c} fallback="Ինչպես գտնել մեզ"/><p><Text value={address} preview={preview}/></p>
        {!preview && <iframe title="Հասցեն Google Maps-ում" src={url} loading="lazy" referrerPolicy="strict-origin-when-cross-origin"/>}</section>;
    }
    case "booking":
      return <section {...normal}><Header preview={preview} content={c} fallback="Ամրագրում"/>
        <BookingForm {...booking} preview={preview}/></section>;
    case "contact":
    case "contacts":
      return <section {...normal}><Header preview={preview} content={c} fallback="Կապ"/>
        {clean(c.address) && <p><Text value={c.address} preview={preview}/></p>}
        {clean(c.hours) && <p><Text value={c.hours} preview={preview}/></p>}
        {Array.isArray(c.hours) && c.hours.some(row=>row.from && row.to) && <dl className="tenant-hours">
          {Object.entries(weekdays).map(([day,label])=>{
            const row=c.hours.find(item=>item.day===day && item.from && item.to);
            return row?<div key={day}><dt>{label}</dt><dd>{row.from}–{row.to}</dd></div>:null;
          })}
        </dl>}
        {preview && [c.phone,c.email,c.telegram].filter(hasPlaceholder).map((value,i)=><p key={i}><Text value={value} preview/></p>)}
        <div className="tenant-links">{contactLinks(c).map(link=>
          <ContactLink key={link.href} link={link} preview={preview}/>)}</div></section>;
    default:
      return null;
  }
}

export function TenantSite({ page, site, booking = {}, preview = false }) {
  const blocks = blocksOf(page);
  const hero = blocks.find(b=>b.type==="hero" && clean(b.content.title));
  const bookingId = blocks.find(b=>b.type==="booking")?.id;
  const footer = blocks.find(b=>b.type==="footer")?.content;
  const theme = themes.has(site.theme?.key) ? site.theme.key : "default";
  return <div className="tenant" data-theme={theme}>
    <header className="tenant-brand"><a href={preview?"#tenant-content":"/"}>{site.name}</a></header>
    <main id="tenant-content">
      {!hero && <div className="tenant-section"><h1>{page.title || site.name}</h1></div>}
      {blocks.map(block=><Block key={block.id} block={block} workspace={site.workspaceId}
        booking={block.type==="hero"?bookingId:booking} primary={block===hero} preview={preview}/>)}
    </main>
    <footer className="tenant-footer">{clean(footer?.text) && <p><Text value={footer.text} preview={preview}/></p>}
      <strong>{site.name}</strong>
      {site.flags?.powered_by === true && <a href="https://siteon.am">Պատրաստված է siteon.am-ում</a>}
    </footer>
  </div>;
}
