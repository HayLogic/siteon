import "./cabinet.css";

export const dynamic="force-dynamic";
export const metadata={title:"Հաճախորդի կաբինետ · siteon.am",robots:{index:false,follow:false}};

export default function Layout({children}) {
  return <div className="cabinet">{children}</div>;
}
