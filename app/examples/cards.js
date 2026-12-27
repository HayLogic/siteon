import Image from "next/image";

export function ExampleCard({example,detail=false}) {
  const {name,description,image,live,start}=example;
  return <article className="card example live-example-card">
    <Image src={image} width={1200} height={750} alt={name+" · կայքի օրինակ"}
      sizes={detail?"(max-width: 720px) 100vw, 780px":"(max-width: 640px) 100vw, 400px"}/>
    {!detail && <h3>{name}</h3>}
    <p>{description}</p>
    <div className="example-actions">
      <a className="button secondary" href={live} target="_blank" rel="noopener noreferrer">Դիտել կայքը ↗</a>
      <a className="button primary" href={start}>Ստանալ նման կայք</a>
    </div>
  </article>;
}
