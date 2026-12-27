import { tenantUi } from "../tenant/languages";
import { tenantPath } from "../tenant/pages";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { ContactLinks } from "../tenant/interaction";
import { assetUrl, clean } from "../tenant/content";
import { availability,categoryPath,price,productPath } from "./model";
import { AddProduct, CatalogFilter, ProductGallery, ShopCart, ShopConfirmation } from "./storefront";

function Photo({workspace,photo,label,eager=false}) {
  const src=assetUrl(workspace,photo);
  return src?<Image src={src} alt={photo.alt || label} width={720} height={560}
    sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 400px" loading={eager?"eager":"lazy"}/>:null;
}

function ProductPrice({product,discount=false}) {
  const previous=Number(product.oldPrice);
  const reduction=previous>product.price?Math.round(100*(1-product.price/previous)):0;
  return <p className="shop-price"><strong>{price(product.price)}</strong>
    {product.oldPrice!=null && product.oldPrice!=="" && <del>{price(product.oldPrice)}</del>}{discount && reduction>0 && <span className="shop-discount">−{reduction}%</span>}</p>;
}

function Cards({products,workspace,prioritize=false,heading:Heading="h3",locale}) {
  const ui=tenantUi(locale);
  return <div className="shop-grid">{products.map((product,index)=><article className="shop-card"
    key={product.slug} data-shop-product={product.name+" "+product.short}>
    <a href={tenantPath({slug:productPath(product.slug),locale})}>
      <Photo workspace={workspace} photo={product.photos[0]} label={product.name} eager={prioritize && index===0}/>
      <Heading>{product.name}</Heading>
    </a>
    <ProductPrice product={product}/><p>{ui[product.status]}</p>
    {product.short && <p>{product.short}</p>}
  </article>)}</div>;
}

function Categories({categories,active,locale}) {
  const ui=tenantUi(locale);
  if (!categories.length) return null;
  return <nav className="shop-links" aria-label={ui.shop}>
    <a href={tenantPath({slug:"shop",locale})} aria-current={!active?"page":undefined}>{ui.all}</a>
    {categories.map(category=><a key={category.slug} href={tenantPath({slug:categoryPath(category.slug),locale})}
      aria-current={active===category.slug?"page":undefined}>{category.name}</a>)}
  </nav>;
}

export function ShopFeatured({site,preview,onPageChange,target,locale}) {
  const ui=tenantUi(locale);
  const products=site.shop?.products.filter(product=>product.featured).slice(0,4) || [];
  return <section className="tenant-section shop-section">
    <p className="tenant-eyebrow">{ui.shop}</p>
    <h2>{ui.featured}</h2>
    <Categories locale={locale} categories={site.shop?.categories || []}/>
    {products.length>0 && <Cards locale={locale} products={products} workspace={site.workspaceId}/>}
    {preview?<button type="button" className="tenant-button" onClick={()=>target?.id && onPageChange?.(target.id)}>{ui.catalog} <ArrowUpRight size={18} aria-hidden="true"/></button>:<a className="tenant-button" href={tenantPath({slug:"shop",locale})}>{ui.catalog} <ArrowUpRight size={18} aria-hidden="true"/></a>}
  </section>;
}

export function ShopContent({site,page,siteKey,deliveryNote,links,preview,locale,example,exampleUrl}) {
  const ui=tenantUi(locale);
  if (!site.shop) return null;
  if (page.slug==="shop/cart") return <section className="tenant-section shop-section"><ShopCart locale={locale} example={example} exampleUrl={exampleUrl} siteKey={siteKey} catalog={site.shop.products.map(({slug,name,price,status,sizes,colors,translatedSizes,translatedColors})=>({slug,name,price,status,sizes,colors,translatedSizes,translatedColors}))}/></section>;
  if (page.slug==="shop/confirmation") return <section className="tenant-section shop-section"><ShopConfirmation locale={locale}/></section>;
  if (page.product) {
    const product=page.product;
    const category=site.shop.categories.find(item=>item.slug===product.category);
    const related=category?site.shop.products.filter(item=>item.slug!==product.slug && item.category===category.slug).slice(0,4):[];
    const photos=product.photos.filter(photo=>assetUrl(site.workspaceId,photo));
    return <>
      <section className="tenant-section shop-section shop-detail" aria-labelledby="shop-product-title">
        <ProductGallery locale={locale} photos={photos.map((photo,index)=>({path:photo.path,
          slide:<Photo workspace={site.workspaceId} photo={photo} label={product.name} eager={!index}/>,
          thumbnail:<Image src={assetUrl(site.workspaceId,photo)} alt="" width={80} height={64} sizes="72px"/>,
        }))}/>
        <div className="shop-product-info">
          <nav className="shop-crumbs" aria-label={ui.shop}><a href={tenantPath({slug:"shop",locale})}>{ui.shop}</a>
            {category && <> <span aria-hidden="true">/</span> <a href={tenantPath({slug:categoryPath(category.slug),locale})}>{category.name}</a></>}
          </nav>
          <h1 id="shop-product-title">{product.name}</h1>
          <ProductPrice product={product} discount/>
          <span className="shop-availability" data-status={product.status}>{ui[product.status]}</span>
          {product.short && <p>{product.short}</p>}
          {product.status!=="soldout" && <AddProduct locale={locale} product={product}/>}
          {clean(deliveryNote) && <p className="shop-delivery-note">{deliveryNote}</p>}
          <ContactLinks links={links} preview={preview} tracking={!example} iconsOnly/>
          {product.description && <div className="shop-full-description"><h2>{ui.description}</h2><p className="shop-description">{product.description}</p></div>}
        </div>
      </section>
      {related.length>0 && <section className="tenant-section shop-section shop-related">
        <h2>{ui.related}</h2><Cards locale={locale} products={related} workspace={site.workspaceId}/>
      </section>}
    </>;
  }
  const products=page.category?site.shop.products.filter(product=>product.category===page.category.slug):site.shop.products;
  return <section className="tenant-section shop-section">
    <Categories locale={locale} categories={site.shop.categories} active={page.category?.slug}/>
    {products.length?<CatalogFilter locale={locale}><Cards locale={locale} products={products} workspace={site.workspaceId} heading="h2" prioritize/></CatalogFilter>:<p>{ui.emptyShop}</p>}
  </section>;
}
