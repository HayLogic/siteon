export default function SiteOnLogo({href,compact=false,tone="light",className=""}) {
  const mark=<span className="siteon-logo-frame" data-tone={tone} data-compact={compact || undefined}>
    {["full","compact"].map(variant=>{
      const suffix=variant==="compact"?"-no-domain":"";
      return <picture className={"siteon-logo-"+variant} key={variant}>
        {tone==="auto" && <source media="(prefers-color-scheme: dark)" srcSet={"/brand/siteon-logo-dark"+suffix+".svg"}/>}
        <img src={"/brand/siteon-logo-"+(tone==="dark"?"dark":"light")+suffix+".svg"} alt="siteon.am"
          width={variant==="full"?164:133} height={32}/>
      </picture>;
    })}
  </span>;
  return href?<a href={href} aria-label="siteon.am" className={"siteon-logo-link "+className}>{mark}</a>:mark;
}
