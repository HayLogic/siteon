import Image from "next/image";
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

function Header({ content, fallback, primary = false }) {
  const title = clean(content.title) || fallback;
  const Heading = primary ? "h1" : "h2";
  return <>{title && <Heading>{title}</Heading>}{clean(content.text) && <p>{content.text}</p>}</>;
}

function Block({ block, workspace, booking, primary, contactHref }) {
  const {type,content:c,id} = block;
  const normal = { id, className:"tenant-section" };
  switch (type) {
    case "hero":
      return <section id={id} className="tenant-hero"><div><Header content={c} primary={primary} />
        <a className="tenant-button" href={booking ? "#"+booking : "#tenant-content"}>{clean(c.cta) || "Մանրամասներ"}</a>
      </div><Photo image={c.image} workspace={workspace} hero /></section>;
    case "services": {
      const items=itemsOf(c).filter(item=>clean(typeof item==="string" ? item : item?.name));
      return <section {...normal}><Header content={c} fallback="Ծառայություններ"/>{items.length > 0 &&
        <ul className="tenant-grid">{items.map((item,i)=><li key={i}><h3>{typeof item==="string"?item:item.name}</h3>
          {clean(item.description) && <p>{item.description}</p>}{clean(item.price) && <strong>{item.price}</strong>}</li>)}</ul>}</section>;
    }
    case "about":
      return <section {...normal}><Header content={c} fallback="Մեր մասին" /><Photo image={c.image} workspace={workspace}/></section>;
    case "gallery": {
      const images=itemsOf(c).filter(image=>assetUrl(workspace,image));
      if (!images.length) return null;
      return <section {...normal}><Header content={c} fallback="Լուսանկարներ"/><div className="tenant-grid">
        {images.map((image,i)=><Photo key={i} image={image} workspace={workspace}/>)}</div></section>;
    }
    case "testimonials": {
      const reviews=itemsOf(c).filter(item=>item?.verified === true && clean(item.name) && clean(item.quote));
      if (!reviews.length) return null;
      return <section {...normal}><Header content={c} fallback="Կարծիքներ"/><div className="tenant-grid">{reviews.map((item,i)=>
        <blockquote key={i}><p>{item.quote}</p><cite>{item.name}</cite></blockquote>)}</div></section>;
    }
    case "faq": {
      const questions=itemsOf(c).filter(item=>clean(item?.question) && clean(item?.answer));
      if (!questions.length) return null;
      return <section {...normal}><Header content={c} fallback="Հարցեր և պատասխաններ"/>{questions.map((item,i)=>
        <details key={i}><summary>{item.question}</summary><p>{item.answer}</p></details>)}</section>;
    }
    case "map": {
      const address=clean(c.address);
      if (!address) return null;
      const url="https://maps.google.com/maps?q="+encodeURIComponent(address)+"&output=embed";
      return <section {...normal}><Header content={c} fallback="Ինչպես գտնել մեզ"/><p>{address}</p>
        <iframe title="Հասցեն Google Maps-ում" src={url} loading="lazy" referrerPolicy="strict-origin-when-cross-origin"/></section>;
    }
    case "booking":
      return <section {...normal}><Header content={c} fallback="Ամրագրում"/>
        <form className="tenant-form" action={booking.action}>
          {booking.fields}
          <label>Անուն<input name="name" autoComplete="name" maxLength={120} required /></label>
          <label>Հեռախոս<input name="phone" type="tel" autoComplete="tel" maxLength={30} required /></label>
          <label>Հաղորդագրություն<textarea name="message" maxLength={1000} rows={3}/></label>
          <button className="tenant-button" disabled={!booking.action}>Ուղարկել հայտը</button>
        </form></section>;
    case "contact":
    case "contacts":
      return <section {...normal}><Header content={c} fallback="Կապ"/>
        {clean(c.address) && <p>{c.address}</p>}{clean(c.hours) && <p>{c.hours}</p>}
        <div className="tenant-links">{contactLinks(c).map(link=>
          <a key={link.href} href={contactHref?.(link) || link.href}>{link.label}</a>)}</div></section>;
    default:
      return null;
  }
}

export function TenantSite({ page, site, booking = {}, contactHref }) {
  const blocks = blocksOf(page);
  const hero = blocks.find(b=>b.type==="hero" && clean(b.content.title));
  const bookingId = blocks.find(b=>b.type==="booking")?.id;
  const footer = blocks.find(b=>b.type==="footer")?.content;
  const theme = themes.has(site.theme?.key) ? site.theme.key : "default";
  return <div className="tenant" data-theme={theme}>
    <header className="tenant-brand"><a href="/">{site.name}</a></header>
    <main id="tenant-content">
      {!hero && <div className="tenant-section"><h1>{page.title || site.name}</h1></div>}
      {blocks.map(block=><Block key={block.id} block={block} workspace={site.workspaceId}
        booking={block.type==="hero"?bookingId:booking} primary={block===hero} contactHref={contactHref}/>)}
    </main>
    <footer className="tenant-footer">{clean(footer?.text) && <p>{footer.text}</p>}
      <strong>{site.name}</strong>
      {site.flags?.powered_by === true && <a href="https://siteon.am">Պատրաստված է siteon.am-ում</a>}
    </footer>
  </div>;
}
