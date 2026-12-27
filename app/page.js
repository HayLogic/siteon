import {
  ArrowDown, ArrowRight, ArrowUpRight, Bell, Check, ChevronDown, CircleHelp,
  ChartColumn, Clock3, GraduationCap, MapPin, Menu,
  MessageCircle, PanelsTopLeft, Search, Send, ShieldCheck, Sparkles, Users, Utensils, Wrench,
} from "lucide-react";
import { readExamples } from "./examples/catalog";
import c from "./copy.json";
import { faqSchema,homeDescription,homepageSchema,marketingMetadata,MarketingSchema } from "./marketing-seo";

export const revalidate=60;

export const metadata=marketingMetadata("/","siteon.am — Վեբկայքեր փոքր բիզնեսի համար",homeDescription);

const features = [MapPin, Sparkles, Send, Users, PanelsTopLeft, ChartColumn];
const exampleIcons={beauty:Sparkles,dental:CircleHelp,restaurant:Utensils,auto:Wrench,education:GraduationCap};
const links = [
  ["#features", c.headings[2]],
  ["#pricing", "Արժեքը"],
  ["#examples", "Օրինակներ"],
  ["#faq", "Հարցեր"],
];

function Brand() {
  return <a className="brand" href="/" aria-label="siteon.am"><span className="brand-mark"><i/><i/><i/><i/></span>siteon<span>.am</span></a>;
}

function Start({ children = c.hero["Primary button"] }) {
  return <a className="button primary" href="/start">{children}<ArrowRight size={17}/></a>;
}

function Dashboard() {
  return <div className="dashboard" aria-hidden="true">
    <div className="window-bar"><div><i/><i/><i/></div><span><ShieldCheck size={11}/> studio.siteon.am</span><div/></div>
    <div className="mini-nav"><strong>FORMA<span>.</span></strong><div><span>Ծառայություններ</span><span>Մեր մասին</span><span>Կապ</span></div><b>Ամրագրել</b></div>
    <div className="mini-hero mini-hero-preview">
      <picture>
        <source media="(max-width: 580px)" srcSet="/studio-small.webp"/>
        <img src="/studio.webp" alt="" width="960" height="540" fetchPriority="high"/>
      </picture>
      <div><small>BEAUTY STUDIO · YEREVAN</small><strong>Գեղեցկության<br/>ձեր տարածքը</strong><span>Ամրագրել այց <ArrowUpRight size={10}/></span></div>
    </div>
    <div className="mini-services"><strong>Ծառայություններ</strong><div>{["Վարսահարդարում", "Մատնահարդարում", "Դիմահարդարում"].map((x,i)=><div key={x}><i/><span>{x}</span><b>{["5,000","4,000","8,000"][i]} ֏</b></div>)}</div></div>
  </div>;
}

function Testimonials({ reviews = [] }) {
  if (!reviews.length) return null;
  return <section className="section wrap"><h2>{c.headings[8]}</h2><div className="grid three">
    {reviews.map(({ name, business, url, quote }) => <article className="card" key={url}><h3>{name}</h3><p>{business}</p><a href={url}>{url}</a><blockquote>{quote}</blockquote></article>)}
  </div></section>;
}

export default async function Home() {
  const examples=await readExamples();
  const {hero,offer}=c;
  return <>
    <MarketingSchema graph={[...homepageSchema,faqSchema]}/>
    <header className="header"><div className="wrap header-inner"><Brand/><nav aria-label="Հիմնական ընտրացանկ">{links.map(([href,label])=><a href={href} key={href}>{label}</a>)}</nav><div className="header-actions"><Start/><details className="mobile-nav"><summary aria-label="Ընտրացանկ"><Menu size={24}/></summary><nav>{links.map(([href,label])=><a href={href} key={href}>{label}</a>)}</nav></details></div></div></header>
    <main className="marketing-home">
      <section className="hero"><div className="wrap hero-inner">
        <div className="hero-copy"><div className="badge"><Sparkles size={15}/>{hero.Badge}</div>
          <h1>Ունե՞ք բիզնես, բայց <em>չունե՞ք կայք։</em></h1>
          <p className="lead">{hero.Subtitle}</p><div className="price"><span>{hero["Price tag"]}</span></div>
          <div className="hero-buttons"><Start/><a className="button secondary" href="#examples">{hero["Secondary button"]}<ArrowDown size={17}/></a></div>
          <p className="microcopy">{hero["Small text under buttons"]}</p>
        </div>
        <div className="hero-visual"><div className="orbit"/><Dashboard/>
          <div className="float maps"><div className="float-icon green"><MapPin size={20}/></div><strong>Google Maps</strong><Check size={15}/></div>
          <div className="float notification"><div className="float-icon violet"><Bell size={19}/></div><strong>Նոր հայտ՝ Անի, 10:24</strong></div>
        </div>
      </div></section>
      <section className="section wrap problem" id="problem"><h2>{c.headings[1]}</h2>
        <div className="grid two">{c.problemCards.map(([title,body],i)=>{const Icon=[Search,MapPin][i];return <article className="card" key={title}><span className={`icon icon-${i}`}><Icon size={22}/></span><h3>{title}</h3><p>{body}</p></article>})}</div>
        <p className="section-note">{c.problem["Bottom line"]}</p>
      </section>
      <section className="section tinted" id="features"><div className="wrap"><h2>{c.headings[2]}</h2><div className="grid three feature-grid">{c.features.map(([title,body],i)=>{const Icon=features[i];return <article className="card" key={title}><span className={`icon icon-${i%3}`}><Icon size={22}/></span><h3>{title}</h3><p>{body}</p></article>})}</div></div></section>
      <section className="section wrap steps" id="steps"><h2>{c.headings[3]}</h2><ol className="grid four">{c.steps.map(([title,body],i)=><li key={title}><span className="step-number">{i+1}</span><h3>{title}</h3><p>{body}</p></li>)}</ol><Start/></section>
      <section className="section tinted" id="pricing"><div className="wrap">
        <article className="card offer-card">
          <h2>{offer.title}</h2><p>{offer.setup}</p><p className="offer-price">{offer.price}</p><p>{offer.paymentTiming}</p><p>{offer.languageAddon}</p><p>{offer.subline}</p>
          <ul className="checked">{offer.includes.map(item=><li key={item}><Check size={16}/>{item}</li>)}</ul>
          <Start>{offer.button}</Start>
        </article>
      </div></section>
      <section className="section wrap crm" id="crm"><div><h2>{c.headings[5]}</h2><p>{c.crm.Text}</p><ul className="checked">{c.crmBullets.map(b=><li key={b}><Check size={17}/>{b}</li>)}</ul><a className="text-link" href="#crm-board">{c.crm.Button}</a></div>
        <div className="crm-board" id="crm-board"><div className="board-title"><MessageCircle size={20}/>CRM</div><div className="board-columns">{["Նոր","Կապվել ենք","Գրանցված"].map((stage,i)=><div key={stage}><b><i/>{stage}</b>{[["Անի","Մարի"],["Արամ"],["Լիլիթ"]][i].map(name=><span key={name}><strong>{name}</strong><small><Clock3 size={12}/>10:24</small></span>)}</div>)}</div></div>
      </section>
      <section className="section tinted" id="examples"><div className="wrap"><h2>{c.headings[6]}</h2><p className="section-note intro">{c.examplesCopy.Subtitle}</p>
        <div className="grid three">{examples.map(({industry,name,description,href},i)=>{const Icon=exampleIcons[industry] || PanelsTopLeft;return <article className="card example" key={industry}><div className={`example-art example-${i}`}><Icon size={37}/></div><h3>{name}</h3><p>{description}</p><a className="text-link" href={href}>{c.examplesCopy["Card button"]}<ArrowUpRight size={15}/></a></article>})}</div><a className="text-link" href="/examples">{c.examplesCopy["Section button"]}</a></div>
      </section>
      <section className="section wrap" id="comparison"><h2>{c.headings[7]}</h2><div className="table-scroll" tabIndex={0} aria-label={c.headings[7]}><table><thead><tr><td/>{c.columns.map(col=><th scope="col" key={col}>{col}</th>)}</tr></thead><tbody>{c.table.map(([label,...values])=><tr key={label}><th scope="row">{label}</th>{values.map((v,i)=><td key={i}>{v}</td>)}</tr>)}</tbody></table></div><p className="section-note">{c.comparison["Note under table"]}</p></section>
      <Testimonials/>
      <section className="section tinted" id="faq"><div className="wrap narrow"><h2>{c.headings[9]}</h2><div className="faqs">{c.faq.map(([q,a])=><details key={q}><summary>{q}<ChevronDown size={19}/></summary><p>{a}</p></details>)}</div><a className="text-link" href="/faq">{c.faqCopy.Link}</a></div></section>
      <section className="section wrap"><div className="final-cta"><h2>{c.cta.H2}</h2><p>{c.cta.Subtitle}</p><div className="hero-buttons"><Start/>{process.env.NEXT_PUBLIC_WHATSAPP_URL
        ? <a className="button secondary" href={process.env.NEXT_PUBLIC_WHATSAPP_URL}><MessageCircle size={17}/>{c.cta["Secondary button"]}</a>
        : <a className="button secondary" href="/start?contact=whatsapp"><MessageCircle size={17}/>{c.cta["Secondary button"]}</a>}</div></div></section>
    </main>
    <footer className="wrap footer"><Brand/><nav aria-label="Ստորին ընտրացանկ">{[...links,["/terms","Պայմանագիր"],["/privacy","Գաղտնիություն"],["/contact","Կապ"]].map(([href,label])=><a href={href} key={href}>{label}</a>)}</nav><span>© {new Date().getFullYear()} siteon.am</span></footer>
    <div className="mobile-start"><div className="mobile-start-bar"><Start/></div></div>
  </>;
}
